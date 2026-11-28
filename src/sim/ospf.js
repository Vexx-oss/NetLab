"use strict";
/* ---------- Simulation: OSPFv2 (Architektur § 29) ----------
   Single-Area und Multi-Area vereinfacht, IPv4, kein OSPFv3, keine virtuellen Links, keine
   Stub/NSSA-Gebiete, keine Authentifizierung, kein Graceful Restart.

   Datenform (Vertrag § 29.1):
     router.running.ospf = {prozess, routerId, netze:[{netz, wc, area}], passive:[], defaultOriginate}
     router.running.if[port].ospf = {area?, cost?, priority?, hello?, dead?, passive?}   (optional)
   Laufzeit (nicht im Spielstand): netz.zustand[id].ospf = {neighbors, lsdb, seq, ...}

   Zeit: virtuelle Zeit (L.t). Kein Math.random, kein Date.now. Die Nachbarschaft entsteht
   deterministisch beim ersten Lauf, der einen OSPF-Router braucht: Hello → DBD → LSR → LSU →
   LSAck, danach SPF und Routen. Hellos sind Multicast an 224.0.0.5 (MAC 01:00:5e:00:00:05);
   jede Strecke wird aus der Konfiguration bestimmt (Sim.l3.domaene – auch über Switches).
   Die periodische Hello-Wiederholung ist für das Labor auf „beim nächsten Lauf“ vereinfacht;
   das Dead-Interval wirkt über Sim.vergehen (Architektur § 29.3). */
Sim.ospf = (() => {
  const L3 = () => Sim.l3;
  const HELLO = 10000, DEAD = 40000, REFERENZ = 100000;   /* 100 Mbit/s Referenzbandbreite */
  const AD = 110;
  const MC_ALLE = "224.0.0.5", MAC_ALLE = "01:00:5e:00:00:05";
  const MC_DR = "224.0.0.6", MAC_DR = "01:00:5e:00:00:06";

  /* ---------- Konfiguration lesen (fehlende Felder = kein OSPF, alte Spielstände) ---------- */
  function konfig(g){
    const o = g && g.running && g.running.ospf;
    if (!o || !(+o.prozess > 0) || !Array.isArray(o.netze)) return null;
    return o;
  }
  const istOspf = g => g && g.typ === "router" && !!konfig(g);
  const zustand = (L, g) => Sim._z(L, g.id);

  /* Wildcard-Vergleich: passt die Adresse zu Netz + Wildcard? (IOS: network <netz> <wc>) */
  function netzTreffer(netze, ip){
    const n = IP.zuZahl(ip);
    if (n == null) return null;
    for (const x of netze || []) {
      if (!x || !IP.gueltig(x.netz) || !IP.gueltig(x.wc)) continue;
      if (((n & ~IP.zuZahl(x.wc)) >>> 0) === IP.zuZahl(x.netz)) return x;
    }
    return null;
  }
  const kurz = n => Sim._ifKurz(n);

  /* Alle OSPF-Schnittstellen eines Routers: {ifc, area, passiv, kosten, mtu, hello, dead, priority} */
  function ifcListe(L, g){
    const o = konfig(g);
    if (!o) return [];
    const passiv = new Set((o.passive || []).map(kurz));
    const r = [];
    for (const ifc of L3().schnittstellen(L, g)) {
      if (ifc.svi != null) continue;                       /* OSPFv2 nur auf Router-Ports/Subinterfaces */
      const treffer = ifc.ip ? netzTreffer(o.netze, ifc.ip) : null;
      const c = ((g.running.if || {})[ifc.name] || {}).ospf || {};
      const istPassiv = passiv.has(ifc.name) || passiv.has(ifc.port) || !!c.passive;
      if (!treffer && !istPassiv) continue;
      const bw = String(ifc.name).startsWith("Fa") ? 100000 : 1000000;
      const kosten = c.cost != null ? Math.max(1, Math.min(65535, +c.cost || 1))
                                    : Math.max(1, Math.min(65535, Math.round(REFERENZ / bw)));
      r.push({ifc, area: treffer ? (+treffer.area || 0) : (c.area != null ? +c.area : 0),
              passiv: istPassiv, kosten, mtu: c.mtu != null ? +c.mtu : 1500,
              hello: c.hello != null ? +c.hello * 1000 : HELLO,
              dead: c.dead != null ? +c.dead * 1000 : DEAD,
              priority: c.priority != null ? +c.priority : 1});
    }
    return r;
  }

  function routerId(g){
    const o = konfig(g);
    if (!o) return null;
    if (IP.gueltig(o.routerId)) return o.routerId;
    let best = null, zahl = -1;
    for (const [p, i] of Object.entries(g.running.if || {})) {
      if (!i || !IP.gueltig(i.ip) || i.shutdown) continue;
      const z = IP.zuZahl(i.ip);
      if (z > zahl) { zahl = z; best = i.ip; }
    }
    return best || "0.0.0.0";
  }

  /* Globale Signatur der OSPF-Konfiguration: ändert sie sich, baut das Labor die Nachbarschaft neu auf. */
  function signatur(L){
    const teile = [];
    for (const id of Object.keys(L.netz.geraete).sort()) {
      const g = L.netz.geraete[id];
      if (!istOspf(g)) continue;
      const o = konfig(g);
      teile.push([id, routerId(g), o.defaultOriginate ? 1 : 0,
        (o.netze || []).map(n => `${n.netz}/${n.wc}/${n.area}`).sort().join(","),
        (o.passive || []).map(kurz).sort().join(","),
        ifcListe(L, g).map(x => `${x.ifc.name}:${x.ifc.ip}:${x.ifc.maske}:${x.ifc.oben ? 1 : 0}:${x.area}:${x.passiv ? 1 : 0}:${x.kosten}:${x.hello}:${x.dead}:${x.priority}:${x.mtu}`).join(",")]);
    }
    return JSON.stringify(teile);
  }
  const alleOspf = L => Object.keys(L.netz.geraete).sort().map(id => L.netz.geraete[id]).filter(istOspf);

  /* ---------- Frames ---------- */
  function frame(L, g, ifc, typ, ziel, daten){
    return Sim._frame({
      ip: {src: ifc.ip, dst: ziel, ttl: 1, proto: "OSPF", id: Sim._neueIpId(L, g.id)},
      ospf: Object.assign({typ}, daten || {}),
    });
  }
  function senden(L, g, ifc, f, text, nach){
    f.eth = {src: ifc.mac, dst: f.ip.dst === MC_ALLE ? MAC_ALLE : f.ip.dst === MC_DR ? MAC_DR : (nach && nach.mac) || MAC_ALLE,
             typ: "IPv4", vlan: ifc.vlan != null && !ifc.nativ ? ifc.vlan : null};
    Sim._log(L, "senden", g.id, ifc.port, f, text, {nach: nach ? {geraet: nach.geraet, port: nach.port} : null, proto: "OSPF"});
  }

  /* ---------- Nachbarschaft aufbauen ---------- */
  /* LSA eines Routers für EIN Gebiet: verbundene Netze als Stub-Links, optional die Default-Route. */
  function lsaBauen(g, liste, area){
    const o = konfig(g);
    const links = [];
    for (const x of liste) {
      if (x.area !== area || !x.ifc.ip) continue;
      links.push({netz: IP.netz(x.ifc.ip, x.ifc.maske), maske: x.ifc.maske, praefix: IP.praefix(x.ifc.maske),
                  cost: x.kosten, aus: x.ifc.name, ip: x.ifc.ip, area, typ: "stub"});
    }
    if (o.defaultOriginate) links.push({netz: "0.0.0.0", maske: "0.0.0.0", praefix: 0, cost: 1, aus: null, ip: null, area, typ: "default"});
    return {id: routerId(g), adv: routerId(g), area, seq: 0x80000001, typ: "router", links,
            default: !!o.defaultOriginate};
  }
  const lsaKey = l => `${l.area}|${l.adv}`;

  /* Ein Hello auf einer Schnittstelle an alle OSPF-Router derselben Strecke (Multicast). */
  function hello(L, g, x, peer){
    const key = `h|${g.id}|${x.ifc.name}|${peer.geraet}`;
    if (L.ospfS.has(key)) return;
    L.ospfS.add(key);
    const z = zustand(L, g).ospf;
    if (!z) return;
    const nachbarn = Object.values(z.neighbors).filter(n => n.ifc === x.ifc.name && n.state !== "Down").map(n => n.routerId);
    const f = frame(L, g, x.ifc, "hello", MC_ALLE,
      {routerId: z.routerId, area: x.area, hello: x.hello / 1000, dead: x.dead / 1000,
       prioritaet: x.priority, mtu: x.mtu, netz: IP.cidr(x.ifc.ip, x.ifc.maske), prozess: konfig(g).prozess, neighbors: nachbarn});
    const pg = L.netz.geraete[peer.geraet];
    senden(L, g, x.ifc, f, `${g.name} schickt ein OSPF-Hello (224.0.0.5) über ${x.ifc.name} an ${pg ? pg.name : peer.geraet} – Area ${x.area}.`, {geraet: peer.geraet, port: peer.ifc.port, mac: peer.ifc.mac});
    empfangen(L, pg, peer.ifc.port, f);
  }

  /* Alle OSPF-Nachbarn, die an derselben Strecke wie x.ifc liegen (auch durch Switches). */
  function strecke(L, g, x){
    if (!x.ifc.port) return [];
    const r = [];
    for (const e of L3().domaene(L, g.id, x.ifc.port)) {
      if (e.geraet === g.id) continue;
      const gg = L.netz.geraete[e.geraet];
      if (!istOspf(gg) || !e.ifc || !e.ifc.ip || !e.ifc.oben) continue;
      const treffer = netzTreffer(konfig(gg).netze, e.ifc.ip);
      if (!treffer) continue;                                 /* Gegenstelle hat hier kein OSPF */
      r.push({geraet: e.geraet, ifc: e.ifc});
    }
    return r.sort((a, b) => String(a.geraet).localeCompare(String(b.geraet)));
  }

  function drWahl(L, g, ifcName){
    const z = zustand(L, g).ospf;
    if (!z) return;
    const x = ifcListe(L, g).find(y => y.ifc.name === ifcName);
    if (!x) return;
    const kandidaten = Object.values(z.neighbors).filter(n => n.ifc === ifcName && /^Full/.test(n.state))
      .map(n => ({id: n.routerId, prio: n.prioritaet}));
    kandidaten.push({id: z.routerId, prio: x.priority});
    kandidaten.sort((a, b) => b.prio - a.prio || IP.zuZahl(b.id) - IP.zuZahl(a.id) || String(b.id).localeCompare(String(a.id)));
    (z.dr ||= {})[ifcName] = {dr: kandidaten[0] ? kandidaten[0].id : null, bdr: kandidaten[1] ? kandidaten[1].id : null};
  }

  function lsuSenden(L, g, n, keys){
    const z = zustand(L, g).ospf;
    const x = ifcListe(L, g).find(y => y.ifc.name === n.ifcName);
    if (!x) return;
    const f = frame(L, g, x.ifc, "lsu", n.ip,
      {routerId: z.routerId, area: n.area, lsas: keys.length ? keys.map(k => Sim._kopie(z.lsdb[k])).filter(Boolean) : []});
    senden(L, g, x.ifc, f, `${g.name} schickt ${keys.length} LSA an ${n.routerId} (LSU).`, {geraet: n.geraet, port: n.port, mac: n.mac});
    empfangen(L, L.netz.geraete[n.geraet], n.port, f);
  }

  /* Nachbarobjekt anlegen/aktualisieren. */
  function nachbar(L, g, x, f, peer){
    const z = zustand(L, g).ospf;
    const id = f.ospf.routerId || f.ip.src;
    let n = z.neighbors[id];
    if (!n) {
      n = z.neighbors[id] = {routerId: id, ip: f.ip.src, port: peer.ifc.port, ifc: x.ifc.name, ifcName: x.ifc.name,
        area: x.area, prioritaet: f.ospf.prioritaet || 1, hello: (f.ospf.hello || 10) * 1000,
        dead: (f.ospf.dead || 40) * 1000, state: "Init", seit: L.t, zuletzt: L.t,
        lokalIp: x.ifc.ip, lokalMaske: x.ifc.maske, lokalMac: x.ifc.mac, vlan: x.ifc.vlan,
        mac: f.eth.src, geraet: peer.geraet};
    }
    n.zuletzt = L.t; n.ip = f.ip.src; n.mac = f.eth.src; n.geraet = peer.geraet;
    n.area = x.area; n.ifc = x.ifc.name; n.ifcName = x.ifc.name; n.port = peer.ifc.port;
    n.lokalIp = x.ifc.ip; n.lokalMaske = x.ifc.maske; n.lokalMac = x.ifc.mac; n.vlan = x.ifc.vlan;
    return n;
  }

  function dbdSenden(L, g, n){
    const z = zustand(L, g).ospf;
    if (!z || n.dbd) return;
    n.dbd = true;
    const x = ifcListe(L, g).find(y => y.ifc.name === n.ifcName);
    if (!x) return;
    const f = frame(L, g, x.ifc, "dbd", n.ip,
      {routerId: z.routerId, area: n.area, mtu: x.mtu, prioritaet: x.priority,
       /* Vereinfachung (Architektur § 29: Multi-Area nachgebaut): die Zusammenfassung nennt alle
          LSAs; ein ABR reicht damit auch die LSA des anderen Gebiets weiter (O IA). */
       lsas: Object.values(z.lsdb).map(l => ({key: lsaKey(l), adv: l.adv, seq: l.seq}))});
    senden(L, g, x.ifc, f, `${g.name} beginnt den Datenbankaustausch mit ${n.routerId} (DBD, ${Object.keys(z.lsdb).length} LSA im Angebot).`, {geraet: n.geraet, port: n.port, mac: n.mac});
    empfangen(L, L.netz.geraete[n.geraet], n.port, f);
  }

  function lsrSenden(L, g, n, keys){
    const z = zustand(L, g).ospf;
    const fehlt = (keys || []).filter(k => !z.lsdb[k]);
    if (!fehlt.length) return;
    const x = ifcListe(L, g).find(y => y.ifc.name === n.ifcName);
    if (!x) return;
    const f = frame(L, g, x.ifc, "lsr", n.ip, {routerId: z.routerId, area: n.area, keys: fehlt});
    senden(L, g, x.ifc, f, `${g.name} fordert ${fehlt.length} LSA von ${n.routerId} an (LSR).`, {geraet: n.geraet, port: n.port, mac: n.mac});
    empfangen(L, L.netz.geraete[n.geraet], n.port, f);
  }

  function ackSenden(L, g, n, keys){
    const z = zustand(L, g).ospf;
    const x = ifcListe(L, g).find(y => y.ifc.name === n.ifcName);
    if (!x) return;
    const f = frame(L, g, x.ifc, "lsack", n.ip, {routerId: z.routerId, area: n.area, keys: keys || []});
    senden(L, g, x.ifc, f, `${g.name} bestätigt ${n.routerId} den Empfang der LSA (LSAck).`, {geraet: n.geraet, port: n.port, mac: n.mac});
    empfangen(L, L.netz.geraete[n.geraet], n.port, f);
  }

  /* ---------- Empfang ---------- */
  function empfangen(L, g, port, f){
    if (!g || !f || !f.ospf || !f.ip) return;
    if (g.typ === "switch") {                                  /* Multicast wie jeder Frame im VLAN fluten */
      Sim.switch.empfangen(L, g, port, f);
      return;
    }
    if (g.typ !== "router") {
      Sim._log(L, "verwerfen", g.id, port, f, `${g.name} ist kein Router und verarbeitet kein OSPF (Multicast 224.0.0.5 wird ignoriert).`, {harmlos: true});
      return;
    }
    const o = konfig(g);
    if (!o) {
      Sim._log(L, "verwerfen", g.id, port, f, `${g.name} hat kein OSPF konfiguriert (router ospf fehlt) und ignoriert das Paket.`, {harmlos: true});
      return;
    }
    const ifc = L3().ifFuerPort(L, g, port, f.eth ? f.eth.vlan : null);
    if (!ifc || !ifc.ip) {
      Sim._log(L, "verwerfen", g.id, port, f, `${g.name} ${port} hat keine passende IP-Schnittstelle für das OSPF-Paket.`, {harmlos: true});
      return;
    }
    if (!ifc.oben) {
      Sim._log(L, "verwerfen", g.id, port, f, `${g.name} ${ifc.name} ist abgeschaltet – das OSPF-Hello kommt nicht an.`, {grund: "PORT_SHUTDOWN"});
      return;
    }
    const x = ifcListe(L, g).find(y => y.ifc.name === ifc.name);
    if (!x) {
      Sim._log(L, "verwerfen", g.id, port, f, `${g.name} ${ifc.name} liegt in keiner network-Anweisung von OSPF – das Paket wird nicht verarbeitet.`, {harmlos: true});
      return;
    }
    if (!zustand(L, g).ospf) init(L, g);
    if (x.passiv) {
      Sim._log(L, "verwerfen", g.id, port, f,
        `${g.name} ${ifc.name} ist eine passive OSPF-Schnittstelle: Sie wird beworben, sendet aber keine Hellos und bildet keine Nachbarschaft. Das Hello von ${f.ip.src} wird verworfen.`,
        {grund: "OSPF_PASSIVE", proto: "OSPF"});
      return;
    }
    const sender = quelle(L, f.ip.src);
    if (!sender) {
      Sim._log(L, "verwerfen", g.id, port, f, `${g.name} findet zu ${f.ip.src} keinen OSPF-Nachbarn.`, {harmlos: true});
      return;
    }
    if ((+f.ospf.area || 0) !== x.area) {
      Sim._log(L, "verwerfen", g.id, port, f,
        `${g.name} ${ifc.name}: Area ${f.ospf.area} im Hello passt nicht zu Area ${x.area} dieser Schnittstelle. Beide Seiten müssen in derselben Area liegen – sonst bleibt der Nachbar auf Down.`,
        {grund: "OSPF_AREA_MISMATCH", proto: "OSPF"});
      return;
    }
    if ((+f.ospf.mtu || 1500) !== x.mtu) {
      Sim._log(L, "verwerfen", g.id, port, f,
        `${g.name} ${ifc.name}: OSPF-MTU ${f.ospf.mtu} passt nicht zur lokalen MTU ${x.mtu}. Die Nachbarn bleiben auf ExStart.`,
        {grund: "OSPF_MTU_MISMATCH", proto: "OSPF"});
      return;
    }

    if (f.ospf.typ === "hello") {
      const n = nachbar(L, g, x, f, sender);
      Sim._log(L, "empfangen", g.id, port, f,
        `${g.name} erhält ein OSPF-Hello von ${n.routerId} (${f.ip.src}), Area ${x.area}, Priorität ${n.prioritaet}.`);
      if (n.state === "Init") {
        n.state = "2-Way";
        Sim._log(L, "info", g.id, port, f, `${g.name}: Nachbar ${n.routerId} geht von Init auf 2-Way (beide sehen sich).`, {proto: "OSPF"});
        hello(L, g, x, sender);                               /* Antwort-Hello, damit beide „2-Way“ erreichen */
        dbdSenden(L, g, n);
      }
      return;
    }
    const z = zustand(L, g).ospf;
    const n = z.neighbors[f.ospf.routerId];
    if (!n) {
      Sim._log(L, "verwerfen", g.id, port, f, `${g.name} kennt keinen OSPF-Nachbarn ${f.ospf.routerId} – das Paket wird verworfen.`, {harmlos: true});
      return;
    }
    if (f.ospf.typ === "dbd") {
      n.state = "Exchange";
      Sim._log(L, "empfangen", g.id, port, f, `${g.name} erhält eine Datenbankbeschreibung (DBD) von ${n.routerId}. Nachbar ${n.routerId}: ExStart → Exchange.`);
      dbdSenden(L, g, n);
      lsrSenden(L, g, n, (f.ospf.lsas || []).map(l => l.key));
      return;
    }
    if (f.ospf.typ === "lsr") {
      const keys = (f.ospf.keys || []).filter(k => z.lsdb[k]);
      n.state = "Loading";
      Sim._log(L, "empfangen", g.id, port, f, `${g.name} soll ${(f.ospf.keys || []).length} LSA an ${n.routerId} schicken (LSR). Nachbar ${n.routerId}: Exchange → Loading.`);
      lsuSenden(L, g, n, keys);
      return;
    }
    if (f.ospf.typ === "lsu") {
      let neu = 0;
      for (const l of f.ospf.lsas || []) {
        if (!l || l.typ !== "router") continue;
        const alt = z.lsdb[lsaKey(l)];
        if (!alt || alt.seq < l.seq) { z.lsdb[lsaKey(l)] = Sim._kopie(l); neu++; }
      }
      Sim._log(L, "lernen", g.id, port, f, `${g.name} übernimmt ${neu} LSA von ${n.routerId} in die LSDB (${Object.keys(z.lsdb).length} Einträge).`);
      n.state = "Full";
      Sim._log(L, "info", g.id, port, f, `${g.name}: Nachbar ${n.routerId} ist FULL – die LSDB ist abgeglichen.`, {proto: "OSPF"});
      ackSenden(L, g, n, (f.ospf.lsas || []).map(l => lsaKey(l)));
      drWahl(L, g, n.ifcName);
      return;
    }
    if (f.ospf.typ === "lsack") {
      n.state = "Full";
      Sim._log(L, "empfangen", g.id, port, f, `${g.name}: ${n.routerId} bestätigt die LSA – Nachbarschaft ist FULL.`);
      drWahl(L, g, n.ifcName);
    }
  }

  /* Wer hat diese Quelladresse? (nur OSPF-Router mit passender Schnittstelle) */
  function quelle(L, ip){
    for (const g of Object.values(L.netz.geraete)) {
      if (!istOspf(g)) continue;
      const x = ifcListe(L, g).find(y => y.ifc.ip === ip);
      if (x) return {geraet: g.id, ifc: x.ifc};
    }
    return null;
  }

  /* ---------- Aufbau und Dead-Interval ---------- */
  function toteNachbarn(L, g){
    const z = zustand(L, g).ospf;
    if (!z) return false;
    let verloren = false;
    for (const [id, n] of Object.entries(z.neighbors)) {
      if (!/^Full/.test(n.state)) continue;
      if (L.t - n.zuletzt <= n.dead) continue;
      delete z.neighbors[id];
      z.lsdb = {};
      z.seq++;
      verloren = true;
      Sim._log(L, "verwerfen", g.id, n.port, null,
        `${g.name}: Der OSPF-Nachbar ${id} hat sich ${Math.round((L.t - n.zuletzt) / 1000)} s nicht gemeldet (Dead-Interval ${Math.round(n.dead / 1000)} s). Die Nachbarschaft fällt auf Down, die Routen über ihn verschwinden.`,
        {grund: "OSPF_NEIGHBOR_DOWN", proto: "OSPF"});
    }
    if (verloren) z.sig = "";                                 /* beim nächsten Lauf neu verhandeln */
    return verloren;
  }

  function init(L, g){
    const o = konfig(g);
    if (!o) return null;
    const liste = ifcListe(L, g);
    const z = zustand(L, g);
    z.ospf = {sig: null, routerId: routerId(g), neighbors: {}, lsdb: {}, dr: {}, seq: 1, letzterHello: L.t};
    for (const area of [...new Set(liste.filter(x => !x.passiv).map(x => x.area))]) {
      const lsa = lsaBauen(g, liste, area);
      z.ospf.lsdb[lsaKey(lsa)] = lsa;
    }
    return z.ospf;
  }

  function aufbau(L, g){
    if (!konfig(g)) return;
    L.ospfS ||= new Set();                                    /* Doppelte Hellos je Lauf verhindern */
    if (!zustand(L, g).ospf) init(L, g);
    const liste = ifcListe(L, g);
    for (const x of liste) {
      if (x.passiv || !x.ifc.oben || !x.ifc.ip) continue;
      for (const peer of strecke(L, g, x)) hello(L, g, x, peer);
    }
  }

  /* Nach dem Aufbau gleicht jeder Router seine LSDB mit den FULL-Nachbarn ab: LSAs, die der Nachbar
     noch nicht hat (z. B. ein ABR reicht die LSA des zweiten Gebiets weiter), gehen als LSU hinüber. */
  function syncAlle(L, g){
    const z = zustand(L, g).ospf;
    if (!z) return;
    for (const n of Object.values(z.neighbors)) {
      if (!/^Full/.test(n.state)) continue;
      const pg = L.netz.geraete[n.geraet];
      const pz = pg && zustand(L, pg).ospf;
      if (!pz) continue;
      const fehlt = Object.keys(z.lsdb).filter(k => !pz.lsdb[k]);
      if (!fehlt.length) continue;
      const key = `s|${g.id}|${n.geraet}`;
      if (L.ospfS.has(key)) continue;
      L.ospfS.add(key);
      lsuSenden(L, g, n, fehlt);
    }
  }

  /* Wird aus Sim.l3.routen gerufen: sorgt dafür, dass Nachbarschaft und LSDB stehen. */
  function bereit(L, g){
    if (!istOspf(g)) return;
    const z = zustand(L, g).ospf;
    const sig = signatur(L);
    if (z && z.sig === sig) { toteNachbarn(L, g); return; }
    for (const r of alleOspf(L)) delete zustand(L, r).ospf;
    for (const r of alleOspf(L)) init(L, r);
    for (const r of alleOspf(L)) aufbau(L, r);
    for (const r of alleOspf(L)) syncAlle(L, r);
    for (const r of alleOspf(L)) { const zz = zustand(L, r).ospf; if (zz) zz.sig = sig; }
  }

  /* ---------- SPF und Routen ---------- */
  function eigeneNetze(L, g){
    const r = [];
    for (const ifc of L3().schnittstellen(L, g)) {
      if (!ifc.ip || !ifc.maske || !IP.maskeGueltig(ifc.maske)) continue;
      r.push({netz: IP.netz(ifc.ip, ifc.maske), maske: ifc.maske, ip: ifc.ip, name: ifc.name});
    }
    return r;
  }

  function routen(L, g){
    const z = zustand(L, g).ospf;
    if (!z || !Object.keys(z.lsdb).length) return [];
    const lsas = Object.values(z.lsdb).filter(l => l && l.typ === "router" && Array.isArray(l.links));
    if (!lsas.length) return [];
    const eigen = eigeneNetze(L, g);
    const eigenNetz = new Set(eigen.map(e => e.netz + "/" + e.maske));
    const eigenIps = new Set(eigen.map(e => e.ip));
    const knoten = new Map();                                /* key → LSA */
    for (const l of lsas) knoten.set(lsaKey(l), l);
    const start = lsas.filter(l => l.adv === z.routerId);
    if (!start.length) return [];

    /* Graph: Kanten zwischen LSAs, die dasselbe Netz teilen (Router zu Router). Die Kosten einer
       Richtung sind die Ausgangskosten der VORHERGEHENDEN Seite (OSPF: Summe der Ausgangs-Schnittstellen). */
    const kanten = new Map();
    const kante = (a) => { if (!kanten.has(a)) kanten.set(a, []); return kanten.get(a); };
    const addKante = (a, b, ab, ba, netzwerk) => {
      kante(a).push({nach: b, cost: ab, netzwerk});
      kante(b).push({nach: a, cost: ba, netzwerk});
    };
    for (let i = 0; i < lsas.length; i++) for (let j = i + 1; j < lsas.length; j++) {
      const A = lsas[i], B = lsas[j];
      if (A.adv === B.adv) continue;
      for (const la of A.links) for (const lb of B.links) {
        if (la.typ !== "stub" || lb.typ !== "stub") continue;
        if (la.netz !== lb.netz || la.maske !== lb.maske) continue;
        addKante(lsaKey(A), lsaKey(B), la.cost, lb.cost, {a: la, b: lb});
      }
    }
    /* Ein ABR hat je Gebiet eine LSA: dieselbe Router-ID, Kosten 0. */
    for (const A of lsas) for (const B of lsas) if (A !== B && A.adv === B.adv) addKante(lsaKey(A), lsaKey(B), 0, 0, null);

    const dist = new Map(), vor = new Map();
    for (const s of start) dist.set(lsaKey(s), 0);
    const offen = new Set(dist.keys());
    while (offen.size) {
      let best = null, bd = Infinity;
      for (const k of offen) if (dist.get(k) < bd) { bd = dist.get(k); best = k; }
      if (best == null) break;
      offen.delete(best);
      for (const e of kanten.get(best) || []) {
        const nd = bd + e.cost;
        if (nd < (dist.get(e.nach) ?? Infinity)) { dist.set(e.nach, nd); vor.set(e.nach, {von: best, netzwerk: e.netzwerk}); offen.add(e.nach); }
      }
    }

    const ergebnis = [];
    const nimm = (r) => {
      if (!r.nh || !r.aus || eigenIps.has(r.nh) || eigenNetz.has(r.netz + "/" + r.maske)) return;
      const alt = ergebnis.find(x => x.netz === r.netz && x.maske === r.maske);
      if (!alt) { ergebnis.push(r); return; }
      if (r.typ === "O" && alt.typ !== "O") { Object.assign(alt, r); return; }
      if (r.typ === alt.typ && r.metrik < alt.metrik) Object.assign(alt, r);
    };
    for (const [key, d] of dist) {
      if (d === 0) continue;
      const l = knoten.get(key);
      if (!l) continue;
      /* ersten Hop und Ausgangsschnittstelle aus dem Pfad rekonstruieren */
      let cur = key, erst = null;
      while (vor.has(cur)) { const v = vor.get(cur); erst = {von: v.von, nach: cur, netzwerk: v.netzwerk}; cur = v.von; }
      if (!erst || !erst.netzwerk) continue;
      const eigenLink = erst.netzwerk.a, fremdLink = erst.netzwerk.b;
      if (!eigenLink || !fremdLink) continue;
      const eigenLsa = knoten.get(erst.von);
      const aus = eigenLink.aus || (eigeneNetze(L, g).find(e => e.netz === eigenLink.netz && e.maske === eigenLink.maske) || {}).name || null;
      const typ = l.area === (eigenLsa ? eigenLsa.area : null) ? "O" : "O IA";
      for (const link of l.links) {
        if (!link.netz || !IP.maskeGueltig(link.maske)) continue;
        if (link.typ === "default") {
          nimm({netz: "0.0.0.0", maske: "0.0.0.0", praefix: 0, nh: fremdLink.ip, aus,
                ad: AD, typ: "O*E2", metrik: 20, area: l.area});
          continue;
        }
        nimm({netz: link.netz, maske: link.maske, praefix: link.praefix != null ? link.praefix : IP.praefix(link.maske),
              nh: fremdLink.ip, aus, ad: AD, typ, metrik: d + (link.cost || 1), area: l.area});
      }
    }
    return ergebnis;
  }

  /* ---------- Öffentliche Anzeigehilfen (Konsole/Inspektor, ohne eigenen Lauf) ---------- */
  function leseLauf(netz){ return Sim._lauf(netz, {art: "lesen"}); }
  function tabelle(netz, id){
    const g = netz.geraete[id];
    if (!istOspf(g)) return [];
    const z = (netz.zustand && netz.zustand[id] && netz.zustand[id].ospf) || null;
    if (!z) return [];
    try { return routen(leseLauf(netz), g); } catch (e) { return []; }
  }
  function nachbarn(netz, id){
    const g = netz.geraete[id];
    if (!istOspf(g)) return [];
    const z = (netz.zustand && netz.zustand[id] && netz.zustand[id].ospf) || null;
    if (!z) return [];
    return Object.values(z.neighbors || {}).map(n => Object.assign({}, n, {
      zustand: !/^Full/.test(n.state) ? n.state
        : n.routerId === ((z.dr || {})[n.ifc] || {}).dr ? "FULL/DR"
        : n.routerId === ((z.dr || {})[n.ifc] || {}).bdr ? "FULL/BDR" : "FULL/DROTHER"}));
  }
  function lsdb(netz, id){
    const z = (netz.zustand && netz.zustand[id] && netz.zustand[id].ospf) || null;
    return z ? Object.values(z.lsdb || {}) : [];
  }
  function interfaceZustand(netz, id, ifName){
    const g = netz.geraete[id];
    if (!istOspf(g)) return null;
    const L = leseLauf(netz);
    const x = ifcListe(L, g).find(y => !ifName || y.ifc.name === ifName);
    return x || null;
  }

  return {empfangen, bereit, routen, tabelle, nachbarn, lsdb, interfaceZustand,
          konfig, istOspf, ifcListe, routerId, signatur,
          MC_ALLE, MAC_ALLE, MC_DR, MAC_DR, AD};
})();
