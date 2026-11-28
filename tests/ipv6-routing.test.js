"use strict";
/* IPv6-Routing und SLAAC (Architektur § 34, Fassung 4.1).
   Geprüft wird die WIRKUNG: Paket über zwei Router, Adressbildung aus dem Router Advertisement,
   ehrliche Gründe (RA_MISSING, NO_IP6_ROUTE) und der running-config-Roundtrip. */
gruppe("IPv6-Routing und SLAAC (4.1)", () => {
  const e = (s, ...zeilen) => { let r; for (const z of zeilen) r = CLI.eingabe(s, z); return r; };

  /* Zwei Router an einer Standleitung, je ein PC im LAN. */
  function zweiRouter(){
    const n = Modell.neu();
    Modell.geraet(n, "router", {id: "r1", name: "R1"});
    Modell.geraet(n, "router", {id: "r2", name: "R2"});
    Modell.geraet(n, "pc", {id: "pc1", name: "PC1"});
    Modell.geraet(n, "pc", {id: "pc2", name: "PC2"});
    Modell.verbinden(n, {geraet: "pc1"}, {geraet: "r1", port: "Gi0/0"});
    Modell.verbinden(n, {geraet: "pc2"}, {geraet: "r2", port: "Gi0/0"});
    Modell.verbinden(n, {geraet: "r1", port: "Gi0/1"}, {geraet: "r2", port: "Gi0/1"});
    Modell.setzen(n, "pc1", "if.eth0", {an: true, dhcp: false, ip: "192.168.1.10", maske: "255.255.255.0", gw: "192.168.1.1", dns: "",
      ip6: [{adresse: "2001:db8:1::10", praefix: 64}], ip6auto: false, gw6: "2001:db8:1::1"});
    Modell.setzen(n, "pc2", "if.eth0", {an: true, dhcp: false, ip: "192.168.2.20", maske: "255.255.255.0", gw: "192.168.2.1", dns: "",
      ip6: [{adresse: "2001:db8:2::20", praefix: 64}], ip6auto: false, gw6: "2001:db8:2::1"});
    for (const [id, lan, trans] of [["r1", "2001:db8:1::1", "2001:db8:12::1"], ["r2", "2001:db8:2::1", "2001:db8:12::2"]]) {
      Modell.setzen(n, id, "if.Gi0/0.ip6", [{adresse: lan, praefix: 64}]);
      Modell.setzen(n, id, "if.Gi0/0.shutdown", false);
      Modell.setzen(n, id, "if.Gi0/1.ip6", [{adresse: trans, praefix: 64}]);
      Modell.setzen(n, id, "if.Gi0/1.shutdown", false);
      Modell.setzen(n, id, "ipv6.unicastRouting", true);
    }
    Modell.setzen(n, "r1", "routen6", [{netz: "2001:db8:2::", praefix: 64, nh: "2001:db8:12::2", aus: null, ad: 1}]);
    Modell.setzen(n, "r2", "routen6", [{netz: "2001:db8:1::", praefix: 64, nh: "2001:db8:12::1", aus: null, ad: 1}]);
    return n;
  }

  pruefe("Ping6 über zwei Router: statische Route in beide Richtungen, Hop Limit sinkt", () => {
    const n = zweiRouter();
    const r = Sim.ping6(n, "pc1", "2001:db8:2::20");
    erwarte.wahr(r.ok, r.text);
    const fwd = r.trace.ereignisse.filter(x => x.frame && x.frame.ip6 && x.frame.ip6.hlim != null);
    erwarte.wahr(fwd.some(x => x.frame.ip6.hlim === 63), "erster Router senkt das Hop Limit auf 63");
    erwarte.wahr(fwd.some(x => x.frame.ip6.hlim === 62), "zweiter Router senkt es auf 62");
  });

  pruefe("Ohne Route: NO_IP6_ROUTE, kein erfundener Erfolg", () => {
    const n = zweiRouter();
    Modell.setzen(n, "r1", "routen6", []);
    const r = Sim.ping6(n, "pc1", "2001:db8:2::20");
    erwarte.falsch(r.ok);
    erwarte.gleich(r.grund, "NO_IP6_ROUTE");
    erwarte.wahr(r.trace.ereignisse.some(x => x.grund === "NO_IP6_ROUTE"), "Grund steht im Trace");
  });

  pruefe("Ohne ipv6 unicast-routing leitet der Router nicht weiter", () => {
    const n = zweiRouter();
    Modell.setzen(n, "r1", "ipv6.unicastRouting", false);
    const r = Sim.ping6(n, "pc1", "2001:db8:2::20");
    erwarte.falsch(r.ok);
    erwarte.gleich(r.grund, "NO_IP6_ROUTE");
  });

  /* Salon: Router mit globalem /64 und RA, Host mit ip6auto. */
  function slaacNetz(ra) {
    const n = DATEN.beispiele.salon();
    Modell.setzen(n, "r1", "if.Gi0/0.ip6", [{adresse: "2001:db8:1::1", praefix: 64}]);
    Modell.setzen(n, "r1", "if.Gi0/0.shutdown", false);
    Modell.setzen(n, "r1", "ipv6.unicastRouting", true);
    Modell.setzen(n, "r1", "ra.an", !!ra);
    Modell.setzen(n, "kasse", "if.eth0.ip6", []);
    Modell.setzen(n, "kasse", "if.eth0.ip6auto", true);
    return n;
  }

  pruefe("SLAAC: Host bildet die Adresse aus dem RA und erreicht den Router", () => {
    const n = slaacNetz(true);
    const r = Sim.ping6(n, "kasse", "2001:db8:1::1");
    erwarte.wahr(r.ok, r.text);
    const a = Sim.ipv6.adressen(n.geraete.kasse).find(x => x.quelle === "slaac");
    erwarte.wahr(!!a, "SLAAC-Adresse steht in der Schnittstelle");
    erwarte.gleich(a.praefix, 64);
    erwarte.passt(a.adresse, /^2001:db8:1:/, "Adresse aus dem beworbenen Präfix");
    const ra = r.trace.ereignisse.find(x => x.frame && x.frame.ra);
    erwarte.wahr(!!ra, "Router Advertisement im Trace");
  });

  pruefe("Ohne RA: RA_MISSING statt Timeout", () => {
    const n = slaacNetz(false);
    const r = Sim.ping6(n, "kasse", "2001:db8:1::1");
    erwarte.falsch(r.ok);
    erwarte.gleich(r.grund, "RA_MISSING");
    erwarte.gleich(Sim.ipv6.adressen(n.geraete.kasse).filter(x => x.quelle === "slaac"), [], "keine Adresse ohne RA");
  });

  pruefe("SLAAC-Adresse macht die Konfiguration nicht „ungespeichert“", () => {
    const n = slaacNetz(true);
    const g = n.geraete.kasse;
    Modell.speichern(g);
    Sim.ping6(n, "kasse", "2001:db8:1::1");
    erwarte.falsch(Modell.ungespeichert(g), "dynamische SLAAC-Adresse zählt nicht als Konfigurationsänderung");
  });

  pruefe("Konsole: ipv6 route setzt, show ipv6 route zeigt S, no entfernt", () => {
    const n = Modell.neu(); Modell.geraet(n, "router", {id: "r1", name: "R1"});
    const s = CLI.sitzung(n, "r1");
    e(s, "enable", "configure terminal", "ipv6 unicast-routing");
    let r = e(s, "ipv6 route 2001:db8:2::/64 2001:db8:12::2 5");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.gleich(n.geraete.r1.running.routen6, [{netz: "2001:db8:2::", praefix: 64, nh: "2001:db8:12::2", aus: null, ad: 5}]);
    r = e(s, "end", "show ipv6 route");
    erwarte.enthaelt(r.ausgabe, "S   2001:db8:2::/64");
    erwarte.enthaelt(r.ausgabe, "via 2001:db8:12::2");
    e(s, "configure terminal", "no ipv6 route 2001:db8:2::/64");
    erwarte.gleich(n.geraete.r1.running.routen6, [], "no entfernt die Route");
  });

  pruefe("Konsole: ipv6 nd ra und ipv6 address autoconfig, running-config-Roundtrip", () => {
    const n = Modell.neu(); Modell.geraet(n, "router", {id: "r1", name: "R1"});
    const s = CLI.sitzung(n, "r1");
    e(s, "enable", "configure terminal", "ipv6 unicast-routing", "ipv6 nd ra",
      "interface Gi0/0", "ipv6 address 2001:db8:1::1/64", "ipv6 address autoconfig", "no shutdown",
      "exit", "ipv6 route 2001:db8:2::/64 Gi0/0 2001:db8:12::2", "end");
    erwarte.gleich(n.geraete.r1.running.ra.an, true);
    erwarte.gleich(n.geraete.r1.running.if["Gi0/0"].ip6auto, true, "autoconfig schaltet SLAAC ein");
    const text = CLI.runningConfig(n.geraete.r1);
    erwarte.enthaelt(text, "ipv6 nd ra");
    erwarte.enthaelt(text, "ipv6 address autoconfig");
    erwarte.enthaelt(text, "ipv6 route 2001:db8:2::/64 GigabitEthernet0/0 2001:db8:12::2");

    const frisch = Modell.neu(); Modell.geraet(frisch, "router", {id: "r1", name: "R1"});
    const a = CLI.anwenden(frisch, "r1", "configure terminal\n" + text);
    erwarte.gleich([a.ok, a.fehler.length], [true, 0], "jede Zeile einspielbar: " + JSON.stringify(a.fehler.map(x => String(x))).slice(0, 600));
    erwarte.gleich(frisch.geraete.r1.running.routen6, n.geraete.r1.running.routen6, "Routen6 nach Roundtrip gleich");
    erwarte.gleich(frisch.geraete.r1.running.ra, n.geraete.r1.running.ra, "RA nach Roundtrip gleich");
  });

  pruefe("pruefeZiel: icmp6 wertet den echten Ping6-Weg", () => {
    const n = zweiRouter();
    const gut = Sim.pruefeZiel(n, {typ: "erreichbar", von: "pc1", nach: "2001:db8:2::20", proto: "icmp6"});
    erwarte.wahr(gut.ok, gut.text);
    Modell.setzen(n, "r2", "routen6", []);
    const schlecht = Sim.pruefeZiel(n, {typ: "erreichbar", von: "pc1", nach: "2001:db8:2::20", proto: "icmp6"});
    erwarte.falsch(schlecht.ok);
    erwarte.gleich(schlecht.grund, "NO_IP6_ROUTE");
  });
});
