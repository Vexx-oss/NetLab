"use strict";
/* ---------- Simulation: IPv6-Pilot (Architektur § 28) und IPv6-Routing/SLAAC (§ 34) ----------
   4.0: ein Link – NDP (NS/NA), ICMPv6 Echo, Link-Local per EUI-64, statische Adressen.
   4.1: statische Routen (routen6), Weiterleitung mit Hop Limit, Router Advertisements und SLAAC.
   Nicht gebaut: DHCPv6, ACL6, OSPFv3, Prefix-Delegation, Privacy Extensions, Fragmentierung.
   Deterministisch: virtuelle Zeit, keine Uhr, kein Math.random. Der Pilot ersetzt IPv4 nicht. */
Sim.ipv6 = (() => {
  const L3 = () => Sim.l3;
  const NDP_WARTEN = 1000;

  const ndpTab = (L, g) => (Sim._z(L, g.id).ndp ||= {});
  const ndpGet = (L, g, ip) => { const e = ndpTab(L, g)[ip]; return e && e.bis > L.t ? e : null; };
  const ndpSet = (L, g, ip, mac) => { ndpTab(L, g)[ip] = {mac, bis: L.t + 300000}; };

  const liste = ifc => (ifc && Array.isArray(ifc.ip6)) ? ifc.ip6 : [];
  const hat = (ifc, ip) => liste(ifc).some(a => IP6.gleich(a.adresse, ip));
  const istGruppe = mac => mac === IP.MAC_BROADCAST || (parseInt(String(mac).slice(0, 2), 16) & 1) === 1;
  const lokalAdresse = ifc => liste(ifc).find(a => a.art === "link-local") || liste(ifc)[0] || null;

  function quelleFuer(ifc, ziel){
    const l = liste(ifc);
    return l.find(a => IP6.imNetz(ziel, a.adresse, a.praefix)) || null;
  }

  /* ---------- IPv6-Routing und SLAAC (Architektur § 34) ---------- */
  const globalAdresse = ifc => liste(ifc).find(a => a.art !== "link-local" && IP6.gueltig(a.adresse)) || null;

  /* Routingtabelle aus verbundenen Netzen und statischen Routen. C = connected, S = statisch. */
  function routen6(L, g){
    const c = (L.cache.rt6 ||= {});
    if (c[g.id]) return c[g.id];
    const ifs = L3().schnittstellen(L, g).filter(i => i.oben);
    const t = [];
    for (const i of ifs) for (const a of liste(i)) {
      if (!IP6.gueltig(a.adresse) || a.art === "link-local") continue;
      t.push({netz: IP6.zuText(IP6.netz(a.adresse, a.praefix)), praefix: a.praefix, nh: null, aus: i.name, ad: 0, typ: "C"});
    }
    for (const r of (g.running.routen6 || [])) {
      if (!r || !IP6.gueltig(r.netz)) continue;
      const p = IP6.praefixZahl(r.praefix);
      if (p === null) continue;
      const aus = r.aus ? Sim._ifKurz(r.aus) : null;
      if (aus && !ifs.some(i => i.name === aus)) continue;        /* Ausgang down → Route nicht aktiv */
      if (!aus && !IP6.gueltig(r.nh)) continue;
      t.push({netz: IP6.normal(r.netz), praefix: p, nh: IP6.gueltig(r.nh) ? IP6.normal(r.nh) : null,
              aus, ad: r.ad == null ? 1 : +r.ad, typ: "S"});
    }
    return (c[g.id] = t);
  }
  /* Längstes Präfix, bei Gleichstand die kleinere Administrative Distanz. */
  function suche6(L, g, ziel){
    let best = null;
    for (const r of routen6(L, g)) {
      if (!IP6.imNetz(ziel, r.netz, r.praefix)) continue;
      if (!best || r.praefix > best.praefix || (r.praefix === best.praefix && r.ad < best.ad)) best = r;
    }
    if (!best) return null;
    const ifs = L3().schnittstellen(L, g).filter(i => i.oben);
    let ifc = null;
    if (best.aus) ifc = ifs.find(i => i.name === best.aus) || null;
    else ifc = ifs.find(i => liste(i).some(a => a.art !== "link-local" && IP6.imNetz(best.nh, a.adresse, a.praefix))) || null;
    if (!ifc) return null;
    return {route: best, ifc, nh: best.nh || ziel};
  }

  /* Weg für ein Ziel: on-link (verbundenes Präfix), sonst Standardgateway (Host) oder Route (Router). */
  function weg(L, g, ziel){
    const ifs = L3().schnittstellen(L, g).filter(i => i.oben);
    for (const i of ifs) {
      const a = quelleFuer(i, ziel);
      if (a) return {ifc: i, nh: ziel, quelle: a};
    }
    if (Sim._istHost(g)) {
      for (const i of ifs) {
        const c = (g.running.if || {})[i.port];
        if (!c) continue;
        const slaac = (Sim._z(L, g).slaac6 || {})[i.port];
        const gw = IP6.gueltig(c.gw6) ? c.gw6 : (slaac && slaac.gw);
        if (!gw) continue;
        const q = globalAdresse(i) || liste(i)[0];
        if (q) return {ifc: i, nh: IP6.normal(gw), quelle: q};
      }
      return null;
    }
    if (g.typ === "router") {
      const w = suche6(L, g, ziel);
      if (!w) return null;
      const q = globalAdresse(w.ifc) || liste(w.ifc)[0];
      if (!q) return null;
      return {ifc: w.ifc, nh: w.nh, quelle: q};
    }
    return null;
  }

  /* Ein Frame, der nicht an dieses Gerät adressiert ist: Router mit ipv6 unicast-routing leiten weiter. */
  function weiterleiten(L, g, ifcIn, f){
    if (!(g.running.ipv6 && g.running.ipv6.unicastRouting)) {
      Sim._log(L, "verwerfen", g.id, ifcIn.port || ifcIn.name, f,
        `${g.name} ist nicht das Ziel ${f.ip6.dst} und leitet IPv6 nicht weiter („ipv6 unicast-routing“ fehlt).`, {grund: "NO_IP6_ROUTE", proto: "IPv6"});
      return true;
    }
    const hlim = f.ip6.hlim == null ? 64 : f.ip6.hlim;
    if (hlim <= 1) {
      Sim._log(L, "verwerfen", g.id, ifcIn.port || ifcIn.name, f,
        `${g.name} verwirft das Paket: Hop Limit 0 erreicht, ${f.ip6.dst} ist zu weit weg.`, {grund: "NO_IP6_ROUTE", proto: "IPv6"});
      return true;
    }
    const w = suche6(L, g, f.ip6.dst);
    if (!w) {
      Sim._log(L, "verwerfen", g.id, ifcIn.port || ifcIn.name, f,
        `${g.name} hat keine IPv6-Route zu ${f.ip6.dst}. „show ipv6 route“ zeigt, was fehlt.`, {grund: "NO_IP6_ROUTE", proto: "IPv6"});
      return true;
    }
    const f2 = Sim._kopie(f);
    f2.ip6.hlim = hlim - 1;
    f2.eth = null;
    const raus = mac => senden(L, g, w.ifc, mac, f2,
      `${g.name} leitet ${Sim._kurz(f)} über ${w.ifc.name} an ${w.nh} weiter (Hop Limit ${hlim} → ${hlim - 1}).`);
    if (!aufloesen(L, g, w.ifc, w.nh, raus))
      Sim._log(L, "verwerfen", g.id, w.ifc.port || w.ifc.name, f, `NDP kann nicht gesendet werden (keine Link-Local-Adresse an ${w.ifc.name}).`, {grund: "NO_IP6"});
    return true;
  }

  /* ---------- Router Advertisements und SLAAC ---------- */
  const raAktiv = g => !!(g.typ === "router" && g.running.ipv6 && g.running.ipv6.unicastRouting && g.running.ra && g.running.ra.an);
  function raSenden(L){
    for (const g of Object.values(L.netz.geraete)) {
      if (!raAktiv(g)) continue;
      for (const ifc of L3().schnittstellen(L, g).filter(i => i.oben)) {
        const a = liste(ifc).find(x => x.art !== "link-local" && x.praefix === 64);
        const q = lokalAdresse(ifc);
        if (!a || !q) continue;
        const gueltigSek = (g.running.ra && +g.running.ra.gueltigSek) || 1800;
        const f = Sim._frame({ip6: {src: q.adresse, dst: "ff02::1", hlim: 255, proto: "ICMPv6"},
          ra: {praefix: a.praefix, netz: IP6.zuText(IP6.netz(a.adresse, a.praefix)), router: q.adresse, gueltigSek}});
        senden(L, g, ifc, "33:33:00:00:00:01", f,
          `${g.name} sendet ein Router Advertisement: Präfix ${IP6.zuText(IP6.netz(a.adresse, a.praefix))}/${a.praefix} auf ${ifc.name}.`);
      }
    }
  }
  function raEmpfangen(L, g, ifc, f){
    const a = f.ra;
    if (!a) return false;
    const c = (g.running.if || {})[ifc.port];
    if (!Sim._istHost(g) || !c) { Sim._log(L, "empfangen", g.id, ifc.port || ifc.name, f, `${g.name} nimmt das Router Advertisement zur Kenntnis.`); return true; }
    if (!c.ip6auto) {
      Sim._log(L, "empfangen", g.id, ifc.port || ifc.name, f,
        `${g.name} bekommt ein Router Advertisement, nutzt SLAAC aber nicht („ipv6 address autoconfig“ fehlt).`, {proto: "ICMPv6"});
      return true;
    }
    if (c.ip6auto && !IP6.gueltig(c.gw6 || "")) {
      const z = Sim._z(L, g);
      (z.slaac6 ||= {})[ifc.port] = Object.assign({}, z.slaac6 && z.slaac6[ifc.port], {gw: a.router});
    }
    const alt = (Array.isArray(c.ip6) ? c.ip6 : []).filter(x => !(x.quelle === "slaac" && IP6.praefixZahl(x.praefix) === a.praefix));
    const n = IP6.eui64(ifc.mac, a.netz);
    if (n === null) return true;
    c.ip6 = [...alt, {adresse: IP6.zuText(n), praefix: a.praefix, art: "global", quelle: "slaac"}];
    delete (L.cache.ifs || {})[g.id];                 /* Schnittstellensicht neu bilden */
    Sim._log(L, "lernen", g.id, ifc.port || ifc.name, f,
      `${g.name} bildet per SLAAC die Adresse ${IP6.zuText(n)}/${a.praefix} aus dem Präfix und trägt ${a.router} als Standardgateway ein.`,
      {proto: "ICMPv6"});
    return true;
  }
  /* Öffentlich für Tests und die Oberfläche: RAs eines Netzes verschicken und verarbeiten. */
  Sim.ipv6Ra = function(netz){
    const L = Sim._lauf(netz, {art: "ra"});
    raSenden(L);
    Sim._ablauf(L);
    return L.ev.slice();
  };

  function senden(L, g, ifc, dstMac, f, text){
    f.eth = {src: ifc.mac, dst: dstMac, typ: "IPv6", vlan: ifc.vlan != null && !ifc.nativ ? ifc.vlan : null};
    if (ifc.svi != null) return Sim.switch.ausSvi(L, g, ifc, f, text);
    return Sim._senden(L, g.id, ifc.port, f, text);
  }

  function macAusSolicited(sn){
    const n = IP6.zuBigInt(sn);
    if (n === null) return null;
    const h = Number(n & BigInt(0xffffff)).toString(16).padStart(6, "0");
    return "33:33:" + h.slice(0, 2) + ":" + h.slice(2, 4) + ":" + h.slice(4, 6);
  }

  function nsSenden(L, g, ifc, ziel){
    const sn = IP6.zuText(IP6.solicitedNode(ziel));
    const mac = sn && macAusSolicited(sn);
    const q = lokalAdresse(ifc);
    if (!sn || !mac || !q) return false;
    const f = Sim._frame({ip6: {src: q.adresse, dst: sn, hlim: 255, proto: "ICMPv6"}, ndp: {typ: "ns", target: ziel}});
    return senden(L, g, ifc, mac, f, `${g.name} fragt per NDP (Neighbor Solicitation), wer ${ziel} ist.`);
  }

  function naSenden(L, g, ifc, ziel, dstMac, dstIp){
    const f = Sim._frame({ip6: {src: ziel, dst: dstIp, hlim: 255, proto: "ICMPv6"}, ndp: {typ: "na", target: ziel}});
    return senden(L, g, ifc, dstMac, f, `${g.name} antwortet per NDP: „${ziel} ist an ${ifc.mac} zu erreichen.“`);
  }

  function ndpEmpfangen(L, g, ifc, f){
    const a = f.ndp;
    if (!a || !f.ip6) return;
    if (a.typ === "ns") {
      if (!hat(ifc, a.target)) {
        Sim._log(L, "verwerfen", g.id, ifc.port || ifc.name, f, `${g.name} ist nicht ${a.target} und beachtet die NDP-Anfrage nicht.`, {harmlos: true});
        return;
      }
      if (IP6.gueltig(f.ip6.src)) ndpSet(L, g, f.ip6.src, f.eth.src);
      naSenden(L, g, ifc, a.target, f.eth.src, f.ip6.src);
      return;
    }
    if (a.typ === "na") {
      ndpSet(L, g, a.target, f.eth.src);
      Sim._log(L, "lernen", g.id, ifc.port || ifc.name, f, `${g.name} trägt ${a.target} → ${f.eth.src} in seinen NDP-Cache ein.`);
      const key = g.id + "|" + a.target, w = (L.ndpWarte || {})[key];
      if (w) { delete L.ndpWarte[key]; for (const cb of w.cb) cb(f.eth.src); }
    }
  }

  function aufloesen(L, g, ifc, ziel, cb){
    const e = ndpGet(L, g, ziel);
    if (e) { cb(e.mac); return true; }
    const key = g.id + "|" + ziel;
    L.ndpWarte ||= {};
    let w = L.ndpWarte[key];
    if (!w) {
      w = L.ndpWarte[key] = {cb: [], ifc, ziel, seit: L.t};
      if (!nsSenden(L, g, ifc, ziel)) { delete L.ndpWarte[key]; return false; }
      Sim._plan(L, NDP_WARTEN, () => {
        if (L.ndpWarte[key] !== w) return;
        delete L.ndpWarte[key];
        Sim._log(L, "verwerfen", g.id, ifc.port || ifc.name, null,
          `${g.name} bekommt keine NDP-Antwort (Neighbor Advertisement) für ${ziel}.`, {grund: "NDP_NO_REPLY", proto: "NDP"});
      });
    }
    w.cb.push(cb);
    return true;
  }

  function echoAntwort(L, g, ifc, f){
    const f2 = Sim._frame({ip6: {src: f.ip6.dst, dst: f.ip6.src, hlim: 64, proto: "ICMPv6"},
      icmp6: {typ: 129, code: 0, id: f.icmp6.id, seq: f.icmp6.seq}});
    senden(L, g, ifc, f.eth.src, f2, `${g.name} antwortet auf den ICMPv6 Echo Request.`);
  }

  /* Ein IPv6-Frame, der an einem Endgerät oder Router ankommt. Gibt true zurück, wenn behandelt. */
  function lokal(L, g, ifc, f){
    if (!f.ip6) return false;
    if (f.eth && f.eth.dst !== ifc.mac && !istGruppe(f.eth.dst)) {
      Sim._log(L, "verwerfen", g.id, ifc.port || ifc.name, f, `Der IPv6-Frame ist an ${f.eth.dst} adressiert, nicht an ${g.name}. Die Netzwerkkarte verwirft ihn.`, {harmlos: true});
      return true;
    }
    if (f.ndp) { ndpEmpfangen(L, g, ifc, f); return true; }
    if (f.ra) { raEmpfangen(L, g, ifc, f); return true; }
    const mein = L3().schnittstellen(L, g).some(i => hat(i, f.ip6.dst));
    if (!mein) {
      /* Nicht an dieses Gerät: Ein Router mit „ipv6 unicast-routing“ leitet weiter (Vertrag § 34.2),
         Endgeräte verwerfen den Frame. */
      if (g.typ === "router") return weiterleiten(L, g, ifc, f);
      Sim._log(L, "verwerfen", g.id, ifc.port || ifc.name, f,
        `${g.name} hat keine IPv6-Adresse ${f.ip6.dst} und ist nicht das Ziel; Endgeräte leiten IPv6 nicht weiter.`, {harmlos: true});
      return true;
    }
    if (f.icmp6 && f.icmp6.typ === 128) {
      echoAntwort(L, g, ifc, f);
      return true;
    }
    if (f.icmp6 && f.icmp6.typ === 129) { L3().zustellen(L, g, ifc, f); return true; }
    Sim._log(L, "empfangen", g.id, ifc.port || ifc.name, f, `${g.name} erhält ${Sim._kurz(f)}.`);
    return true;
  }

  function empfangen(L, g, port, f){
    const ifc = L3().schnittstellen(L, g).find(i => i.port === port && i.oben);
    if (!ifc) return true;
    return lokal(L, g, ifc, f);
  }

  function empfangenSvi(L, g, ifc, f){ return lokal(L, g, ifc, f); }

  /* Alle IPv6-Adressen eines Geräts für Anzeige/Konsole (ohne laufende Simulation). */
  function adressen(g){
    const r = [];
    const nimm = (port, c, mac) => {
      for (const a of (Array.isArray(c && c.ip6) ? c.ip6 : [])) {
        const p = IP6.praefixZahl(a && a.praefix);
        if (!a || !IP6.gueltig(a.adresse) || p === null) continue;
        r.push({port, adresse: IP6.normal(a.adresse), praefix: p,
                art: a.art || (IP6.linkLocal(a.adresse) ? "link-local" : "global"), quelle: a.quelle || "statisch"});
      }
      if (mac && !r.some(x => x.port === port && x.art === "link-local")) {
        const n = IP6.eui64(mac);
        if (n !== null) r.unshift({port, adresse: IP6.zuText(n), praefix: 64, art: "link-local", quelle: "auto"});
      }
    };
    if (g.typ === "switch") {
      const mac = IP.macAus(Sim._hash(g.id + "/svi"));
      for (const [v, c] of Object.entries((g.running && g.running.svi) || {})) nimm("Vlan" + v, c, mac);
    } else {
      for (const [port, c] of Object.entries((g.running && g.running.if) || {})) nimm(port, c, g.hw && g.hw.macs && g.hw.macs[port]);
    }
    return r;
  }

  /* Öffentlicher Aufruf: Ping über IPv6 auf einem Link. */
  Sim.ping6 = function(netz, vonId, ziel, opt){
    opt = opt || {};
    const L = Sim._lauf(netz, {art: "ping6", von: vonId});
    const g = netz.geraete[vonId] || null;
    const raus = (ok, grund, text, antworten) => ({ok, grund: ok ? null : grund, antworten: antworten || [], ziel,
      trace: Sim._trace(L, ok, text), text});
    if (!g) { Sim._log(L, "info", null, null, null, `Gerät „${vonId}“ gibt es in diesem Netz nicht.`); return raus(false, null, `Gerät „${vonId}“ fehlt.`); }
    if (!g.an) { Sim._log(L, "verwerfen", g.id, null, null, `${g.name} ist ausgeschaltet.`, {grund: "DEVICE_OFF"}); return raus(false, "DEVICE_OFF", `${g.name} ist ausgeschaltet.`); }
    if (!IP6.gueltig(ziel)) {
      Sim._log(L, "info", g.id, null, null, `„${ziel}“ ist keine gültige IPv6-Adresse.`, {grund: "NO_IP6"});
      return raus(false, "NO_IP6", `„${ziel}“ ist keine gültige IPv6-Adresse.`);
    }
    /* SLAAC vor der Quellenwahl: Router Advertisements verschicken und verarbeiten (§ 34.2). */
    raSenden(L);
    Sim._ablauf(L);
    const ifs = L3().schnittstellen(L, g).filter(i => i.oben && liste(i).length);
    if (!ifs.length) {
      Sim._log(L, "verwerfen", g.id, null, null, `${g.name} hat keine aktive IPv6-Schnittstelle.`, {grund: "NO_IP6"});
      return raus(false, "NO_IP6", `${g.name} hat keine aktive IPv6-Schnittstelle.`);
    }
    let ifc = null, q = null, nh = ziel;
    const eigene = L3().schnittstellen(L, g).some(i => hat(i, ziel));
    if (!eigene) {
      const w = weg(L, g, ziel);
      if (!w) {
        /* Nur Link-Local und SLAAC an: dann fehlt das Router Advertisement (RA_MISSING). */
        const auto = Object.values(g.running.if || {}).some(c => c && c.ip6auto);
        const global = L3().schnittstellen(L, g).some(i => liste(i).some(a => a.art !== "link-local"));
        const grund = auto && !global ? "RA_MISSING" : "NO_IP6_ROUTE";
        const text = grund === "RA_MISSING"
          ? `${g.name} hat per SLAAC keine globale Adresse: kein Router Advertisement im Netz (oder RA aus).`
          : `${g.name} hat keine IPv6-Adresse im Netz von ${ziel} und keine Route dorthin.`;
        Sim._log(L, "verwerfen", g.id, ifs[0].port || ifs[0].name, null, text, {grund});
        return raus(false, grund, text);
      }
      ifc = w.ifc; q = w.quelle; nh = w.nh;
    }
    if (eigene) {
      Sim._log(L, "info", g.id, null, null, `${g.name} pingt seine eigene Adresse ${ziel}: Die Antwort kommt direkt vom eigenen Stapel.`, {proto: "ICMPv6"});
      return raus(true, null, `${g.name} erreicht ${ziel} (eigene Adresse).`, [{ok: true, art: "echo", rtt: 0, ttl: 64, von: ziel}]);
    }
    const z = Sim._z(L, g.id);
    z.ping6Id = ((z.ping6Id || 0) % 65000) + 1;
    const ident = z.ping6Id, seq = 1, t0 = L.t;
    const s = L3().socket(L, {geraet: g.id,
      passt: f => !!(f.icmp6 && f.icmp6.typ === 129 && f.icmp6.id === ident && f.icmp6.seq === seq),
      bei(f){ if (!s.antwort) { s.antwort = f; s.tAnt = L.t; } }});
    const echo = mac => {
      const f = Sim._frame({ip6: {src: q.adresse, dst: ziel, hlim: 64, proto: "ICMPv6"},
        icmp6: {typ: 128, code: 0, id: ident, seq}});
      senden(L, g, ifc, mac, f, `${g.name} schickt einen ICMPv6 Echo Request an ${ziel}.`);
    };
    const e = ndpGet(L, g, nh);
    if (e) echo(e.mac);
    else if (!aufloesen(L, g, ifc, nh, echo)) {
      Sim._log(L, "verwerfen", g.id, ifc.port || ifc.name, null, `NDP kann nicht gesendet werden (keine Link-Local-Adresse an ${ifc.name}).`, {grund: "NO_IP6"});
    }
    Sim._ablauf(L);
    s.zu = true;
    if (s.antwort) {
      const rtt = Math.max(0, s.tAnt - t0);
      return raus(true, null, `${g.name} erreicht ${ziel}: Echo Reply nach ${rtt} ms.`, [{ok: true, art: "echo", rtt, ttl: 64, von: ziel}]);
    }
    const e2 = Sim._erster(L, 0);
    const grund = e2 ? e2.grund : "TIMEOUT";
    const text = `${g.name} erreicht ${ziel} nicht. ${e2 ? e2.text : "Keine Antwort."}`;
    return raus(false, grund, text, [{ok: false, art: "timeout", grund, rtt: null, ttl: null}]);
  };

  return {empfangen, empfangenSvi, aufloesen, adressen, hat, nsSenden, naSenden, raSenden, routen6, weg};
})();
