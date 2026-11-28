# Lernplan – FISI LF1–12 und AP1/AP2 (Entwurf für 4.0)

> **Status:** Entwurf, noch nicht im Produkt. Grundlage: KMK-Rahmenplan Fachinformatiker
> Systemintegration (2020) und IHK-Prüfungskatalog. Die Zuordnung ist didaktisch, nicht amtlich;
> Schulen können sie über `DATEN.lehrplan` überschreiben.

## 1 · Zuordnung der 30 Fertigkeiten

| Fertigkeit      | LF   | AP  | Begründung                         |
| --------------- | ---- | --- | ---------------------------------- |
| `lab.link`      | 3    | AP1 | Physische Ebene, Kabel, Link       |
| `lab.ip`        | 3    | AP1 | Adressierung eines Clients         |
| `lab.netz`      | 3    | AP1 | Maske/Netz zuordnen                |
| `lab.gateway`   | 3    | AP1 | Client ins Netz einbinden          |
| `lab.arp`       | 3    | AP1 | Nachbarschaft auf Schicht 2        |
| `lab.ping`      | 3/6  | AP1 | Diagnose und Serviceanfrage        |
| `lab.switch`    | 3/9  | AP1 | Switching im LAN                   |
| `lab.subnetz`   | 3/9  | AP1 | Adressplanung                      |
| `lab.dhcp`      | 3/9  | AP1 | automatische Adressvergabe         |
| `lab.dns`       | 3/9  | AP1 | Namensauflösung                    |
| `lab.ports`     | 3/9  | AP1 | Dienste und Ports                  |
| `lab.tcp`       | 9    | AP2 | Transport, Handshake               |
| `lab.cli`       | 3/6  | AP2 | Geräteadministration               |
| `lab.speichern` | 6/11 | AP2 | Konfiguration sichern              |
| `lab.vlan`      | 9    | AP1 | Netztrennung                       |
| `lab.trunk`     | 9    | AP2 | 802.1Q                             |
| `lab.rostick`   | 9    | AP2 | Inter-VLAN-Routing                 |
| `lab.acl`       | 4/9  | AP2 | Schutz durch Filter                |
| `lab.route`     | 9    | AP2 | statisches/dynamisches Routing     |
| `lab.ttl`       | 9    | AP2 | Weg und Lebenszeit                 |
| `lab.nat`       | 9    | AP2 | Adressübersetzung                  |
| `lab.portfwd`   | 4/9  | AP2 | Dienste erreichbar machen          |
| `lab.fw`        | 4/9  | AP2 | Zonen und Regeln                   |
| `lab.dmz`       | 4/9  | AP2 | geschützter Bereich                |
| `lab.portsec`   | 4/9  | AP2 | Port-Sicherheit                    |
| `lab.stp`       | 9    | AP2 | redundante Netze                   |
| `lab.storage`   | 8/10 | AP2 | NAS/SAN, Daten bereitstellen       |
| `lab.ipv6`      | 3/9  | AP1 | Adressierung und NDP               |
| `lab.betrieb`   | 6/11 | AP2 | Überwachung, Backup, Verfügbarkeit |
| `lab.wlan`      | 3/9  | AP1 | Funkzugang und Sicherheit          |

## 2 · Lernpfad über drei Jahre

| Jahr | Lernfelder | Fertigkeiten                                                                      | Meilenstein                 |
| ---- | ---------- | --------------------------------------------------------------------------------- | --------------------------- |
| 1    | 1–5        | link, ip, netz, gateway, arp, ping, switch, subnetz, dhcp, dns, ports, cli        | AP1-Teilaufgabe (90 min)    |
| 2    | 6–9        | vlan, trunk, rostick, acl, route, ttl, nat, portfwd, fw, dmz, portsec, ipv6, wlan | AP1 komplett + Laborprüfung |
| 3    | 10–12      | tcp, speichern, stp, storage, betrieb, OSPF/STP NEU, Prüfungsmodus                | AP2 + Projektmappe          |

## 3 · AP1/AP2-Gewichte (verbindlich für den Prüfungsmodus)

- AP1: 90 min, 20 % der Endnote.
- AP2 Teil 1 „Konzeption und Administration von IT-Systemen": 90 min, 10 %.
- AP2 Teil 2 „Analyse und Entwicklung von Netzwerken": 90 min, 10 %.
- WiSo: 60 min, 10 %.
- Projekt: 50 % (Doku 25 %, Präsentation + Fachgespräch 25 %).

## 4 · Was das Produkt daraus macht

- `DATEN.lehrplan = { lf: [{id, titel, skills:[...], jahr}], ap: {...} }`.
- UI-Filter „Lernfeld" im Lernstand; jedes Ticket zeigt sein LF.
- Prüfungsmodus wählt Aufgaben nach LF/AP-Gewicht.
- Lehrkraft kann eine eigene Zuordnung importieren (JSON), ohne Server.

## 5 · Grenzen

Die Zuordnung ersetzt keinen schulischen Rahmenplan. LF7 (cyber-physische Systeme), LF5
(Datenbanken) und LF1 (Unternehmensrolle) bleiben in 4.0 dünn; das steht im Produkt.
