"use strict";
/* ---------- Lehrplan: FISI-Lernfelder LF1–12 (Fassung 4.0, Architektur § 32) ----------
   Zuordnung der 30 Laborfertigkeiten auf die KMK-Lernfelder. Didaktisch, nicht amtlich:
   Schulen können die Zuordnung über eine eigene Datei ersetzen (gleiche Form).
   Keine DOM-, Zeit- oder Zufallsabhängigkeit. */
DATEN.lehrplan = {
  fassung: 1,
  quelle: "KMK-Rahmenplan Fachinformatiker Systemintegration (2020), IHK-Prüfungskatalog",
  lernfelder: [
    {id: "LF1", titel: "Das Unternehmen und die eigene Rolle im Betrieb", jahr: 1, skills: []},
    {id: "LF2", titel: "Arbeitsplätze nach Kundenwunsch ausstatten", jahr: 1, skills: []},
    {id: "LF3", titel: "Clients in Netzwerke einbinden", jahr: 1,
     skills: ["lab.link", "lab.ip", "lab.netz", "lab.gateway", "lab.arp", "lab.ping", "lab.switch",
              "lab.subnetz", "lab.dhcp", "lab.dns", "lab.ports", "lab.ipv6", "lab.wlan"]},
    {id: "LF4", titel: "Schutzbedarfsanalyse im eigenen Arbeitsbereich durchführen", jahr: 2,
     skills: ["lab.acl", "lab.fw", "lab.dmz", "lab.portsec"]},
    {id: "LF5", titel: "Software zur Verwaltung von Daten anpassen", jahr: 2, skills: []},
    {id: "LF6", titel: "Serviceanfragen bearbeiten", jahr: 2, skills: ["lab.cli"]},
    {id: "LF7", titel: "Cyber-physische Systeme ergänzen", jahr: 2, skills: []},
    {id: "LF8", titel: "Daten systemübergreifend bereitstellen", jahr: 2, skills: ["lab.storage"]},
    {id: "LF9", titel: "Netzwerke und Dienste bereitstellen", jahr: 2,
     skills: ["lab.vlan", "lab.trunk", "lab.rostick", "lab.route", "lab.ttl", "lab.nat",
              "lab.portfwd", "lab.tcp", "lab.stp"]},
    {id: "LF10", titel: "Serverdienste bereitstellen und Administrationsaufgaben automatisieren", jahr: 3, skills: []},
    {id: "LF11", titel: "Betriebliche Sicherheit und Verfügbarkeit gewährleisten", jahr: 3,
     skills: ["lab.speichern", "lab.betrieb"]},
    {id: "LF12", titel: "Kundenspezifische Systemintegration durchführen", jahr: 3, skills: []},
  ],
};
