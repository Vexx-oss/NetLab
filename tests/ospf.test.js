"use strict";
/* OSPFv2 end-to-end (Architektur § 29): Nachbarschaft, LSDB, SPF, Routen O/O IA/O*E2, Konsole.
   Geprüft werden echte Ausgaben und Traces – keine „enthaelt(quelle, …)“-Zusicherungen. */
gruppe("OSPFv2", () => {
  /* Zwei Router, je ein LAN, dazwischen eine /30-Strecke. Kein statisches Routing. */
  function netzOspf(o = {}){
    const n = Modell.neu();
    Modell.geraet(n, "router", {id: "r1", name: "R1"});
    Modell.geraet(n, "router", {id: "r2", name: "R2"});
    Modell.geraet(n, "pc", {id: "pc1", name: "PC1"});
    Modell.geraet(n, "pc", {id: "pc2", name: "PC2"});
    Modell.verbinden(n, {geraet: "r1", port: "Gi0/1"}, {geraet: "r2", port: "Gi0/1"});
    Modell.verbinden(n, {geraet: "pc1"}, {geraet: "r1", port: "Gi0/0"});
    Modell.verbinden(n, {geraet: "pc2"}, {geraet: "r2", port: "Gi0/0"});
    const rIf = (id, port, ip, maske) => {
      Modell.setzen(n, id, `if.${port}.ip`, ip);
      Modell.setzen(n, id, `if.${port}.maske`, maske);
      Modell.setzen(n, id, `if.${port}.shutdown`, false);
    };
    rIf("r1", "Gi0/0", "10.0.1.1", "255.255.255.0");
    rIf("r1", "Gi0/1", "10.0.12.1", "255.255.255.252");
    rIf("r2", "Gi0/0", "10.0.2.1", "255.255.255.0");
    rIf("r2", "Gi0/1", "10.0.12.2", "255.255.255.252");
    const host = (id, ip) => {
      for (const [f, w] of Object.entries({ip, maske: "255.255.255.0", gw: ip.replace(/\d+$/, "1")})) Modell.setzen(n, id, "if.eth0." + f, w);
    };
    host("pc1", "10.0.1.10"); host("pc2", "10.0.2.10");
    const ospf = (netze, extra) => Object.assign({prozess: 1, routerId: "", netze, passive: [], defaultOriginate: false}, extra || {});
    Modell.setzen(n, "r1", "ospf", o.r1Ospf || ospf([
      {netz: "10.0.1.0", wc: "0.0.0.255", area: 0},
      {netz: "10.0.12.0", wc: "0.0.0.3", area: 0}], {routerId: "1.1.1.1"}));
    Modell.setzen(n, "r2", "ospf", o.r2Ospf || ospf([
      {netz: "10.0.2.0", wc: "0.0.0.255", area: 0},
      {netz: "10.0.12.0", wc: "0.0.0.3", area: 0}], {routerId: "2.2.2.2"}));
    return n;
  }

  pruefe("(a) zwei Router werden FULL, Route O wird installiert, Ping über beide klappt", () => {
    const n = netzOspf();
    const r = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 5});
    erwarte.wahr(r.ok, r.text + " / " + JSON.stringify(r.antworten));
    const proto = r.trace.ereignisse.filter(e => e.proto === "OSPF");
    erwarte.wahr(proto.length > 0, "OSPF-Pakete in der Trace");
    const typen = new Set(proto.filter(e => e.frame && e.frame.ospf).map(e => e.frame.ospf.typ));
    for (const t of ["hello", "dbd", "lsr", "lsu", "lsack"]) erwarte.wahr(typen.has(t), "OSPF-Pakettyp fehlt: " + t + " (gesehen: " + [...typen].join(",") + ")");
    const nb = Sim.ospf.nachbarn(n, "r1");
    erwarte.gleich(nb.length, 1);
    erwarte.passt(nb[0].zustand, /^FULL/);
    const nb2 = Sim.ospf.nachbarn(n, "r2");
    erwarte.gleich(nb2.length, 1);
    erwarte.passt(nb2[0].zustand, /^FULL/);
    const tab = Sim.routingTabelle(n, "r1");
    const o = tab.find(x => x.typ === "O" && x.netz === "10.0.2.0");
    erwarte.wahr(!!o, "OSPF-Route 10.0.2.0/24 fehlt: " + JSON.stringify(tab));
    erwarte.gleich(o.ad, 110);
    erwarte.gleich(o.nh, "10.0.12.2");
  });

  pruefe("(b) Area-Mismatch: kein Nachbar, Grund OSPF_AREA_MISMATCH in der Trace", () => {
    const n = netzOspf({r2Ospf: {prozess: 1, routerId: "", passive: [], defaultOriginate: false, netze: [
      {netz: "10.0.2.0", wc: "0.0.0.255", area: 0},
      {netz: "10.0.12.0", wc: "0.0.0.3", area: 1}]}});
    const r = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 3});
    erwarte.falsch(r.ok, "Ping darf ohne Nachbarschaft scheitern");
    const e = r.trace.ereignisse.find(x => x.grund === "OSPF_AREA_MISMATCH");
    erwarte.wahr(!!e, "OSPF_AREA_MISMATCH fehlt in der Trace");
    erwarte.enthaelt(e.text, "Area 1");
    erwarte.enthaelt(e.text, "Area 0");
    erwarte.gleich(Sim.ospf.nachbarn(n, "r1").length, 0);
    erwarte.gleich(Sim.ospf.nachbarn(n, "r2").length, 0);
    erwarte.gleich(Sim.routingTabelle(n, "r1").filter(x => String(x.typ).startsWith("O")).length, 0);
  });

  pruefe("(c) Passive Schnittstelle: kein Hello, keine Nachbarschaft, Grund OSPF_PASSIVE", () => {
    const n = netzOspf({r2Ospf: {prozess: 1, routerId: "", defaultOriginate: false,
      netze: [{netz: "10.0.2.0", wc: "0.0.0.255", area: 0}, {netz: "10.0.12.0", wc: "0.0.0.3", area: 0}],
      passive: ["Gi0/1"]}});
    const r = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 3});
    erwarte.falsch(r.ok, "Ping darf ohne Nachbarschaft scheitern");
    const e = r.trace.ereignisse.find(x => x.grund === "OSPF_PASSIVE");
    erwarte.wahr(!!e, "OSPF_PASSIVE fehlt in der Trace");
    erwarte.enthaelt(e.text, "passive");
    erwarte.gleich(Sim.ospf.nachbarn(n, "r1").length, 0);
    /* R2 schickt auf der passiven Schnittstelle kein einziges Hello. */
    const hellosR2 = r.trace.ereignisse.filter(x => x.geraet === "r2" && x.art === "senden" && x.frame && x.frame.ospf && x.frame.ospf.typ === "hello");
    erwarte.gleich(hellosR2.length, 0);
    const hellosR1 = r.trace.ereignisse.filter(x => x.geraet === "r1" && x.art === "senden" && x.frame && x.frame.ospf && x.frame.ospf.typ === "hello");
    erwarte.wahr(hellosR1.length > 0, "R1 muss trotzdem Hello senden");
  });

  pruefe("(d) running-config-Roundtrip für OSPF und ip ospf", () => {
    const n = Modell.neu();
    Modell.geraet(n, "router", {id: "r1", name: "R1"});
    const s = CLI.sitzung(n, "r1");
    for (const z of ["enable", "configure terminal", "router ospf 1", "router-id 1.1.1.1",
      "network 10.0.1.0 0.0.0.255 area 0", "network 10.0.12.0 0.0.0.3 area 0",
      "passive-interface Gi0/2", "default-information originate", "exit",
      "interface Gi0/1", "ip ospf cost 10", "ip ospf priority 50",
      "ip ospf hello-interval 5", "ip ospf dead-interval 20", "end"]) {
      const r = CLI.eingabe(s, z);
      erwarte.falsch(r.fehler, `Befehl abgelehnt: ${z} → ${r.ausgabe}`);
    }
    const g = n.geraete.r1;
    erwarte.gleich(g.running.ospf.prozess, 1);
    erwarte.gleich(g.running.ospf.netze, [
      {netz: "10.0.1.0", wc: "0.0.0.255", area: 0}, {netz: "10.0.12.0", wc: "0.0.0.3", area: 0}]);
    erwarte.gleich(g.running.ospf.passive, ["Gi0/2"]);
    erwarte.wahr(g.running.ospf.defaultOriginate);
    erwarte.gleich(g.running.if["Gi0/1"].ospf, {cost: 10, priority: 50, hello: 5, dead: 20});
    const text = CLI.runningConfig(g);
    for (const zeile of ["router ospf 1", "router-id 1.1.1.1", "network 10.0.1.0 0.0.0.255 area 0",
      "passive-interface GigabitEthernet0/2", "default-information originate",
      "ip ospf cost 10", "ip ospf priority 50", "ip ospf hello-interval 5", "ip ospf dead-interval 20"])
      erwarte.enthaelt(text, zeile);
    const frisch = Modell.neu();
    Modell.geraet(frisch, "router", {id: "r1", name: "R1"});
    const r2 = CLI.anwenden(frisch, "r1", "configure terminal\n" + text);
    erwarte.gleich([r2.ok, r2.fehler.length], [true, 0], JSON.stringify(r2.fehler));
    erwarte.gleich(frisch.geraete.r1.running.ospf, g.running.ospf, "OSPF-Konfiguration nach Roundtrip gleich");
    erwarte.gleich(frisch.geraete.r1.running.if["Gi0/1"].ospf, g.running.if["Gi0/1"].ospf);
    erwarte.gleich(CLI.runningConfig(frisch.geraete.r1), text, "Text nach Roundtrip zeichengleich");
  });

  pruefe("(e) show ip ospf neighbor zeigt FULL, show ip ospf database/interface und show ip protocols", () => {
    const n = netzOspf();
    const p = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 5});
    erwarte.wahr(p.ok, p.text);
    const s = CLI.sitzung(n, "r1");
    CLI.eingabe(s, "enable");
    const nb = CLI.eingabe(s, "show ip ospf neighbor").ausgabe;
    erwarte.enthaelt(nb, "Neighbor ID");
    erwarte.enthaelt(nb, "2.2.2.2");
    erwarte.passt(nb, /FULL\/(DR|BDR|DROTHER)/);
    erwarte.enthaelt(nb, "10.0.12.2");
    const db = CLI.eingabe(s, "show ip ospf database").ausgabe;
    erwarte.enthaelt(db, "Router Link States (Area 0)");
    erwarte.enthaelt(db, "1.1.1.1");
    erwarte.enthaelt(db, "2.2.2.2");
    const si = CLI.eingabe(s, "show ip ospf interface Gi0/1").ausgabe;
    erwarte.enthaelt(si, "Internet Address 10.0.12.1/30, Area 0");
    erwarte.enthaelt(si, "Neighbor Count is 1");
    const pr = CLI.eingabe(s, "show ip protocols").ausgabe;
    erwarte.enthaelt(pr, 'Routing Protocol is "ospf 1"');
    erwarte.enthaelt(pr, "10.0.12.0 0.0.0.3 area 0");
    erwarte.enthaelt(pr, "Distance: (default is 110)");
  });

  pruefe("show ip route zeigt O mit Verwaltungsdistanz 110 und Metrik", () => {
    const n = netzOspf();
    const p = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 5});
    erwarte.wahr(p.ok, p.text);
    const s = CLI.sitzung(n, "r1");
    CLI.eingabe(s, "enable");
    const route = CLI.eingabe(s, "show ip route").ausgabe;
    erwarte.passt(route, /O\s+10\.0\.2\.0\/24 \[110\/2\] via 10\.0\.12\.2/);
    erwarte.enthaelt(route, "O - OSPF, IA - OSPF inter area");
  });

  pruefe("default-information originate: R2 lernt O*E2, show ip route zeigt den Default", () => {
    const n = netzOspf();
    Modell.setzen(n, "r1", "ospf.defaultOriginate", true);
    const p = Sim.ping(n, "pc2", "10.0.1.10", {anzahl: 5});
    erwarte.wahr(p.ok, p.text);
    const tab = Sim.routingTabelle(n, "r2");
    const def = tab.find(x => x.typ === "O*E2");
    erwarte.wahr(!!def, "O*E2 fehlt: " + JSON.stringify(tab));
    erwarte.gleich([def.netz, def.maske, def.ad, def.nh], ["0.0.0.0", "0.0.0.0", 110, "10.0.12.1"]);
    const s = CLI.sitzung(n, "r2");
    CLI.eingabe(s, "enable");
    const route = CLI.eingabe(s, "show ip route").ausgabe;
    erwarte.enthaelt(route, "Gateway of last resort is 10.0.12.1 to network 0.0.0.0");
    const zeile = route.split("\n").find(z => z.includes("0.0.0.0/0"));
    erwarte.wahr(!!zeile, "Default-Zeile fehlt in show ip route");
    erwarte.passt(zeile, /O\*E2\s+0\.0\.0\.0\/0 \[110\/20\] via 10\.0\.12\.1/, "Default-Zeile");
  });

  pruefe("Multi-Area: ein ABR reicht die Route aus Area 1 als O IA weiter", () => {
    const n = netzOspf();
    Modell.geraet(n, "router", {id: "r3", name: "R3"});
    Modell.geraet(n, "pc", {id: "pc3", name: "PC3"});
    Modell.verbinden(n, {geraet: "r2", port: "Gi0/2"}, {geraet: "r3", port: "Gi0/1"});
    Modell.verbinden(n, {geraet: "pc3"}, {geraet: "r3", port: "Gi0/0"});
    for (const [p, w] of [["ip", "10.0.23.1"], ["maske", "255.255.255.252"], ["shutdown", false]]) Modell.setzen(n, "r2", "if.Gi0/2." + p, w);
    for (const [p, w] of [["ip", "10.0.23.2"], ["maske", "255.255.255.252"], ["shutdown", false]]) Modell.setzen(n, "r3", "if.Gi0/1." + p, w);
    for (const [p, w] of [["ip", "10.0.3.1"], ["maske", "255.255.255.0"], ["shutdown", false]]) Modell.setzen(n, "r3", "if.Gi0/0." + p, w);
    for (const [p, w] of [["ip", "10.0.3.20"], ["maske", "255.255.255.0"], ["gw", "10.0.3.1"]]) Modell.setzen(n, "pc3", "if.eth0." + p, w);
    /* R2 ist ABR: Gi0/1 in Area 0, Gi0/2 in Area 1. */
    Modell.setzen(n, "r2", "ospf.netze", [
      {netz: "10.0.2.0", wc: "0.0.0.255", area: 0},
      {netz: "10.0.12.0", wc: "0.0.0.3", area: 0},
      {netz: "10.0.23.0", wc: "0.0.0.3", area: 1}]);
    Modell.setzen(n, "r3", "ospf", {prozess: 1, routerId: "3.3.3.3", passive: [], defaultOriginate: false, netze: [
      {netz: "10.0.3.0", wc: "0.0.0.255", area: 1}, {netz: "10.0.23.0", wc: "0.0.0.3", area: 1}]});
    const p = Sim.ping(n, "pc1", "10.0.3.20", {anzahl: 5});
    erwarte.wahr(p.ok, p.text + " " + JSON.stringify(p.antworten));
    const tab = Sim.routingTabelle(n, "r1");
    const ia = tab.find(x => x.typ === "O IA" && x.netz === "10.0.3.0");
    erwarte.wahr(!!ia, "O IA für 10.0.3.0 fehlt: " + JSON.stringify(tab));
    erwarte.gleich(ia.nh, "10.0.12.2");
    const s = CLI.sitzung(n, "r1");
    CLI.eingabe(s, "enable");
    const route = CLI.eingabe(s, "show ip route").ausgabe;
    const zeile = route.split("\n").find(z => z.includes("10.0.3.0/24"));
    erwarte.wahr(!!zeile, "O-IA-Zeile fehlt in show ip route");
    erwarte.passt(zeile, /O IA\s+10\.0\.3\.0\/24 \[110\/3\] via 10\.0\.12\.2/, "O-IA-Zeile");
  });

  pruefe("MTU-Mismatch: Nachbarn bleiben unten, Grund OSPF_MTU_MISMATCH", () => {
    const n = netzOspf();
    Modell.setzen(n, "r2", "if.Gi0/1.ospf", {mtu: 1400});
    const r = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 3});
    erwarte.falsch(r.ok);
    const e = r.trace.ereignisse.find(x => x.grund === "OSPF_MTU_MISMATCH");
    erwarte.wahr(!!e, "OSPF_MTU_MISMATCH fehlt in der Trace");
    erwarte.enthaelt(e.text, "1400");
    erwarte.enthaelt(e.text, "1500");
    erwarte.gleich(Sim.ospf.nachbarn(n, "r1").length, 0);
  });

  pruefe("Dead-Interval: nach Sim.vergehen fällt der Nachbar auf Down (OSPF_NEIGHBOR_DOWN), der nächste Lauf konvergiert neu", () => {
    const n = netzOspf();
    const p1 = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 5});
    erwarte.wahr(p1.ok, p1.text);
    Sim.vergehen(n, 41000);
    const p2 = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 2});
    erwarte.falsch(p2.ok, "Nach Dead-Interval darf der alte Pfad nicht mehr tragen");
    const e = p2.trace.ereignisse.find(x => x.grund === "OSPF_NEIGHBOR_DOWN");
    erwarte.wahr(!!e, "OSPF_NEIGHBOR_DOWN fehlt in der Trace");
    erwarte.enthaelt(e.text, "Dead-Interval 40 s");
    erwarte.gleich(Sim.ospf.nachbarn(n, "r1").length, 0);
    const p3 = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 5});
    erwarte.wahr(p3.ok, "Neuer Lauf muss wieder konvergieren: " + p3.text);
    erwarte.gleich(Sim.ospf.nachbarn(n, "r1").length, 1);
  });

  pruefe("Über einen Switch: die Strecke wird aus der Topologie gefunden (Multicast im VLAN 1)", () => {
    const n = Modell.neu();
    Modell.geraet(n, "router", {id: "r1", name: "R1"});
    Modell.geraet(n, "router", {id: "r2", name: "R2"});
    Modell.geraet(n, "switch", {id: "sw1", name: "SW1"});
    Modell.geraet(n, "pc", {id: "pc1", name: "PC1"});
    Modell.geraet(n, "pc", {id: "pc2", name: "PC2"});
    Modell.verbinden(n, {geraet: "r1", port: "Gi0/1"}, {geraet: "sw1", port: "Gi0/1"});
    Modell.verbinden(n, {geraet: "r2", port: "Gi0/1"}, {geraet: "sw1", port: "Gi0/2"});
    Modell.verbinden(n, {geraet: "pc1"}, {geraet: "r1", port: "Gi0/0"});
    Modell.verbinden(n, {geraet: "pc2"}, {geraet: "r2", port: "Gi0/0"});
    for (const [id, port, ip, m] of [["r1", "Gi0/0", "10.1.1.1", "255.255.255.0"], ["r1", "Gi0/1", "10.1.12.1", "255.255.255.252"],
      ["r2", "Gi0/0", "10.1.2.1", "255.255.255.0"], ["r2", "Gi0/1", "10.1.12.2", "255.255.255.252"]]) {
      Modell.setzen(n, id, `if.${port}.ip`, ip); Modell.setzen(n, id, `if.${port}.maske`, m); Modell.setzen(n, id, `if.${port}.shutdown`, false);
    }
    for (const [id, ip, gw] of [["pc1", "10.1.1.10", "10.1.1.1"], ["pc2", "10.1.2.10", "10.1.2.1"]]) {
      Modell.setzen(n, id, "if.eth0.ip", ip); Modell.setzen(n, id, "if.eth0.maske", "255.255.255.0"); Modell.setzen(n, id, "if.eth0.gw", gw);
    }
    Modell.setzen(n, "r1", "ospf", {prozess: 1, routerId: "1.1.1.1", passive: [], defaultOriginate: false,
      netze: [{netz: "10.1.1.0", wc: "0.0.0.255", area: 0}, {netz: "10.1.12.0", wc: "0.0.0.3", area: 0}]});
    Modell.setzen(n, "r2", "ospf", {prozess: 1, routerId: "2.2.2.2", passive: [], defaultOriginate: false,
      netze: [{netz: "10.1.2.0", wc: "0.0.0.255", area: 0}, {netz: "10.1.12.0", wc: "0.0.0.3", area: 0}]});
    const p = Sim.ping(n, "pc1", "10.1.2.10", {anzahl: 5});
    erwarte.wahr(p.ok, p.text);
    erwarte.gleich(Sim.ospf.nachbarn(n, "r1").length, 1);
    erwarte.passt(Sim.ospf.nachbarn(n, "r1")[0].zustand, /^FULL/);
  });

  pruefe("Inhalt: zwei OSPF-Handtickets sind durchspielbar, Training, Wiki-Abschnitt und Hilfe stehen", () => {
    const ids = ["autohaus-ospf-01", "autohaus-ospf-02"];
    erwarte.gleich(ids.filter(id => !DATEN.tickets.some(t => t.id === id)), [], "OSPF-Handticket fehlt");
    const r = Spiel.testlauf({ids});
    const kaputt = r.filter(x => !x.bestanden).map(x => x.id + ": " + (x.fehler || []).join(" | "));
    if (kaputt.length) console.log(kaputt.join(String.fromCharCode(10)));
    erwarte.gleich(kaputt, [], "OSPF-Handtickets nicht durchspielbar");
    /* Die Fehler müssen die OSPF-Gründe wirklich auslösen (Wirkung vor Grün). */
    for (const [id, grund] of [["autohaus-ospf-01", "OSPF_PASSIVE"], ["autohaus-ospf-02", "OSPF_AREA_MISMATCH"]]) {
      const def = DATEN.tickets.find(t => t.id === id);
      const netz = def.netz(Zufall(1));
      const ziel = def.ziele[0];
      const pr = Sim.pruefeZiel(netz, ziel);
      const gesehen = [pr && pr.trace].filter(Boolean).flatMap(t => t.ereignisse.map(e => e.grund)).filter(Boolean);
      erwarte.wahr(gesehen.includes(grund), `${id} löst ${grund} nicht aus: ${gesehen.join(",")}`);
    }
    const tr = DATEN.trainings.find(t => t.id === "tr-route-ospf-nachbar");
    erwarte.wahr(!!tr, "Training tr-route-ospf-nachbar fehlt");
    erwarte.gleich([tr.skill, tr.art, tr.geraet], ["lab.route", "stoerung", "router"]);
    const wiki = DATEN.wiki["lab.route"];
    const abschnitt = (wiki.abschnitte || []).find(a => a.titel === "OSPF: Nachbarn, LSDB, SPF");
    erwarte.wahr(!!abschnitt, "Wiki-Abschnitt OSPF fehlt");
    erwarte.enthaelt(abschnitt.html, "224.0.0.5");
    erwarte.enthaelt(abschnitt.html, "Administrative Distanz 110");
    const hilfe = DATEN.hilfen.VORSCHLAEGE.find(v => v.id === "route-ios-ospf-nachbarn");
    erwarte.wahr(!!hilfe, "Hilfe-Vorschlag für show ip ospf neighbor fehlt");
    erwarte.gleich([hilfe.befehl, hilfe.art], ["show ip ospf neighbor", "pruefen"]);
  });
});
