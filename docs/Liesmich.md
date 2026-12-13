---
tags: [FISI, Lernspiel, Netzwerk]
erstellt: 2026-09-30
aktualisiert: 2026-12-13
status: Version 4.1.1 (Browser-Einzeldatei; Doku als HTML unter /doku/; Desktop-Hülle und Android-APK nur selbst gebaut)
---

# 🖧 Netzwerk-Labor

Lernspiel im Stil von Packet Tracer plus Karriere- und Idle-Schicht: Als Ein-Mann-Systemhaus löst du Netzwerk-Tickets in einem echten Simulator (Diagramm, Konfig-Panels, IOS-ähnliche Konsole). Können ist die Währung: Wer etwas sicher beherrscht, darf es automatisieren. Wer nicht weiterkommt, bekommt eine Hilfeleiter bis zur vorgeführten Lösung.

## ▶ Starten

- **Im Browser, ohne Download:** [vexx-oss.github.io/NetLab](https://vexx-oss.github.io/NetLab/) – ein Klick, spielt sofort. Kein Entpacken, keine Installation; nur das Laden der Seite braucht eine Verbindung.
- **Häufige Fragen:** [FAQ.md](FAQ.md) — Start, Spielstände, Desktop-Programm, Lizenz, Troubleshooting. Die Einzeldatei enthält seit 2.1.0 einen **Lizenzblock** (PolyForm Noncommercial 1.0.0 + die drei OFL-Texte der Schriften) als eingebetteten Text.
- **Die Doku im Browser:** [vexx-oss.github.io/NetLab/doku/](https://vexx-oss.github.io/NetLab/doku/) – alle Verträge, Pläne, Befunde und Review-Berichte als lesbare Seiten. Seit 07.10.2026 ausgeliefert (`python tools/seite.py`); im Browser-ZIP liegt derselbe Stand als Ordner `doku/` bei, damit er auch ohne Netz lesbar ist.
- **Eine Datei für alles:** `docs/index.html` bzw. `Netzwerk-Labor.html` — das ganze Spiel in **einer** HTML-Datei, Schriften eingebettet, läuft per Doppelklick auf Windows, Linux und macOS. Gebaut von `python tools/einfach.py`.
- **Windows-Programm (optional):** die `.exe` aus dem [Release](https://github.com/Vexx-oss/NetLab/releases/latest) laden und per Doppelklick starten (SmartScreen: „Weitere Informationen → Trotzdem ausführen“). Bringt zusätzlich Leiste, Tray und globales Tastenkürzel. **Im Klon liegt keine `.exe`** (nicht versioniert).
- **Android:** Die APK wird **selbst gebaut** (`python android/bauen.py`, Android-SDK nötig) und dann aufs Telefon kopiert (einmal „Unbekannte Apps installieren“ erlauben). **Im Klon und in der 3.1.0-Veröffentlichung liegt keine APK** (dort liegen `.html`, `-Browser.zip` und `.exe`); ob eine künftige Veröffentlichung eine anhängt, ist **nicht geprüft**. Kein Play Store, kein Konto, **keine Berechtigung** — die App darf nicht einmal ins Netz. `versionName` folgt der Spielversion, `versionCode` ist die Bauzählung aus `android/bauen.py`; die aktuelle Zahl steht in `docs/STAND.md` (Android-Bauzählung). Nur mit größerem Code lässt sich eine neue APK über die alte installieren. Bauen und alle Grenzen: [[android/LIESMICH|Netzwerk-Labor für Android]]. **Nicht geprüft:** ein Lauf auf einem echten Telefon oder Emulator (kein Gerät vorhanden).
- **Linux:** Es gibt **kein fertiges Paket**. Die Desktop-Hülle baut man selbst in `shell/src-tauri` (`cargo tauri build --no-bundle`, für `.deb`/AppImage `--bundles deb,appimage`); unter Linux braucht Tauri die WebKit-Pakete aus dem Kopf von `tools/linux-bauen.sh`. Entwickelt wird auf Arch Linux; ob Tray und globales Tastenkürzel unter Wayland funktionieren, ist **nicht geprüft**.
- **Auslieferungspaket bauen:** `python tools/paket.py` → `dist/Netzwerk-Labor-<Fassung>-Browser.zip` (mit Einzeldatei und Doku-Ordner; liegt eine `.exe` in `Programm/`, entsteht stattdessen die `-Windows.zip`).
- Anleitung für die Klasse: `Vorlagen/LIESMICH.txt` (Quelle) → liegt im Paket als `LIESMICH.txt`.

## Was drin ist (Fassung 4.1.1)

**Simulation auf Frame-Ebene.** ARP, Switching mit MAC-Lernen, VLAN und 802.1Q, Router-on-a-Stick, statische Routen, ICMP (Timeout gegen unreachable, TTL), ACL, NAT/PAT, DHCP mit Relay, Reservierung und Lease-Laufzeit, DNS, TCP-Handshake, HTTP, Firewall mit Zonen und Port-Weiterleitung, Internet als Kulisse, Broadcast-Sturm. Jede Antwort ist aus Paketen hergeleitet; die Simulation spielt Schritt für Schritt ab (PDU-Ansicht).

**CCNA-Kern.** IPv6 auf einem Link (NDP, Link-Local per EUI-64, Ping6) und über Router hinweg (statische Routen, Router Advertisements, SLAAC); OSPFv2 (Nachbarschaften, LSDB, SPF, `config-router`); STP/RSTP mit Root-Wahl und BPDU Guard, EtherChannel/LACP; WLAN-Lite mit Access Point, SSID→VLAN, WPA2/WPA3-PSK und Gastnetz. **Nicht** gebaut: DHCPv6, ACL6, OSPFv3, 802.1X/RADIUS, Funkphysik (siehe `docs/CHANGELOG.md`, Abschnitte 4.0.0 und 4.1.0).

**Konsole.** IOS-ähnlich (Modi, Kurzformen, `?`, Tab, `do`, running/startup, `write erase`/`vlan.dat`) und Windows-Terminal (`ipconfig`, `ping`, `tracert`, `arp -a`, `nslookup`, `Test-NetConnection`). Befehle, die nicht belegt sind, werden als solche gekennzeichnet.

**Aufträge und Lernsystem.** Handgeschriebene Tickets in sechs Karrierestufen bei sieben Kunden inklusive Projekten; dazu unbegrenzt generierte Tickets aus Netzvorlagen und Fehlerinjektoren, jede Variante automatisch geprüft. Mini-Tickets für die Leiste, Hilfeleiter bis zur vorgeführten Lösung, Abnahme mit Regressions- und Neustart-Test, Sterne/Euro/Ruf, Wartungsverträge, Playbooks, Offline-Bericht und Lernmotor (Wiederholung nach Plan). Dazu **Prüfungsformate seit 4.0**: AP1 (2×90 min), AP2, WiSo (60 Fragen, 60 min), Projektmappe in acht Phasen — mit Punkten, IHK-Notenschlüssel, Timer, Markieren, Review und „Schwachstelle üben“. **Die genauen Mengen misst `docs/STAND.md`** (erzeugt von `python tools/stand.py`); diese Seite wiederholt sie nicht.

**Subnetting-Abteilung (seit 2.9.0).** Eigene Ansicht: Lehrpfad in Stufen, Werkzeuge (32-Bit-Labor, Masken-Schieber, Blocklineal, Rechenweg-Assistent, Adressplaner, VLAN-Werkzeug), Lernspiele (Präfix-Blitz, Netz-Sortierer, VLAN-Patcher) und Formelsammlung.

**Lehrplan und OSI-Diagnose (seit 4.0/4.1).** Die 30 Fertigkeiten sind den Lernfeldern LF1–12 zugeordnet (didaktisch, nicht amtlich; Schulen können die Zuordnung überschreiben). Die Einsatzakte zeigt alle sieben OSI-Schichten mit Alltagsfrage, typischem Werkzeug und der Zahl der stützenden Beweise; Terminal-Messungen werden eingeordnet, die unterste unbelegte Schicht ist als „als Nächstes“ markiert.

**Oberfläche.** Kopfleiste mit Heute, Postfach, Labor und Training; die Gruppen „Lernen“ (Subnetting, Wiki, Lernstand) und „Mehr“ (Kunden, Lehrplan, Projektmappe, Prüfung, Shop, Lehrkraft, Auftrag). Im Labor: Inspektor, eigenes Terminalfenster, Werkzeuge, Auftragsbogen, die **Einsatzakte** und das Simulations-Panel **Flugschreiber**; die **Kundenakte** sammelt Atlas, Vertrauen und Kapitel; die **Erste Stunde** beginnt mit einem Anruf auf der Heute-Karte. Auf dem Desktop zusätzlich: Leiste am Bildschirmrand, Tray, globales Tastenkürzel, Einzelinstanz und Autostart.

**Klassenraum (Stufe A+B).** Die Lehrkraft sagt einen Code an, jedes Gerät baut denselben Auftrag selbst; Ergebnis-Codes und Ampel, H-Code und anonyme Fortschrittszeile — **ohne Bewertung**. Der Code existiert in zwei Formen: `NL-XXXX-XX` (v1, 58 eingefrorene Aufträge) und `NL2-XXXX-XXXX` (v2, alle Handtickets). Server und QR waren für 3.1 geplant und sind **nicht gebaut** ([[Architektur]] § 12.6/§ 12.7, Codec v2 § 35).

**Desktop.** Ein Fenster, zwei Ansichten (Vollansicht ⇄ Leiste), Spielstand atomar mit rollierenden Sicherungen, Export/Import.

## Was seit 1.0 dazukam (kurz)

- **2.0:** Klassenraum Stufen A+B, Hilfeleiter-Ausbau, mehr Inhalte.
- **2.1:** Wahrheit, Korrektheit und Inhalte (S1–S8).
- **2.2–2.4:** neues Frontend (Matrix-Elegant, POLARIS, ReMASTER mit Lagebild, Piktogrammen und geraden Kabeln).
- **2.5:** Bento-Oberfläche (Postfach, Kunden, Dashboard, Training, Leiste).
- **2.6:** Einsatzakte, Ausbildungs-Cockpit, Flugschreiber, eigenes Fenster.
- **2.7:** Auftragsbogen, entzerrter Inspektor, Leiste als Begleiter.
- **2.8:** Kurzübung mit Auftragskontext, Flugschreiber mit Aufmerksamkeitsführung.
- **2.9:** Abteilung Subnetting.
- **3.0/3.1:** Release-Runden, Einführung und Analyse-Begleiter, sichtbare Labor-Aktionen, QC-Gates.
- **4.0:** IPv6 auf einem Link, OSPFv2, STP/RSTP, EtherChannel, Prüfungsmodus AP1/AP2/WiSo/Projektmappe, Lehrplan LF1–12, Barrierearbeit.
- **4.1:** WLAN-Lite, IPv6-Routing und SLAAC, Klassenraum-Codec v2, geführte OSI-Diagnose.

Details, Messwerte und verworfene Versuche: `docs/CHANGELOG.md` · Pläne: [[Fleet – 4.0]] · [[Plan – Ausbau 1.2]].

## Aufbau

- [[Konzept – Netzwerk-Labor]] (Spezifikation) · [[Architektur]] (Vertrag zwischen den Bausteinen) · [[Opus-Auftrag – Netzwerk-Labor]] (ursprünglicher Bauauftrag) · [[Befund – Programm startet wieder]] (05.10.2026: WebView2-Ausfall und Reparatur)
- **Laufende Runde:** [[ToDo – 4.2 UX]] (offene Punkte aus „Arbeitsplatz und Einstieg“) · [[Release – 4.1]] (Notes und Grenzen der 4.1) · [[Design – Spielspaß 2.0]] (Befunde, Hebel, Scorecard) · [[Klassenraum – Umsetzungsreife Spezifikation]] (Vertrag; Stufen A+B gebaut, C/D offen)
- `src/` Code (kern, modell, sim, cli, daten, spiel, plattform, ui, stil) · `shell/src-tauri/` Rust-Hülle · `tests/` (`sh tools/test.sh`; Zahl: `docs/STAND.md`) · `tools/` (bauen, testen, messen, ausliefern) · `Programm/` fertige Programme · `docs/` die Website-Fassung (erzeugt) samt `docs/doku/` (die Doku als durchsuchbare Seite, `python tools/seite.py`) · `fremd/` fremder Bestand (Lernmotor aus der Spielhalle)
- Versionen: Git im Projektordner, Tags von `endversion-1.0` über `v1.1`, `v1.2.0`–`v1.2.4`, `v2.0.0`–`v3.1.0` und `v4.0.0`–`v4.1.1`. Der Endstand liegt zusätzlich unter `Programm/Endversion-1.0/`.

## Ehrliche Grenzen

- Arbeitsspeicher im Leerlauf rund 0,5 GB (WebView2, gemessen 07.10.2026 im Windows-Programm), CPU praktisch null.
- Für Linux gibt es kein fertiges Paket (selbst bauen, siehe oben); Tray und globales Tastenkürzel sind unter Wayland **nicht geprüft**.
- Konsole „IOS-ähnlich“, kein Cisco-Nachbau. IPv6 ist auf einem Link und mit statischen Routen plus SLAAC gebaut, **nicht** mit DHCPv6 oder ACL6; WLAN ist **Lite** (keine Funkphysik, kein 802.1X); OSPF ist Single-Area genau, Multi-Area vereinfacht (`docs/STAND.md`, bekannte Ausnahmen). Die frühere Lücke „Storage-Kunde (Stufe 6) nicht erreichbar“ ist seit dem Ausbau 1.2 geschlossen.
- **Nicht geprüft:** Lauf der Live-Seite und der Release-Anhänge auf einem fremden Rechner, Android auf einem Gerät, Screenreader und eine echte Unterrichtsstunde. Was auf Android offen ist, steht in [[android/LIESMICH|Netzwerk-Labor für Android]]; die Klassenraum-Grenzen (Server/QR nicht gebaut) in [[Architektur]] § 12.6/§ 12.7.

Verwandt: [[10-Projekte/Lernprojekte/FISI-Spielhalle/Liesmich|FISI-Spielhalle]] (liefert den Lernmotor) · [[20-Bereiche/Karriere – Storage & Cloud/Liesmich|Karriere – Storage & Cloud]] (späteres Ziel Stufe 6)

⬆️ [[10-Projekte/Lernprojekte/Liesmich|Lernprojekte]] · 🏠 [[Start]]
