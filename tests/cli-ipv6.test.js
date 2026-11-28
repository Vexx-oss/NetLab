"use strict";
/* CLI-IPv6 (Architektur § 28.5): IOS-Konfiguration, show-Ausgaben, running-config-Roundtrip und die
   Host-Terminals (Windows/Linux). Geprüft wird die WIRKUNG: Modellfeld, Ausgabe und Ping-Ergebnis.
   IPv6-Routing, ACL6, DHCPv6 und SLAAC sind im Piloten nicht gebaut; „ipv6 address autoconfig“
   muss deshalb als nicht gebaut abgelehnt werden – nicht als Erfolg durchgehen. */
gruppe("CLI: IPv6", () => {
  const e = (s, ...zeilen) => { let r; for (const z of zeilen) r = CLI.eingabe(s, z); return r; };
  /* Kasse (PC) und Drucker (PC, Druckdienst) an einem Switch: ein Link, zwei globale Adressen. */
  const ip6Netz = () => {
    const n = DATEN.beispiele.salon();
    Modell.setzen(n, "kasse", "if.eth0.ip6", [{adresse: "2001:db8:1::10", praefix: 64}]);
    Modell.setzen(n, "drucker", "if.eth0.ip6", [{adresse: "2001:db8:1::20", praefix: 64}]);
    return n;
  };
  const if6 = g => g.running.if["Gi0/0"].ip6;

  pruefe("Konsole: ipv6 address setzt die Adresse, show ipv6 interface brief zeigt sie, no entfernt sie", () => {
    const n = DATEN.beispiele.salon(), s = CLI.sitzung(n, "r1");
    e(s, "enable", "configure terminal", "interface GigabitEthernet0/0");
    let r = e(s, "ipv6 address 2001:db8:1::10/64");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.gleich(if6(n.geraete.r1), [{adresse: "2001:db8:1::10", praefix: 64, art: "global", quelle: "statisch"}], "Modellfeld ifc.ip6");

    r = e(s, "exit", "end", "show ipv6 interface brief");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.passt(r.ausgabe, /GigabitEthernet0\/0|Gi0\/0/, "Schnittstelle steht in der Übersicht");
    erwarte.enthaelt(r.ausgabe, "2001:db8:1::10/64", "globale Adresse mit Präfix");
    erwarte.passt(r.ausgabe, /fe80:[0-9a-f:]+\/64 \(link-local\)/, "Link-Local-Adresse mit Präfix");

    /* Dieselbe Adresse noch einmal: IOS-ähnliche Meldung, nichts wird überschrieben. */
    e(s, "configure terminal", "interface Gi0/0");
    r = e(s, "ipv6 address 2001:db8:1::10/64");
    erwarte.wahr(r.fehler, "doppelte Adresse wird abgelehnt");
    erwarte.enthaelt(r.ausgabe, "is a duplicate address");
    erwarte.gleich(if6(n.geraete.r1).length, 1, "keine zweite Adresse eingetragen");

    /* „no ipv6 address <adresse>/<präfix>“ entfernt genau diese. */
    r = e(s, "no ipv6 address 2001:db8:1::10/64");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.gleich(if6(n.geraete.r1), [], "genau diese Adresse entfernt");

    /* „no ipv6 address“ ohne Adresse entfernt alle statischen. */
    e(s, "ipv6 address 2001:db8:1::10/64", "ipv6 address 2001:db8:2::10/64");
    erwarte.gleich(if6(n.geraete.r1).length, 2, "zwei Adressen gesetzt");
    r = e(s, "no ipv6 address");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.gleich(if6(n.geraete.r1), [], "alle statischen Adressen entfernt");
  });

  pruefe("Konsole: ungültige Adresse und ungültiges Präfix werden abgelehnt, autoconfig schaltet SLAAC ein", () => {
    const n = DATEN.beispiele.salon(), s = CLI.sitzung(n, "r1");
    e(s, "enable", "configure terminal", "interface Gi0/0");
    let r = e(s, "ipv6 address 2001:db8::zz/64");
    erwarte.wahr(r.fehler, "unsinnige Adresse abgelehnt");
    erwarte.enthaelt(r.ausgabe, "% Invalid input detected at '^' marker.");
    r = e(s, "ipv6 address 2001:db8:1::10/129");
    erwarte.wahr(r.fehler, "Präfix über 128 abgelehnt");
    erwarte.enthaelt(r.ausgabe, "% Invalid input detected at '^' marker.");
    r = e(s, "ipv6 address 2001:db8:1::10");
    erwarte.wahr(r.fehler, "Adresse ohne Präfix abgelehnt");
    r = e(s, "ipv6 address autoconfig");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.gleich(n.geraete.r1.running.if["Gi0/0"].ip6auto, true, "SLAAC eingeschaltet");
    e(s, "no ipv6 address autoconfig");
    erwarte.gleich(n.geraete.r1.running.if["Gi0/0"].ip6auto, false, "no schaltet SLAAC zurück");
    erwarte.gleich(if6(n.geraete.r1), [], "keine Adresse durch die Fehlversuche");
  });

  pruefe("Konsole: ipv6 unicast-routing setzt das Flag; no nimmt es zurück; running-config zeigt es", () => {
    const n = Modell.neu(); Modell.geraet(n, "router", {id: "r1", name: "R1"});
    const s = CLI.sitzung(n, "r1");
    e(s, "enable", "configure terminal");
    let r = e(s, "ipv6 unicast-routing");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.gleich(n.geraete.r1.running.ipv6.unicastRouting, true, "Flag gesetzt");
    r = e(s, "end", "show running-config");
    erwarte.enthaelt(r.ausgabe, "\nipv6 unicast-routing\n", "Zeile steht in der laufenden Konfiguration");
    e(s, "configure terminal", "no ipv6 unicast-routing");
    erwarte.gleich(n.geraete.r1.running.ipv6.unicastRouting, false, "no nimmt das Flag zurück");
  });

  pruefe("running-config: ipv6 address und ipv6 unicast-routing sind wiedereinspielbar", () => {
    const n = DATEN.beispiele.salon(), s = CLI.sitzung(n, "r1");
    e(s, "enable", "configure terminal", "ipv6 unicast-routing", "interface Gi0/0", "ipv6 address 2001:db8:1::1/64", "end");
    const text = CLI.runningConfig(n.geraete.r1);
    erwarte.enthaelt(text, " ipv6 address 2001:db8:1::1/64", "Adresse in der Anzeige");
    erwarte.enthaelt(text, "\nipv6 unicast-routing\n", "Router-Flag in der Anzeige");

    const frisch = Modell.neu(); Modell.geraet(frisch, "router", {id: "r1", name: "R1"});
    const a = CLI.anwenden(frisch, "r1", "configure terminal\n" + text);
    erwarte.gleich([a.ok, a.fehler.length], [true, 0], "jede Zeile einspielbar: " + JSON.stringify(a.fehler.map(x => x.toString())).slice(0, 600));
    erwarte.gleich(frisch.geraete.r1.running.if["Gi0/0"].ip6, n.geraete.r1.running.if["Gi0/0"].ip6, "IPv6-Datenform nach Roundtrip gleich");
    erwarte.gleich(frisch.geraete.r1.running.ipv6, n.geraete.r1.running.ipv6, "Router-Flag nach Roundtrip gleich");
    erwarte.gleich(CLI.runningConfig(frisch.geraete.r1), text, "Text zeichengleich");
  });

  pruefe("show ipv6 route: connected (C) und local (L) aus den konfigurierten Adressen, keine statischen", () => {
    const n = DATEN.beispiele.salon(), s = CLI.sitzung(n, "r1");
    e(s, "enable", "configure terminal", "interface Gi0/0", "ipv6 address 2001:db8:1::1/64", "end");
    const r = e(s, "show ipv6 route");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.enthaelt(r.ausgabe, "C   2001:db8:1::/64", "connected-Route");
    erwarte.enthaelt(r.ausgabe, "L   2001:db8:1::1/128", "local-Route");
    erwarte.enthaelt(r.ausgabe, "directly connected", "Ausgang der connected-Route");
    erwarte.falsch(/\bS\s+2001:/.test(r.ausgabe), "keine erfundenen statischen IPv6-Routen");
  });

  pruefe("show ipv6 neighbors: leer mit Kopfzeile, danach echter NDP-Eintrag aus der Laufzeit", () => {
    const n = ip6Netz();
    Modell.setzen(n, "r1", "if.Gi0/0.ip6", [{adresse: "2001:db8:1::1", praefix: 64}]);
    const s = CLI.sitzung(n, "r1");
    let r = e(s, "enable", "show ipv6 neighbors");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.enthaelt(r.ausgabe, "IPv6-Adresse", "Kopfzeile steht auch ohne Einträge");
    erwarte.falsch(/REACH/.test(r.ausgabe), "keine erfundenen Nachbarn");
    const p = Sim.ping6(n, "r1", "2001:db8:1::10");
    erwarte.wahr(p.ok, "Ping6 von R1 zur Kasse: " + p.text);
    r = e(s, "show ipv6 neighbors");
    erwarte.enthaelt(r.ausgabe, "2001:db8:1::10", "gelernte Adresse im NDP-Cache");
    erwarte.enthaelt(r.ausgabe, "REACH", "Zustand des Eintrags");
  });

  pruefe("Host (Windows): ping6 und ping -6 liefern eine Antwort von der Nachbaradresse", () => {
    const n = ip6Netz(), s = CLI.sitzung(n, "kasse");
    erwarte.gleich(Modell.osVon(n.geraete.kasse), "windows", "Kasse läuft mit Windows-Terminal");
    let r = e(s, "ping6 2001:db8:1::20");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.enthaelt(r.ausgabe, "Antwort von 2001:db8:1::20: Bytes=32", "Erfolg im Windows-Wortlaut");
    erwarte.enthaelt(r.ausgabe, "Empfangen = 4, Verloren = 0", "alle vier Echo-Antworten");
    r = e(s, "ping -6 2001:db8:1::20");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.enthaelt(r.ausgabe, "Antwort von 2001:db8:1::20");
  });

  pruefe("Host: unbekannte IPv6-Adresse nennt NDP_NO_REPLY und erfindet keine Antwort", () => {
    const n = ip6Netz(), s = CLI.sitzung(n, "kasse");
    const r = e(s, "ping6 2001:db8:1::99");
    erwarte.wahr(r.fehler, "kein Erfolg bei unbekannter Adresse");
    erwarte.enthaelt(r.ausgabe, "NDP_NO_REPLY", "Grund wird genannt");
    erwarte.enthaelt(r.ausgabe, "Empfangen = 0", "keine erfundene Antwort");
    erwarte.falsch(/Antwort von 2001:db8:1::99/.test(r.ausgabe), "keine Antwortzeile für ein unbekanntes Ziel");
  });

  pruefe("Host (Linux): ping6 und ip -6 addr zeigen die IPv6-Adressen aus Sim.ipv6.adressen", () => {
    const n = ip6Netz();
    Modell.setzen(n, "buero", "if.eth0.ip6", [{adresse: "2001:db8:1::11", praefix: 64}]);
    n.geraete.buero.os = "linux";
    const s = CLI.sitzung(n, "buero");
    let r = e(s, "ip -6 addr");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.enthaelt(r.ausgabe, "inet6 2001:db8:1::11/64 scope global", "globale Adresse");
    erwarte.passt(r.ausgabe, /inet6 fe80:[0-9a-f:]+\/64 scope link/, "Link-Local-Adresse");
    r = e(s, "ping6 2001:db8:1::20");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.enthaelt(r.ausgabe, "64 bytes from 2001:db8:1::20", "Linux-Antwortzeile");
    r = e(s, "ping -6 2001:db8:1::20");
    erwarte.falsch(r.fehler, r.ausgabe);
    erwarte.enthaelt(r.ausgabe, "64 bytes from 2001:db8:1::20");
  });

  pruefe("Host (Windows): ipconfig zeigt IPv6 additiv, die IPv4-Zeilen bleiben", () => {
    const n = ip6Netz(), s = CLI.sitzung(n, "kasse");
    const r = e(s, "ipconfig");
    erwarte.enthaelt(r.ausgabe, "IPv4-Adresse  . . . . . . . . . . : 192.168.1.10", "IPv4-Ausgabe unverändert");
    erwarte.enthaelt(r.ausgabe, "IPv6-Adresse. . . . . . . . . . . : 2001:db8:1::10/64", "globale IPv6-Adresse");
    erwarte.passt(r.ausgabe, /Verbindungslokale IPv6-Adresse\. \. : fe80:[0-9a-f:]+\/64/, "Link-Local-Adresse");
  });
});
