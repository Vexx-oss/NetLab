"use strict";
/* ---------- Simulation: IPv6-Pilot (Architektur § 28) ----------
   Ein Link: NDP (NS/NA), ICMPv6 Echo, Link-Local per EUI-64, statische Adressen.
   Kein IPv6-Routing, kein DHCPv6, keine ACL6, keine Fragmentierung. Deterministisch:
   virtuelle Zeit, keine Uhr, kein Math.random. Der Pilot ersetzt IPv4 nicht. */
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
    if (f.icmp6 && f.icmp6.typ === 128) {
      if (!hat(ifc, f.ip6.dst)) {
        Sim._log(L, "verwerfen", g.id, ifc.port || ifc.name, f, `${g.name} hat keine IPv6-Adresse ${f.ip6.dst} und beantwortet den Ping nicht.`, {harmlos: true});
        return true;
      }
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
    const ifs = L3().schnittstellen(L, g).filter(i => i.oben && liste(i).length);
    if (!ifs.length) {
      Sim._log(L, "verwerfen", g.id, null, null, `${g.name} hat keine aktive IPv6-Schnittstelle.`, {grund: "NO_IP6"});
      return raus(false, "NO_IP6", `${g.name} hat keine aktive IPv6-Schnittstelle.`);
    }
    if (!IP6.gueltig(ziel)) {
      Sim._log(L, "info", g.id, null, null, `„${ziel}“ ist keine gültige IPv6-Adresse.`, {grund: "NO_IP6"});
      return raus(false, "NO_IP6", `„${ziel}“ ist keine gültige IPv6-Adresse.`);
    }
    let ifc = null, q = null;
    for (const i of ifs) { const a = quelleFuer(i, ziel); if (a) { ifc = i; q = a; break; } }
    if (!ifc) {
      ifc = ifs[0];
      q = ifc.ip6.find(a => a.art === "global") || ifc.ip6[0];
      Sim._log(L, "verwerfen", g.id, ifc.port || ifc.name, null,
        `${g.name} hat keine IPv6-Adresse im Netz von ${ziel}. IPv6-Routing ist im Piloten nicht gebaut.`, {grund: "NO_IP6_ROUTE"});
      return raus(false, "NO_IP6_ROUTE", `${g.name} hat keine IPv6-Adresse im Netz von ${ziel}.`);
    }
    if (L3().schnittstellen(L, g).some(i => hat(i, ziel))) {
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
    const e = ndpGet(L, g, ziel);
    if (e) echo(e.mac);
    else if (!aufloesen(L, g, ifc, ziel, echo)) {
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

  return {empfangen, empfangenSvi, aufloesen, adressen, hat, nsSenden, naSenden};
})();
