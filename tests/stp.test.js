"use strict";
/* Spanning Tree und EtherChannel (Architektur § 30).
   Die Fälle bauen ihre Netze selbst (kein Zufall): drei Switches im Dreieck, zwei Switches mit
   einem Bündel. Gemessen wird über die echte Simulation (Sim.ping) und die echte Konsole
   (CLI.eingabe), nicht über den Prompt. */

gruppe("Sim: Spanning Tree", () => {
  const IP1 = "192.168.1.";
  function host(n, id, nr){
    Modell.geraet(n, "pc", {id, name: id.toUpperCase()});
    Modell.setzen(n, id, "if.eth0.ip", IP1 + nr);
    Modell.setzen(n, id, "if.eth0.maske", "255.255.255.0");
    return id;
  }
  function dreieck(){
    const n = Modell.neu();
    for (const id of ["sw1", "sw2", "sw3"]) Modell.geraet(n, "switch", {id, name: id.toUpperCase()});
    host(n, "pc1", 11); host(n, "pc2", 12); host(n, "pc3", 13);
    Modell.verbinden(n, {geraet: "pc1"}, {geraet: "sw1", port: "Fa0/1"});
    Modell.verbinden(n, {geraet: "pc2"}, {geraet: "sw2", port: "Fa0/1"});
    Modell.verbinden(n, {geraet: "pc3"}, {geraet: "sw3", port: "Fa0/1"});
    Modell.verbinden(n, {geraet: "sw1", port: "Gi0/1"}, {geraet: "sw2", port: "Gi0/1"});
    Modell.verbinden(n, {geraet: "sw2", port: "Gi0/2"}, {geraet: "sw3", port: "Gi0/1"});
    Modell.verbinden(n, {geraet: "sw3", port: "Gi0/2"}, {geraet: "sw1", port: "Gi0/2"});
    return n;
  }
  const stpAn = (n, modus) => { for (const id of ["sw1", "sw2", "sw3"]) Modell.setzen(n, id, "stp", {modus: modus || "rapid-pvst", prioritäten: {}}); };
  const rollen = (n, id) => Sim.stp.lesen(n, id).vlans["1"].ports;
  const echos = r => (r.antworten || []).filter(a => a && (a.ok || a.art === "echo")).length;
  const nichtAus = ports => Object.entries(ports).filter(([, p]) => p.rolle !== "disabled");

  pruefe("(a) Dreieck ohne STP endet im Sturm, mit STP blockiert ein Port und Daten kommen an", () => {
    const ohne = dreieck();
    const r0 = Sim.ping(ohne, "pc1", IP1 + "12", {anzahl: 2});
    erwarte.wahr(!!r0.trace, "Trace vorhanden");
    erwarte.gleich(r0.trace.abbruch, "STORM", "ohne STP: Broadcast-Sturm");

    const mit = dreieck();
    stpAn(mit);
    const alle = ["sw1", "sw2", "sw3"].flatMap(id => nichtAus(rollen(mit, id)).map(([p, x]) => ({id, port: p, ...x})));
    const blockiert = alle.filter(x => x.ziel === "blocking");
    erwarte.gleich(blockiert.length, 1, "genau ein blockierter Port im Dreieck");
    erwarte.gleich(blockiert[0].rolle, "alternate", "der blockierte Port ist Alternate");
    const r1 = Sim.ping(mit, "pc1", IP1 + "12", {anzahl: 2});
    erwarte.gleich(r1.trace.abbruch, null, "mit STP kein Sturm");
    erwarte.wahr(echos(r1) > 0, "Ping erreicht das Ziel");
    const gründe = r1.trace.ereignisse.map(e => e.grund).filter(Boolean);
    erwarte.wahr(gründe.includes("STP_BLOCKED"), "Datenverkehr am blockierten Port wird mit STP_BLOCKED verworfen");
  });

  pruefe("(b) Root-Wahl: niedrigere Priorität gewinnt, bei Gleichstand die kleinere MAC", () => {
    const n = dreieck();
    stpAn(n);
    Modell.setzen(n, "sw2", "stp.prioritäten", {"1": 4096});
    const st2 = Sim.stp.lesen(n, "sw2");
    erwarte.wahr(st2.vlans["1"].istRoot, "SW2 ist mit Priorität 4096 die Wurzel");
    erwarte.gleich(st2.vlans["1"].rootId, Sim.stp.bridgeId(n.geraete.sw2, 1), "Root ID ist die Bridge-ID von SW2");

    const gleich = dreieck();
    stpAn(gleich);
    const macs = ["sw1", "sw2", "sw3"].map(id => ({id, m: Sim.stp.bridgesMac(gleich.geraete[id])}));
    macs.sort((a, b) => parseInt(a.m.replace(/[^0-9a-f]/g, ""), 16) - parseInt(b.m.replace(/[^0-9a-f]/g, ""), 16));
    const soll = macs[0].id;
    const st = Sim.stp.lesen(gleich, soll);
    erwarte.wahr(st.vlans["1"].istRoot, `bei gleicher Priorität ist ${soll} (kleinste MAC) die Wurzel`);
    erwarte.gleich(st.vlans["1"].rootId, Sim.stp.bridgeId(gleich.geraete[soll], 1), "Root ID passt");
  });

  pruefe("(c) Konvergenz nach Link-Ausfall: blockierter Port springt ein, kein Sturm", () => {
    const n = dreieck();
    stpAn(n);
    Modell.setzen(n, "sw1", "stp.prioritäten", {"1": 4096});
    Sim.stp.lesen(n, "sw1");
    /* Die direkte Leitung SW1–SW2 fällt aus. */
    const k = Modell.kabelAn(n, "sw1", "Gi0/1");
    erwarte.wahr(!!k, "Leitung SW1–SW2 vorhanden");
    Modell.trennen(n, k.kabel.id);
    /* Neu rechnen: Der blockierte Port wird zum Root-Port, wartet aber kurz (RSTP ≈ 1 s). */
    Sim.stp.lesen(n, "sw2");
    Sim.vergehen(n, 2000);
    const r = Sim.ping(n, "pc1", IP1 + "12", {anzahl: 2});
    erwarte.gleich(r.trace.abbruch, null, "kein Sturm nach dem Ausfall");
    erwarte.wahr(echos(r) > 0, "nach der Konvergenz ist das Ziel wieder erreichbar");
    const sw2 = Sim.stp.lesen(n, "sw2").vlans["1"];
    erwarte.wahr(!!sw2.rootPort, "SW2 hat wieder einen Root-Port");
    erwarte.falsch(Object.values(sw2.ports).some(p => p.rolle === "root" && p.ziel === "blocking"), "der Root-Port ist nicht blockiert");
  });

  function zweiSwitches(modus, kanal){
    const n = Modell.neu();
    Modell.geraet(n, "switch", {id: "sw1", name: "SW1"});
    Modell.geraet(n, "switch", {id: "sw2", name: "SW2"});
    host(n, "pc1", 11); host(n, "pc2", 12);
    Modell.verbinden(n, {geraet: "pc1"}, {geraet: "sw1", port: "Fa0/1"});
    Modell.verbinden(n, {geraet: "pc2"}, {geraet: "sw2", port: "Fa0/1"});
    Modell.verbinden(n, {geraet: "sw1", port: "Gi0/1"}, {geraet: "sw2", port: "Gi0/1"});
    if (kanal) Modell.verbinden(n, {geraet: "sw1", port: "Gi0/2"}, {geraet: "sw2", port: "Gi0/2"});
    for (const id of ["sw1", "sw2"]) Modell.setzen(n, id, "stp", {modus: modus || "rapid-pvst", prioritäten: {}});
    if (kanal) for (const id of ["sw1", "sw2"]) Modell.setzen(n, id, "channels", [{id: "Po1", ports: ["Gi0/1", "Gi0/2"], modus: "active"}]);
    return n;
  }

  pruefe("(d) BPDU Guard schaltet den Port ab (err-disabled, Grund BPDU_GUARD)", () => {
    const n = zweiSwitches();
    Modell.setzen(n, "sw2", "ports.Gi0/1.stp", {portfast: true, bpduguard: true});
    const r = Sim.ping(n, "pc1", IP1 + "12", {anzahl: 2});
    const gruende = r.trace.ereignisse.map(e => e.grund).filter(Boolean);
    erwarte.wahr(gruende.includes("BPDU_GUARD"), "Trace nennt BPDU_GUARD");
    erwarte.wahr(!!(n.zustand.sw2 && n.zustand.sw2.errdisabled && n.zustand.sw2.errdisabled["Gi0/1"]), "SW2 Gi0/1 ist err-disabled");
    erwarte.gleich(Modell.portStatus(n, "sw2", "Gi0/1").status, "aus", "der Port ist aus");
    erwarte.gleich(echos(r), 0, "ohne Uplink kommt der Ping nicht an");
    /* Zurücksetzen ohne Konfigurationsänderung ist nicht genug: der Guard würde wieder zuschlagen. */
    delete n.zustand.sw2.errdisabled["Gi0/1"];
    Modell.setzen(n, "sw2", "ports.Gi0/1.stp", {portfast: true});
    Sim.stp.lesen(n, "sw2");
    const r2 = Sim.ping(n, "pc1", IP1 + "12", {anzahl: 2});
    erwarte.wahr(echos(r2) > 0, "ohne BPDU Guard läuft der Uplink wieder");
  });

  pruefe("(e) EtherChannel: zwei Links ein Bündel, ein Mitglied fällt aus", () => {
    const n = zweiSwitches("rapid-pvst", true);
    const kz = Sim.stp.kanalZustand(n, n.geraete.sw1)[0];
    erwarte.wahr(kz.up, "Bündel Po1 ist aktiv");
    erwarte.gleich(kz.ports.map(p => p.status), ["P", "P"], "beide Mitglieder sind gebündelt");
    erwarte.gleich(kz.ports.map(p => p.remote), ["active", "active"], "LACP verhandelt mit der Gegenstelle");
    const st = Sim.stp.lesen(n, "sw1").vlans["1"];
    const rollenPo = Object.entries(st.ports).filter(([k]) => k === "Po1");
    erwarte.gleich(rollenPo.length, 1, "STP sieht genau einen logischen Link Po1");
    erwarte.falsch(Object.values(st.ports).some(p => p.ziel === "blocking"), "kein blockierter Port im Bündel");
    const r1 = Sim.ping(n, "pc1", IP1 + "12", {anzahl: 2});
    erwarte.wahr(echos(r1) > 0, "Ping über das Bündel");

    Modell.trennen(n, Modell.kabelAn(n, "sw1", "Gi0/1").kabel.id);
    const kz2 = Sim.stp.kanalZustand(n, n.geraete.sw1)[0];
    erwarte.wahr(kz2.up, "Bündel bleibt aktiv, solange ein Port up ist");
    erwarte.gleich(kz2.ports.map(p => p.status), ["D", "P"], "ein Mitglied down, eines gebündelt");
    Sim.vergehen(n, 2000);
    const r2 = Sim.ping(n, "pc1", IP1 + "12", {anzahl: 2});
    erwarte.wahr(echos(r2) > 0, "Ping nach dem Ausfall eines Mitglieds");
  });

  pruefe("(e2) LACP passive/passive verhandelt nicht: ETHERCHANNEL_DOWN", () => {
    const n = zweiSwitches();
    Modell.verbinden(n, {geraet: "sw1", port: "Gi0/2"}, {geraet: "sw2", port: "Gi0/2"});
    for (const id of ["sw1", "sw2"]) Modell.setzen(n, id, "channels", [{id: "Po1", ports: ["Gi0/1", "Gi0/2"], modus: "passive"}]);
    erwarte.falsch(Sim.stp.kanalZustand(n, n.geraete.sw1)[0].up, "passive/passive ist kein Bündel");
    const r = Sim.ping(n, "pc1", IP1 + "12", {anzahl: 1});
    erwarte.wahr(r.trace.ereignisse.some(e => e.grund === "ETHERCHANNEL_DOWN"), "Trace nennt ETHERCHANNEL_DOWN");
  });

  pruefe("(f) show spanning-tree, summary und etherchannel summary", () => {
    const n = zweiSwitches("rapid-pvst", true);
    const s = CLI.sitzung(n, "sw1", {});
    s.modus = "priv";
    const a = CLI.eingabe(s, "show spanning-tree");
    erwarte.enthaelt(a.ausgabe, "VLAN0001", "VLAN-Kopf");
    erwarte.enthaelt(a.ausgabe, "Root ID", "Root ID");
    erwarte.enthaelt(a.ausgabe, "FWD", "ein Port leitet");
    erwarte.enthaelt(a.ausgabe, "Po1", "das Bündel steht als Po1");
    const b = CLI.eingabe(s, "show spanning-tree summary");
    erwarte.enthaelt(b.ausgabe, "Switch is in rapid-pvst mode", "Modus");
    erwarte.enthaelt(b.ausgabe, "Blocking", "Zählzeile");
    const c = CLI.eingabe(s, "show etherchannel summary");
    erwarte.enthaelt(c.ausgabe, "Po1(SU)", "Bündel in use");
    erwarte.enthaelt(c.ausgabe, "LACP", "Verhandlung");
  });

  pruefe("(g) Bestand: STP ist standardmäßig aus, VLAN/Trunk/Port-Security bleiben unverändert", () => {
    const n = Modell.neu();
    Modell.geraet(n, "switch", {id: "sw1", name: "SW1"});
    Modell.geraet(n, "pc", {id: "pc1", name: "PC1"});
    Modell.geraet(n, "pc", {id: "pc2", name: "PC2"});
    Modell.setzen(n, "pc1", "if.eth0.ip", IP1 + "11"); Modell.setzen(n, "pc1", "if.eth0.maske", "255.255.255.0");
    Modell.setzen(n, "pc2", "if.eth0.ip", IP1 + "12"); Modell.setzen(n, "pc2", "if.eth0.maske", "255.255.255.0");
    Modell.verbinden(n, {geraet: "pc1"}, {geraet: "sw1", port: "Fa0/1"});
    Modell.verbinden(n, {geraet: "pc2"}, {geraet: "sw1", port: "Fa0/2"});
    erwarte.falsch(Sim.stp.aktiv(n.geraete.sw1), "ohne running.stp ist STP aus");
    erwarte.falsch(/spanning-tree/.test(CLI.runningConfig(n.geraete.sw1)), "keine STP-Zeile in der running-config");
    const r = Sim.ping(n, "pc1", IP1 + "12", {anzahl: 2});
    erwarte.wahr(echos(r) > 0, "ein Switch ohne STP leitet normal");
    /* VLAN-Trennung wirkt weiterhin: PC2 in VLAN 2, PC1 in VLAN 1 -> kein Durchlass. */
    Modell.vlan(n, "sw1", 2);
    Modell.setzen(n, "sw1", "ports.Fa0/2.accessVlan", 2);
    const r2 = Sim.ping(n, "pc1", IP1 + "12", {anzahl: 1});
    const gründe = r2.trace.ereignisse.map(e => e.grund).filter(Boolean);
    erwarte.wahr(gründe.includes("DROP_VLAN") || gründe.includes("ARP_NO_REPLY"), "VLAN-Trennung greift ohne STP");
  });
});
