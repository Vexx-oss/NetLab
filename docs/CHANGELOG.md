# Änderungsverlauf

Der Verlauf ist aus der echten Commit-Historie abgeleitet, nicht aus Erinnerung. Die
ausführlichen Begründungen, Messwerte und verworfenen Versuche stehen in
[`Design – Spielspaß 2.0.md`](<entwicklung/Design – Spielspaß 2.0.md>) und
[`Plan – Ausbau 1.2.md`](<entwicklung/Plan – Ausbau 1.2.md>).

Zweig: `ausbau-1.2` (Standardzweig). Tags: `endversion-1.0`, `v1.1`, `v1.2.0`–`v1.2.4`, `v2.0.0`–`v2.9.0`, `v3.0.0`, `v3.1.0`, `v4.0.0`, `v4.1.0`, `v4.1.1` — die vollständige Liste und Anzahl nennt `git tag --list`; die Zahl steht bewusst in keiner Prosa (eine Zahlenquelle).

---

## 4.1.1 — Modernisierung: Veröffentlichung, CI, Hüllen, Doku (2026-12-13)

**Was diese Fassung ist.** Kein neues Spielfeature. 4.1.1 bringt den Stand 4.0/4.1 erstmals
online, modernisiert Werkzeugkette und Hüllen und räumt die Doku-Drift auf. Die Zahlen (Tests,
Module, Einzeldatei, Inhalte) stehen ausschließlich in [`STAND.md`](STAND.md).

**Veröffentlichung.** `ausbau-1.2` und die Tags `v4.0.0`/`v4.1.0` wurden am 13.12.2026 gepusht;
bis dahin zeigte GitHub Pages und das „latest"-Release 3.1.0. Der erste Release-Lauf brach ab:
`android/LIESMICH.md` und der Manifest-Kommentar nannten noch `versionCode 30101` statt `40101`
— der Fassungs-Konsistenztest ist dabei rot. 4.1.1 behebt genau das; der Release-Lauf wird mit
diesem Tag wiederholt. Die Doku auf GitHub Pages wird bei jedem Push auf `ausbau-1.2` neu
ausgeliefert.

**CI (GitHub Actions).** Aktionen auf die aktuellen Hauptversionen gehoben (checkout v7,
setup-node/-python v7, upload-artifact v7, cache v6, upload-/deploy-pages v5), Dependabot für
Actions, Cargo und pip. `pruefen.yml` hat jetzt `permissions: contents: read` und
`timeout-minutes`; die Testsuite läuft **einmal**, die Stand-Prüfung liest das Protokoll über
`tools/stand.py --testlog` statt `node tests/run.js` ein zweites Mal zu starten. Ein gemeinsames
Frische-Gate vergleicht `docs/doku`, `docs/index.html` **und** die Wurzel-Einzeldatei mit dem
Commit. In `release.yml` sind Workflow-Eingaben aus `run:`-Blöcken in `env:` überführt (kein
Einschleusen von Shell-Text) und alle Jobs haben Timeouts. Der Browser-Ablauf hat einen
nächtlichen Lauf und überspringt Forks. Flaky-Wanduhr-Schwellen in drei Testdateien sind zu
Hänger-Wächtern bzw. relativen Schwellen geworden — der Nachtlauf war mit gleichem Commit
abwechselnd rot und grün.

**Desktop-Hülle (Tauri).** Tauri 2.12.0 → 2.13.1 samt Plugins; dafür war der Sprung
gtk/glib 0.18 → 0.19 nötig (wry 0.58 verlangt gtk 0.19). `cargo check --all-targets` und ein
Laufzeittest mit `LABOR_SELBSTTEST=1` sind grün. `security.csp` ist nicht mehr `null`: Skripte
laufen nur noch mit Hash, Stile bleiben inline-fähig (`dangerousDisableAssetCspModification`
für `style-src`). Bundle-Ziele um `nsis` ergänzt, neues `shell/entwickeln.sh` als
Linux-Pendant zur PowerShell-Runde.

**Android-Hülle.** `targetSdk`/`compileSdk` fest auf 36 (vorher „höchste installierte
Plattform", also nicht reproduzierbar), Java-Release 17, Edge-to-Edge über Plattform-APIs
statt der seit API 30 veralteten Inset-Aufrufe, Predictive Back (`enableOnBackInvokedCallback`
plus `OnBackInvokedDispatcher` ab API 33, `onKeyDown`-Rückfall darunter), Sicherungsregeln für
Spielstand statt pauschalem `allowBackup`. **Nicht gebaut und nicht auf einem Gerät geprüft:**
auf diesem Rechner fehlt das Android-SDK (`ANDROID_SDK_ROOT`) und `javac`; die APK entsteht
weiterhin nur im Release-Ablauf bzw. lokal nach `python android/bauen.py`.

**Doku und Repo.** AGENTS.md und die Bau-/Plattform-Dokumente beschreiben jetzt Arch Linux
statt des Windows-Arbeitsplatzes; FAQ, Liesmich, INHALT und README sagen, was 4.0/4.1 wirklich
enthalten (IPv6-Routing, OSPFv2, WLAN-Lite, Codec v2) statt „nicht simuliert". Architektur
§ 12.8 widerspricht nicht mehr § 35 (Codec: 58 v1-IDs, v2 adressiert alle 85). Neue
Standarddateien: `NOTICE` (PolyForm erkennt GitHub damit statt `NOASSERTION`), `CODEOWNERS`,
`.mailmap`, Issue-Config, `.nvmrc`, `.python-version`, `pyproject.toml`. Eine Quelle für
Zeilenenden: `.gitattributes` und `.editorconfig` sagen beide LF.

**Bilder.** Die README-Bilder sind neu aus dem 4.1.1-Bau aufgenommen (Chromium headless,
1440 px, helles Theme) und in `docs/bilder/HERKUNFT.md` mit Prüfsumme belegt.

**Ehrliche Grenzen.** Windows-`.exe`, Android-APK und die Installer (`deb`, `appimage`, `nsis`)
wurden in dieser Fassung **nicht** auf diesem Rechner gebaut; die Hüllen sind geprüft, soweit
es ohne Gerät und ohne Tauri-CLI geht (cargo check, Laufzeittest, `python -m py_compile`).
Die History des Repositoriums enthält weiterhin jede alte Fassung der Einzeldatei; ein
Aufräumen wäre ein eigener, angekündigter Vorgang mit Force-Push.

---

## 4.1.0 — CCNA-Kern schließen: WLAN-Lite, IPv6-Routing/SLAAC, Codec v2 (2026-11-28)

**Was diese Fassung wird.** 4.1 schließt die drei Lücken, die 4.0 ausdrücklich offen ließ:
Funkstrecke, IPv6 über Router hinweg und ein Klassenraum-Code für **alle** Handtickets. Die
Zahlen (Tests, Module, Einzeldatei, Inhalte) stehen ausschließlich in [`STAND.md`](STAND.md).

**WLAN-Lite (Vertrag § 33).** Neuer Gerätetyp `ap` mit genau einer Kabel- und einer Funkseite,
`notebook` mit SSID und PSK. Der AP ist eine Brücke: Frames vom Notebook werden mit dem VLAN der
SSID getaggt und über den Trunk geschickt, Frames aus dem Tag gehen ungetaggt zurück. WPA2-PSK
wird bei der Assoziation geprüft (`WLAN_AUTH`), eine unbekannte SSID meldet `WLAN_SSID`, ein
VLAN, das der Uplink nicht trägt, `WLAN_VLAN`. Kein 802.1X/RADIUS, kein CAPWAP, keine
Funkphysik, kein Roaming – das steht so im Wiki. Drei Injektoren (PSK, SSID, Gäste-ACL), ein
Training und zwei Handtickets belegen die Wirkung.

**IPv6-Routing und SLAAC (Vertrag § 34).** `router.running.routen6` trägt statische Routen,
`ipv6 route <netz>/<präfix> <next-hop|schnittstelle> [ad]` schreibt sie, `show ipv6 route` zeigt
`C`, `L` und `S`. Router mit `ipv6 unicast-routing` leiten weiter (längstes Präfix, AD, NDP zum
Next Hop, Hop Limit −1); ein fehlender Weg meldet `NO_IP6_ROUTE`. `ipv6 nd ra` bewirbt das /64,
`ipv6 address autoconfig` schaltet SLAAC am Host; die Adresse entsteht per EUI-64, das Gateway
kommt aus dem RA, ein fehlendes RA meldet `RA_MISSING`. Zwei Handtickets (fehlende Route,
SLAAC ohne RA) und ein eigener Test prüfen Ping über zwei Router, RA/SLAAC und den
running-config-Roundtrip. **Nicht** gebaut: DHCPv6, ACL6, OSPFv3, Prefix-Delegation,
Privacy Extensions.

**Classroom-Codec v2 (Vertrag § 35).** `NL2-XXXX-XXXX` adressiert mit 12 Bit alle Handtickets
(6 Nutzlastzeichen, 30-Bit-Rahmen, 2 Prüfzeichen); v1 (`NL-XXXX-XX`, 58 eingefrorene Aufträge)
bleibt byte-gleich gültig. Der Decoder erkennt das Format an Präfix und Länge; gemischte
Sitzungen mit v1 und v2 sind getestet.

**Geführte OSI-Diagnose (4.1).** Die „Schichtentreppe“ mit nackten Zahlen ist ersetzt: Die
Einsatzakte zeigt alle sieben OSI-Schichten mit Name, Alltagsfrage und typischem Werkzeug, dazu die
Zahl der stützenden Beweise. Terminal-Messungen werden automatisch eingeordnet (`ipconfig` → 3,
`show vlan` → 2, `nslookup` → 7, `Test-NetConnection -Port` → 4); die unterste unbelegte Schicht ist
als „als Nächstes“ markiert, darunter steht der konkrete nächste Blick samt Werkzeug. Ein
aufklappbarer Profi-Workflow und der Leitfaden-Impuls erklären dieselbe Methode: von unten nach oben,
jede Messung ein Beweis, dann Hypothese und Gegenprobe.

**Oberfläche und Qualität (Runde 4.1).** Ebenen-Wechsler in der Statuszeile (auch 720/960),
Dock unter 1100 px standardmäßig geschlossen mit sichtbarem „Inspektor“-Knopf, Werkzeugleiste
bei 720 px wieder erreichbar, Flugschreiber-Text ohne Klemme, Prüfungs-Dashboard mit vier
Statuskarten, Lehrplan-Lücke als eine Zeile, Projekt ohne Doppelnummerierung. Die QS lief als
eigenes Team mit Screenshots bei 1440/1366/960/720; offene Befunde sind als P2 dokumentiert.

**UX-Umbau im Release-Commit (4.1.0).** Mit dem Release-Commit sind mehrere Umbauten
mitgekommen, die im Abschnitt „Erledigt in dieser Runde“ von
[`ToDo – 4.2 UX.md`](<entwicklung/ToDo – 4.2 UX.md>) festgehalten sind und deren Begründung
dort steht:

- **Topbar statt Seitenleiste.** Die primären Punkte stehen direkt in der Kopfzeile, „Lernen“
  und „Mehr“ sind Gruppen; bei ≤ 1100 px öffnet ein Menü-Knopf alle Ansichten.
- **Terminal als eigenes Fenster.** Das Terminal ist aus dem Dock herausgelöst (Gerätefenster,
  geöffnet aus dem Inspektor) und bringt Vorlagen für Windows/Linux/IOS mit „Einfügen“.
- **Inspektor mit Konfiguration zuerst.** PC und Notebook starten im Reiter „Adresse“ — IP,
  Maske, Gateway, DNS, DHCP und IPv6 stehen direkt sichtbar; der Analyse-Leitfaden ist eine
  eingeklappte Hilfe darunter. Portzeilen sind zugeklappt und öffnen per Klick.
- **Heute aufgeräumt.** „Letzte Sitzung“ und „Klassenraum“ sind von der Startseite entfernt;
  zweispaltiges Raster, Lagebild über die volle Breite, mehr Höhe statt Leerraum. Der
  Lehrkraftbereich ist ein eigener Menüpunkt und erscheint nur im Lehrkraftmodus.
- **Kurzauftrag im Labor.** Zugeklappt eine Zeile (Symptom), aufgeklappt Ziel und erster
  OSI-Schritt, ausblendbar — kein Blindstart, aber auch keine Dauerwerbung.

Aus derselben Runde stammen zwei weitere Änderungen: die **Simulation** liegt als großes
In-App-Overlay (Flugschreiber) statt in der 300-px-Spalte, und die **Fernwartung** hat kein
verdecktes Netz mehr — ein Streifen unter dem Auftrag nennt Gerät, Freigabe und Symptom und
öffnet Terminal oder Inspektor. Die Leitplanken der Runde sind NN/g „Progressive Disclosure“
und „Accordions“.

---

## 4.0.0 — Prüfungsreif: IPv6, OSPF, STP, AP1/AP2, Lehrplan (2026-11-28)

**Was diese Fassung wird.** NetLab wird vom IPv4-Störungssimulator zum prüfungsreifen Lernlabor:
CCNA-Kern (IPv6, OSPF, STP/EtherChannel), FISI-Prüfungsformate (AP1/AP2, WiSo, Projektmappe) und
ein Qualitätssprung bei Migration, Tests und Gates. Der laufende Plan steht in
[`Fleet – 4.0.md`](<entwicklung/Fleet – 4.0.md>); Zahlen nur in [`STAND.md`](STAND.md).

**W0 — Fundament (28.11.2026).** Die Modulliste liegt jetzt an **einer** Stelle
(`src/module.json`); `bauen.py`, `tests/run.js`, `tools/sim-stand.js`, `tools/texte-messen.js` und
`tools/stand.py` lesen sie. `tools/modul-pruefen.py` prüft Manifest gegen Dateisystem,
`tools/statik.py` prüft Offline-Versprechen, Determinismus, DOM-freie Schichten und Dateibudgets,
`tools/gate.sh` bündelt die Merge-Queue. Der Spielstand hat **eine** Schemaversion
(`SPEICHER_SCHEMA_MAX`) und schrittweise Migrationen v1 → v2 → v3 mit Fixtures. Der alte
Komplett-Snapshot `netlab_v4_fixed.zip` (11,8 MB) ist aus dem Index genommen und lokal behalten.
Die Arbeitsregeln A4–A6 (Fleet, Prüfkopie, Prozessschutz) stehen in [`AGENTS.md`](../AGENTS.md).

**IPv6-Pilot (Vertrag § 28).** `IP6` rechnet 128 Bit mit BigInt und gibt nach RFC 5952 aus;
`Sim.ping6` führt NDP (NS/NA), Link-Local per EUI-64 und ICMPv6 Echo auf **einem Link** aus.
Die neuen Gründe `IPV6_DISABLED`, `NO_IP6`, `NDP_NO_REPLY`, `RA_MISSING`, `NO_IP6_ROUTE` stehen in
`Sim.GRUENDE`. IPv6-Routing, ACL6, DHCPv6, SLAAC/RA und Privacy Extensions sind **nicht** gebaut;
das sagen Vertrag und Tests ausdrücklich.

**OSPFv2 (Vertrag § 29).** Router sprechen OSPF über Multicast (224.0.0.5/6), bilden
Nachbarschaften bis FULL, tauschen LSA/DBD/LSR/LSU, rechnen SPF und installieren `O`/`O IA`/`O*E2`
mit Administrative Distanz 110. Die Konsole hat `config-router` (`router ospf`, `network … area`,
`passive-interface`, `default-information originate`, `ip ospf cost/priority/hello/dead`) und
`show ip ospf neighbor/database/interface`, `show ip protocols`. Zwei Handtickets, ein Training
und ein Wiki-Abschnitt belegen die Wirkung.

**Prüfungsmodus 4.0 (Vertrag § 31).** AP1 (2×90 min), AP2 (2 Teile à 90 min), WiSo (60 Fragen,
60 min) und eine Projektmappe mit acht Phasen (Lastenheft bis Fachgespräch, 100 Punkte) sind
spielbar. Punkte, IHK-Notenschlüssel, Timer, Markieren, Review und „Schwachstelle üben“ sind
nachvollziehbar; Musterantworten erscheinen erst nach der Abgabe.

**Lehrplan (Vertrag § 32).** Die 30 Fertigkeiten sind LF1–12 zugeordnet; eine Ansicht zeigt
Kompetenzstand, Lücken und den nächsten Schwerpunkt. Die Zuordnung ist didaktisch, nicht amtlich.

**A11y und Didaktik.** Ergebnis-/Hub-/Übergabe-Dialoge teilen einen Rahmen mit Fokusfalle, Esc,
Fokus-Rückgabe und `inert`; die Leiste ist tastaturfähig; die Hilfeleiste hat 44-px-Ziele und
14-px-Text; „Groß“ vergrößert die Schrift. Ein Fehlversuch stuft nur die gescheiterte Fertigkeit
und höchstens um einen Kasten zurück; die Sprossen 4–6 öffnen erst nach einem eigenen Versuch
(zentral in `Spiel.hilfe`, nicht nur in der Oberfläche). Der Ergebnisbildschirm hat drei Blöcke,
„Meine Ergebnisse“ hält den Code fest.

**STP/RSTP und EtherChannel (Vertrag § 30).** Switches tauschen BPDUs, wählen eine Root Bridge,
bilden Root-/Designated-/Blocked-Ports und halten eine Schleife an, statt sie im Sturm enden zu
lassen. `spanning-tree mode pvst|rapid-pvst`, Priorität, PortFast, BPDU Guard und Root Guard sind
in der Konsole; `channel-group … mode active|passive|on` bündelt Links (LACP vereinfacht), ein
Ausfall eines Mitglieds lässt das Bündel stehen. STP ist im Labor **standardmäßig aus**, damit der
Sturm als Lernfall sichtbar bleibt; einschalten ist Teil des Tickets.

**Ehrliche Grenzen.** Einzeldatei und Doku-Seiten sind gebaut und geprüft; die veröffentlichte
Seite auf GitHub Pages ist in dieser Sitzung **nicht** aktualisiert (kein Push). Der Windows-Build
und die `.exe` wurden nicht geprüft; die Android-APK ebenfalls nicht. WLAN wird weiterhin nur
inhaltlich geübt, IPv6 nur auf einem Link; der Klassenraum-Codec adressiert 58 von 81 Handtickets. OSPF ist auf Single-Area genau, Multi-Area
vereinfacht (keine Summary-LSAs); DR/BDR und periodische Hellos sind vereinfacht.

---

## 3.1.0 — Onboarding, Analyse-Begleiter, sichtbare Labor-Aktionen, Resizer und QC-Gates (2026-11-01)

**Was diese Fassung ist.** 3.1.0 macht den Einstieg und das Arbeiten im Labor selbsterklärend:
Eine kurze **Einführung** führt beim ersten Start in vier Schritten durch das Programm; ein
**Analyse-Begleiter** (Leitfaden) benennt aus echten Spielzuständen den nächsten sinnvollen Schritt,
ohne Lösungen zu verraten; die rechte Labor-Leiste zeigt die **Kernaktionen sichtbar**; die Breite des
Inspektors ist per Ziehen und Tastatur einstellbar; der **Abnahme-Dialog** erscheint im Bento-Stil; die
Abnahme-Gates sind um Kein-Leck-, R12- und Layout-Prüfungen erweitert. Kein Server, kein Konto, keine
Bewertung; alle Zahlen in `docs/STAND.md`.

**Onboarding (neu: `src/ui/onboarding.js`, `src/daten/leitfaden.js` TOUR, `src/stil/leitfaden.css`).**
Vier Schritte mit [Überspringen][Weiter][Los geht's], einmalig beim ersten Start (nur wenn kein Ticket
offen), wiederholbar über die Einstellungen („Einführung wiederholen"); Merker `einst.tour.gesehen`.
Die Tour ist ein Overlay und verändert die R12-Zahl der Ansichten nicht.

**Analyse-Begleiter (neu: `src/daten/leitfaden.js`, `src/spiel/leitfaden.js`, `src/ui/leitfaden.js`).**
Prozessmodell = **vollständige Handlung (IHK)**, verdichtet auf sechs Leitfaden-Schritte: klären →
Lage/Schichten → Hypothese → Messen → Eingreifen → Verifizieren/Dokumentieren. Die Engine erkennt
Fortschritt **nur aus echten Spielzuständen** (keine Zeit-/Klick-Zählung), liefert Impulse statt
Lösungen (Kein-Leck-Gate), ist im Prüfungsmodus auf einen neutralen Status reduziert und kostet keine
Sterne. Anzeige: Status je Schritt, „nächster Schritt" und Fortschrittsring im Inspektor; Toggle über
die bestehende Kopfzeile (kein zusätzlicher Dauer-Knopf).

**Sichtbare Labor-Aktionen (geändert: `src/ui/inspektor.js`, `src/stil/inspektor.css`).**
Die rechte Leiste zeigt Prüfen/Messen/Konfigurieren/Dokumentieren/Abnahme direkt; das ⋯-Menü behält
die Selten-Aktionen. Keine neuen Dauer-Bedienelemente in R12-Ansichten (R12 vor/nach gemessen,
unverändert); ein Discoverability-Test prüft Kernaktionen ohne ⋯-Öffnen.

**Layout/Resizer (geändert: `src/ui/app.js`, `src/kern/basis.js`, `src/ui/dom.js`, `src/stil/editor.css`).**
Inspektorbreite per Zeiger ziehbar (280–560 px, Default 360/320), bleibt über
`einst.layout.inspBreite` erhalten; Doppelklick = Standard, Alt+←/→ als Tastaturweg, Reset in den
Einstellungen. Kein fokussierbares Griffelement — die R12-Zahl bleibt unverändert.

**Abnahme-Dialog im Bento-Stil (geändert: `src/ui/spiel.js`, `src/stil/spiel.css`,
`tests/ui-spiel-ergebnis.test.js`).** Der „Gelöst"-Dialog ist jetzt ein Bento-Raster (12 Spalten,
Karten/Meta/Fußzeile) statt „drei Blöcken": Hero mit Titel nach Sternen („Hervorragend gelöst!" /
„Gelöst!" / „Gelöst – mit Hilfe"), Sterne und **sichtbarer Abzugszeile** (−½★-Zeilen); Karten für
Lohn (inkl. Tempo-Bonus, Verdacht, Variante), Ruf, Kennzahlen (Dauer, Hilfe-Stufe), Weg-Chips sowie
Merke- und „Zum Nachlesen"-Karten mit Wiki-Knopf. Keine Informationsverluste; der nicht bestandene
Dialog bleibt im alten Stil; 44-px-Ziele bleiben (Test task-119 prüft das Raster).

**QC-Gates/Tests.** Neu: Leitfaden-Engine, Onboarding-Tour, Labor-Aktionen, Layout-Breite,
Bento-Abnahme; Kein-Leck-Gate (keine Adressen/Lösungen in Impulsen), R12-/44-px-Prüfung. Dazu volle
Suite, Rauchtest, Menüprobe, R12-Ratsche, `stand`/`seite`/`doku-claims`/`fassung`/`abnahme-3.0` grün.
Die maßgeblichen Zahlen stehen in `docs/STAND.md`.

**Migration und Verträglichkeit.** Spielstand `v:3` unverändert; neue Einstellungsfelder
(`einst.tour.gesehen`, `einst.layout.inspBreite`) mit Defaults; Klassenraum und Lernlogik unverändert.

**Bewusst nicht in 3.1.0.** Server/QR (weiterhin 3.1-Stufe, nicht gebaut); R12-Reduktion der
Bestandsansichten; 44-px-DOM als Gate; Geräte-/Screenreader-Test.

**Veröffentlichung und ehrliche Grenzen.** Nutzerfreigabe „entwickle B bis zum deploy" gilt für Push,
Tag `v3.1.0` und Release; die Schritte werden einzeln nachgewiesen (Push, Tag+Push, Release prüfen,
Nachmessen). **Ohne Keystore-Secrets bleiben Android-APK-Anhang und `SHA256SUMS` im Release-Ablauf
rot** — das wird ausdrücklich benannt. Belege dieser Sitzung: veröffentlicht mit Tag `v3.1.0`
(Commit siehe Git-Historie); Einzeldatei-SHA256
`D50ED3A1A8D5A0EAECCBFB939D6BB7F0955C3B4FD3CE47D41ED9642A9461F713`; Live-Nachweis:
Live-Prüfsumme nach Veröffentlichung in `Nachweise/3.1` und Release-Notizen; Gate-Läufe:
`Nachweise/3.1/gates/`; Feature-/Review-Belege (nicht HERKUNFT): `Nachweise/3.0/sicht/31b/nachher/`
(26 PNG + matrix.json), Vorprüfungen unter `Nachweise/3.1/`. Artefakte des Release-Builds 11:32:
EXE `0100025A…` (13.267.968 B; **Hash nicht reproduzierbar, B5**), APK `8D71F6C3…` (1.529.372 B,
`versionCode 30101`); **ZIP-Prüfsummen transient** (endgültig im Release): Windows `E87FC8BF…`
(10.727.192 B), Browser `E90F9883…` (2.376.304 B). CI-/Live-Messung: nach Veröffentlichung in
`Nachweise/3.1` und Release-Notizen. Sicht nur über Matrizen; kein Fremd-Hardware-/Gerätetest.

**Zahlen.** Tests, Testdateien, src-Zeilen, Doku-Seiten, Verweise und R12-Messungen stehen in
[`STAND.md`](STAND.md) — hier nicht wiederholt (Eine-Quellen-Regel).

---

## 3.0.0 — Klassenbetrieb, Qualitätsgates und die letzte Meile zur Freigabe (31.10.2026)

**Was diese Fassung ist.** 3.0.0 macht aus dem Labor ein **Unterrichts-Werkzeug für eine ganze Klasse**
und schließt die Qualitätslücke: Jede der drei Wellen (W1–W3) wurde von einem eigenen Prüf-Gate
abgenommen, die Oberfläche gegen R12-Bedienelemente, 44-px-Ziele, Fokus und Kontrast gemessen, und die
Sicht wurde mit Screenshot-Matrizen (7 Themes × 3 Breiten) belegt. Die Fassung ist **lokal fertig**;
Push, Tag `v3.0.0` und Release brauchen die ausdrückliche Freigabe des Nutzers.

**Klassenraum 3.0 (`src/spiel/klassenraum.js`, `src/ui/klassenraum.js`, Vertrag [`Architektur`](Architektur.md) § 12).**
Mehrere **Sitzungen** mit Schema `fassung:2` (Migration aus 2.9.0 verlustfrei, Spielstand v:3 bleibt),
Sitzungsverwaltung mit Löschen nur auf Quittung (Verwaltung im bestehenden „Datei…“-Dialog, damit die
R12-Zahl der Ansicht bei 6 bleibt), Ergebnis-Korrektur mit dem Dialog [Abbrechen][Ersetzen][Entfernen]
statt stillem Verwerfen, **anonymes Diagnose-Histogramm** je Schritt (nur Zähler, kein Platz/Name,
kein Personenbezug; Nenner sind Hilferufe, nicht Köpfe), **20-Plätze-Übersicht** mit Restzeit und
offenen Sitzplätzen, **eine Definition** für „abgegeben/offen“ in Ampel und Übersicht (ungültige Plätze
separat ausgewiesen). Wortwahl: die Bestands-Tafel behält „Platz N · Sterne“, alle neuen Flächen sagen
„Sitzplatz N“ und „Abgabe“. Tafel und Übersicht sind rangfrei (keine Bestenliste, kein Vergleich).

**Spiel und Lernen (`src/spiel/{zustand,hilfe,pruefung,training,generator}.js`).** **Sicherung
wiederherstellen** mit Knopf und Datum (SPL-02/02b), **Spielstand-Migration 2.9→3.0** (SPL-10),
**Prüfungs-Hilfe zentral gesperrt** (LRN-01: Hilfeleiter, Gerüst, Vorführen, Senior-Fälligkeit liefern
in der Prüfung leer/Fehler; Flag `pruefung:true` sperrt auch ohne laufenden Prüfungstag), **IHK-Note
exakt ohne Rundung** (LRN-03: `note(91.99)=2`, `note(92)=1`; `bestanden` exakt gegen 50 %), **fehlende
Prüfungsaufgabe zählt 0** (LRN-04: Nenner bleibt fest 3; 2 von 3 gelöst = 66,67 Punkte, nicht 100).
Trainingskarten **pinnen ihren Injektor** (52/52; Generator respektiert `opts.injektoren`, Fallback bis
64 Versuche, Texte ohne falsche Beispieladressen — WIS-02), Textfehler und Dopplungen bereinigt (WIS-03),
drei nicht injizierbare Grundcodes als **namentlich begründete Ausnahmen** im Matrix-Gate (WIS-05).

**Inhalte (`src/daten/*`, `docs/wiki`).** Dichte-Gate 30×8 (WIS-07): 30 Matrixzeilen, Wiki ≥ 4 Abschnitte
je Zelle, mindestens ein Injektor je Fertigkeit mit benannten Ausnahmen, AP1+AP2 über Mini/Training/
Handticket; 15 neue Wiki-Abschnitte (u. a. Portbereiche RFC 6335, TCP-Fenster RFC 9293, Cisco-Reset)
und `mini-sto-6` (RAID 5, AP1 lab.storage). **/31 und /32** in Wiki, Lehrtext und Subnetz-Lehrplan nach
RFC 3021 nachgerechnet; **STP-Injektoren ehrlich** (nur `stp-doppelkabel` + `stp-rootfalsch` als
BPDU-Guard-Endzustand mit ausdrücklichem „BPDU Guard ist hier nicht nachgebaut“); Klassenraum-Server/QR
ausdrücklich als **3.1** benannt statt als wirkungsloser Schalter (VIS-04).

**Oberfläche und Barrierefreiheit (`src/ui/*`, `src/stil/*`).** Nur die 58 codec-adressierbaren Aufträge
werden angeboten (KLR-03), Antwortfeld und „Prüfen“ kommen nach „Werte zeigen“ selbst ins Bild — auch
bei 960/720 px (Container-Scroll, rAF, Z-01), Konflikt-Dialog mit Esc-Rückweg, **Meldungen stehen unter
dem Feld statt hinter der Knopfzeile** (UIL-05), **Fokus bleibt nach dem Neuzeichnen am semantisch
gleichen Ziel** (UIL-06: Präfix-Blitz „Weiter“, VLAN-Portwahl, letzter Beispielschritt deaktiviert den
Knopf und fokussiert das Ergebnis), Presets für Adressplaner/VLAN (UIL-02), **Seed-Determinismus** der
Lernspiele (UIL-03, zwei Starts = verschiedene Seeds, fester Seed = gleiche Frage), fairer VLAN-Patcher
ohne Vorab-Soll-Liste (UIL-04), Einsatzakte-UI-Test (UIL-07). **Sichturteile VIS-09:** Leiste 340 px zeigt
die Lage vollständig (kein Ellipsen-Cap), Kundenakte-Atlas ehrlich (kein Zähler-/Leerzustands-Widerspruch),
Leerräume strukturell reduziert (Raster, Breakpoints, keine gestreckten Kacheln; Rest-Leerraum als
W4-Thema dokumentiert, Postfach bewusst offen). 44-px-Ziele (CSS-04) systemisch, drei belegte Ausnahmen;
Theme-Parität/Kontrast (CSS-08) und Altlast-Regeln (CSS-09) mit Inventar für 3.1; Fokusring und
Ersatz-Kontrast (CSS-03) getestet.

**Simulation, Konsole, Kern, Plattform.** SVI empfängt den eigenen Broadcast nicht mehr; jedes Verwerfen
trägt `grund` oder `harmlos` (231 in der Referenz: 42 mit Grund, 189 harmlos — SIM-05/06), Referenzstand
bewusst neu erzeugt (43 Szenarien, 28/34 Codes, 6.408 Ereignisse). Konsole: DHCP-Snooping (CLI-03),
Rezepte mit echten Rückfragen (CLI-05), Fehlpfade (CLI-06), Anzeigen aus der Simulation als eine Wahrheit
(CLI-07), Aufräum-/Vertragsprüfung (CLI-08). Kern: Plattform-Fähigkeitsmatrix statt stiller Ja/Nein-Antworten
(KRN-02), Browser-Persistenz sichert kaputte/zu neue Stände vor dem ersten Schreiben (KRN-03), Datei-API
löst immer auf und meldet Export nur bei belegtem Weg (KRN-04), Modell-Invarianten (MAC/IP/Maske/Routen/
VLAN/Kabel) und Determinismus-Wache (KRN-06/07).

**Tests, Gates, Werkzeuge.** Jede Welle mit eigenem Gate: W1 `aa08057`, Hotfix `d0785d6` (Z-07),
W2 `ff06834`, W3 `1a177b4`. Neu: `tools/pruefe-namen-flicken.js` als **ein** Node-Prozess (164 Testdateien,
0 Fehlalarme, ~0,4 s statt 30 s; QUA-05), `tools/abnahme-3.0.py` mit 7 DoD-Achsen und `--gegenprobe`
(VIS-01), `tools/quellen-gate.js`/`zaehl-gate.js`/`syntax.js`, Doku-Werte-Gate `doku-claims.py` (DOK-03),
**R12-Messweg** `rauch.py --r12` → `ethos.py --dom --r12` → versionierte `tests/r12-stand.json` → STAND
mit **Ratsche je Ansicht×Breite** (Zuwachs = ROT; Baseline 32 eingefrorene Werte über der Grenze, 0
Zuwachs; Messwegwechsel W1→W2 dokumentiert), 44-px-Gate mit Ausnahmen-Register, Theme-Kontrast.

**Dokumentation (`docs/*`).** Neu: [`Lehrkraft – Erste Stunde`](<Lehrkraft – Erste Stunde.md>) und
[`Schueler – Erste fünf Minuten`](<Schueler – Erste fünf Minuten.md>) samt Doku-Index-Gruppe „Unterricht“,
erweiterte FAQ (5 neue Fragen), ehrliche Bauen-Doku (Release/APK), README auf 2.9.0/3.0.0-Stand,
INHALT vollständig (53/53 Entwicklungsnotizen), Design-Notiz § 44 (W1/W2) und § 45 (W3), Architektur-
Verträge § 6.1 Snooping, § 7.4 Sicherung/Migration, § 7.5 Postfach, § 8 Fähigkeitsmatrix, § 12 Klassenraum-
API (22 öffentliche Namen, 16 Sitzungsfelder, Wortwahl/Konsistenz), § 16.1 R12-Messweg, § 17.2 hilfefreie
Prüfung/Note/fehlende Aufgabe.

**Bauen und CI (`.github/*`).** `browser.yml`: Edge-Rauchprüfung mit Gegenprobe, R12-Zahl/Ratsche,
Menüprobe; `pruefen.yml` mit DOK-03 und VIS-01 als eigene Schritte; `release.yml` mit Pflicht-Keystore
(ohne Secrets rot), exakten Anhangsnamen und SHA256SUMS-Prüfung; `tools/ablaeufe.py`-Latentfehler behoben
(CI wäre beim ersten Push rot geworden). Die CI selbst ist **nicht gemessen** (kein GitHub-Lauf in dieser
Sitzung).

**Zahlen.** Die maßgeblichen Zahlen (Tests, Testdateien, src-Zeilen, Doku-Seiten, relative Verweise,
R12-Messungen) stehen in [`STAND.md`](STAND.md) — sie werden bei jedem Lauf gemessen und nicht in diesem
Verlauf gepflegt (Eine-Quellen-Regel).
0 übersprungen; `src` 142 Dateien/42.723 Zeilen; Mini-Tickets 151; Doku 67 Quellen/68 HTML; 346 relative
Verweise, 0 tot; R12-Ratsche grün (44 Messungen, max 59, 32 über Grenze **eingefroren erlaubt**, 0 Zuwachs).

**Migration und Verträglichkeit.** Spielstand v:3 unverändert; Klassenraum 2.9.0 (`fassung:1`) wird beim
Laden einmalig auf `fassung:2` gehoben (Sicherung vorher, verlustfrei); 2.9.0-Exportdateien werden
übernommen (Sicherung bleibt Sicherung, Euro unverändert); zu neue Stände werden ehrlich abgewiesen;
R12-Baseline/`tests/r12-stand.json` ist ab 3.0.0 versioniert und darf nur per `--festhalten` mit Freigabe
fortgeschrieben werden.

**Bewusst nicht in 3.0.0 (geplant 3.1).** R12-Reduktion der Ansichten über der 6er-Grenze (Bestand
eingefroren, kein Zuwachs), 44-px-DOM-Messung als Gate, Lernreise/Stationen (kein Entwurf vorhanden),
Klassenraum-Server/QR samt KLR-06/07 (braucht gemessene 2-Rechner-Umgebung), Feinschliff der Leerräume
(W4-Kriterium), Rest-WIS-Punkte (Trainingsduplikate-Bindung an Injektoren ist umgesetzt; Textpolitur offen),
Release/CI-Lauf auf GitHub (Push/Tag/Release erst mit Freigabe).

**Ehrliche Grenzen.** Kein Push, kein Tag, kein Release in dieser Sitzung; CI-Workflows sind geschrieben,
aber nicht gelaufen; Android-APK/EXE wurden lokal gebaut und geprüft, nicht auf Gerät/anderen Rechnern;
die 7 R12-Ansichten über der Grenze sind Bestand und als solcher eingefroren (kein „grün“ im Sinne der
starren 6er-Norm); Screenshot-Matrix W4 belegt die Sicht, ersetzt aber keinen Geräte-/Browser-Test auf
fremder Hardware (im Bericht benannt).

---

## 2.9.0 — Runde 8: Abteilung „Subnetting" mit visuellen Werkzeugen, Übungen und Lernspielen (31.10.2026)

**Was diese Fassung ist.** Die in der Vorrunde begonnene Linie „Lernen braucht einen eigenen Ort"
führt zu einer neuen Abteilung: **Subnetting und VLAN intensiv lernen** — mit visuellen Hilfen,
generierten Übungen, sechs Werkzeugen und drei Lernspielen. Sie ist eine eigene Ansicht im Dock
(nach „Labor"), kein Anbau an Training oder Wiki. Die Fassung 2.8.0 (Kurzübung mit Kontext,
Flugschreiber) bleibt als eigener Commit davor.

**Die Abteilung (neu: `src/ui/subnetz.js`, `src/stil/subnetz.css`).** Vier Register: Lehrpfad
(8 Module in 3 Stufen mit Lektion, geführtem Beispiel, Übungs- und Prüfrunde), Werkzeuge,
Üben & Spielen, Formelsammlung. Kopf mit Stufenwahl (Voreinstellung aus den Einstellungen),
Fortschrittsring „sicher/8" und „Nächster Schritt". Der Zustand bleibt beim Wiederbetreten
erhalten; Esc führt eine Ebene zurück; fehlende Bausteine zeigen eine ruhige Hinweiskarte statt
eines Absturzes. Dock-Kurzform „Subnetz" (gegen den Wortumbruch in 76 px), voller Titel
„Subnetting".

**Rechenkern und Aufgabenmotor (neu: `src/spiel/subnetz.js`).** `Spiel.subnetz` rechnet
oktettweise (keine 32-Bit-Dezimalzahlen im Rechenweg), prüft formatttolerant und erzeugt
deterministisch Aufgaben: 11 Typen (Netz-ID, Broadcast, nutzbare Hosts, Maske↔Präfix, Blockgröße,
Netze schneiden, VLSM, Zusammenfassen, VLAN am Port, Gleiches VLAN?, Trunk/Tagging) in 23
art×Stufe-Kombinationen, je Stufe mindestens drei Varianten. Eigener Speicher `store "subnetz"`
v:1 (Module neu < gelesen < geuebt < sicher; Fehler senkt nie unter „gelesen"); Lernverbuchung
ausschließlich über `L.ueben`/`L.fehler`, Werkzeug-Lösungen mit `{hilfe:true}`. Der Spielstand
(v:3) bleibt unverändert.

**Lehrplan und Inhalte (neu: `src/daten/subnetz-lehrplan.js`).** Acht Module mit Kern,
genau einem Merksatz, geführtem Beispiel und Quellenangaben; Formelsammlung mit
Präfix-/Masken-/Host-Tabelle, Fünf-Schritte-Rechenweg, Blockgrößen, VLAN/Trunk/802.1Q und
Fehlerfallen. Dazu die Doku [`Subnetting – Lernstufen-Matrix`](<entwicklung/Subnetting – Lernstufen-Matrix.md>)
mit der Stufenmatrix (E/AP1/AP2) und den sieben optimierten Bestandsaufgaben.

**Werkzeuge und Spiele (neu: `src/ui/subnetz-werkzeuge.js`, `src/stil/subnetz-werkzeuge.css`).**
Sechs Werkzeuge: 32-Bit-Labor (Bits klickbar, Maske überlagert), Masken-Schieber, Blocklineal
(mit Einrasten), Rechenweg-Assistent (schrittweise, Selbstrechnen), Adressplaner (VLSM mit
Reserve), VLAN-Werkzeug (8 Ports, Access/Trunk, Frames mit Tag, Erreichbarkeitsmatrix). Drei
Lernspiele: Präfix-Blitz (60 s), Netz-Sortierer, VLAN-Patcher. Alle Werte kommen aus
`Spiel.subnetz.*`; Spiele buchen genau eine Runde über `{spiel:{id,punkte}}`.

**Optimierte Bestandsaufgaben (jede mit Testbeleg).** `vlan-netzgroesse` lehrt jetzt
Hosts je VLAN → Präfix statt „/24 auf n VLANs"; `mini-sub-1`/`mini-sub-3` Stufen getauscht
(Netzadresse /26 = AP2, Hosts /28 = E, Stufen-Multiset unverändert); `mini-trunk-5` mit
ausdrücklichem Native-Kontext; fehlende Denkhilfen für `mini-vlan-6`, `mini-trunk-5`,
`mini-rostick-4` ergänzt; doppelte Trainings unterscheidbar (`tr-trunk-erlauben`/
`tr-trunk-allowed`, `tr-netz-maske`/`tr-netz-nachbar`); `tr-subnetz-plan` auf E-Niveau gestützt.

**Integration und Messwerkzeug.** `src/ui/app.js`: Dock-Reihenfolge und optionales `kurz`-Label;
`src/ui/geraetebilder.js`: Glyph `subnetz`; `src/ui/training.js`/`training.css`: Querverweis
„Zur Abteilung Subnetting"; `tools/rauch.py`: ein Fall „Subnetting" (48 Fälle) und eine
Messhygiene (Auftragsbogen/transiente Toasts vor der Hauptaktions-Prüfung schließen — die sieben
720-px-Fälle waren auf HEAD 2.7.0 mit 38/45 identisch rot, also vorbestehend, keine Regression
dieser Runde).

**Abnahme.**

- `node tests/run.js`: **1049/1049 grün**, 0 übersprungen (118 Testdateien, 98 headless Module, Exit 0).
- Rauchtest (`tools/rauch.py`): **48/48** (15 Fälle + Erstabnahme, je drei Breiten).
- `klassen.py` **0** · `ethos.py` **GRÜN** (R1 23, R2 17, R3 4, R4 134, R5 0, R6 7, R7 0, R8 0, R9 58, R10 41, R11 0; R12 nicht gemessen) · `umlaute.py` **GRÜN** · `sim-stand.js` **unverändert**.
- Bau **143 Module** (98 headless); Einzeldatei **4.080.274 B**, SHA256 `49FC2FA5746A23334DE6F41FC954D687AB4607D555ACF4B61EE96A9E9E56D89E`, `docs/index.html` und
  `Netzwerk-Labor.html` byte-gleich, 0 Außenverweise.
- Doku: 65 Dokumente erzeugt, 0 tote Verweise, `--pruefen` GRÜN; `stand.py --pruefen`: 0 Abweichung.
- Sichtprüfung im Browser: 39 Zustandsmessungen in 1440/960/720: 0 seitlich scrollende Seiten, 0 JS-Fehler, 3 abgeschnittene Textknoten nur in der VLSM-Balkenbeschriftung kleiner Blöcke (die Legende nennt den vollen Namen); Kontrast 14 Textpaare × 7 Theme-Zustände = 0 Verstöße; „Bewegung aus“ = 0 Animationen; 56 Rohziele unter 44 px sind ausschließlich die Bit-Zellen (begründete Ausnahme für ein 32-Bit-Direktmanipulationsraster). Belege: `Nachweise/runde7/abnahme/`.
- Die ausgelieferte `.exe` baut der Release-Ablauf aus dem Tag; lokal: die ausgelieferte `.exe` baut der Release-Ablauf aus dem Tag (Windows-Läufer); ein lokaler Bau mit ProductVersion 2.9.0 wurde geprüft, konnte aber nicht auf `Programm/Netzwerk-Labor.exe` gelegt werden, weil dort eine fremde, laufende 2.7.0-Instanz lag (Prozess nicht angefasst).
- **Veröffentlicht am 31.10.2026:** Commit `3eba99f`, Tag `v2.9.0`, Release mit drei Anhängen
  (`Netzwerk-Labor.html` 4.080.274 B SHA256 `49FC2FA5…`, `Netzwerk-Labor-2.9.0-Browser.zip`
  2.245.513 B, `Netzwerk-Labor.exe` 9.095.680 B ProductVersion 2.9.0); Live-Seite
  <https://vexx-oss.github.io/NetLab/index.html> byte-gleich mit der Einzeldatei; Abläufe
  „Prüfen", „Spiel veröffentlichen" und „Release anlegen" success.
- **Nicht gemessen:** R12 (`--dom`), Android-APK (kein SDK), Screenreader.

**Nicht gemessen:** R12 (`--dom`), Android-APK (kein SDK), Screenreader, echte Maus im
ausgelieferten Tauri-Fenster (nur Prüfbau).

## 2.8.0 — Runde 6/7: Kurzübung mit Auftragskontext, Flugschreiber mit Aufmerksamkeitsführung (31.10.2026)

**Was diese Fassung ist.** Zwei Nachbesserungen nach 2.7.0, ausgelöst durch zwei Bildschirmfotos des
Nutzers: die Kurzübung der Minileiste zeigte eine generische Frage ohne Netz-Kontext („wie soll der
Schüler das hier lösen?"), und das Simulations-Panel „Flugschreiber" war unübersichtlich — „warum
sind die Buttons so groß? Das Auge sollte auf die Infos hingezogen werden."

**Kurzübung mit echtem Kontext (Runde 6).** Neues, reines Modul `src/spiel/kurzfrage.js` erzeugt
aus der offenen Instanz eine Frage **aus dem echten Netz des Auftrags**, mit sichtbarem Lage-Block:
fünf Vorlagen (gleiches Netz? · Netzadresse · Gateway im Netz? · Port-Modus/VLAN · Zustand/Link),
Niveau E/AP1/AP2, deterministisch aus `inst.iid`, genau eine richtige von drei Optionen. Jede
Frage ist mit genau den gezeigten Zeilen beantwortbar; die Lösung des Auftrags wird nie verraten
(Injektor-Titel/Grund-Codes per Test über alle 76 Handtickets und 168 generierte Instanzen = 0
Treffer). Die Leiste zeigt die Frage erst auf Klick (einzeilige Einladung), dann Lage, Frage,
Antworten, nach der Antwort die Erklärung + „Im Labor prüfen". Ohne verwertbares Netz zeigt sie
**keine** unlösbare Frage, sondern den Weg ins Labor. Die generische Mini-Frage bleibt als
**Kopfübung** im Mini-Ticket-Dialog und ist dort als „unabhängig vom laufenden Auftrag" eingeordnet.
Messung: 228/228 Fragen über 76 Handtickets × 3 Niveaus; 950/950 Tests in der abgetrennten
Prüfkopie (+18 Fälle), 96 headless Module.

**Flugschreiber mit Aufmerksamkeitsführung (Runde 7).** Eine ruhige Lesespalte, drei Ebenen:
Ergebnis (Urteil 28 px + eine Zahlenzeile), Befund (erster Fehler als Rail-Zeile mit EINEM
Erklärungssatz und leisem „Zum Fundort →"), nächster Schritt (numerierte Hilfe, hängender Einzug,
leiser Verweis „Gerät zeigen →"). Hilfe an/aus ist ein kleiner Ghost-Schalter, der Format-Umschalter
eine Textsegment-Leiste; höchstens EIN gefüllter Hauptweg je Zustand. Gemessen im Dock 380 px:
laute Knöpfe 11 → 2 (Fehler+Hilfe an), 10 → 2 (Fehler+Hilfe aus), 6 → 2 (Ergebnis), Flächen/Boxen
4 → 1 bzw. 2 → 0, primäre Knöpfe 3/3/4 → 0/0/1, Überlauf 0 in allen Zuständen und Breiten; Mikrolabel
6,08:1; Trefferflächen bleiben 44 px (unsichtbar). Testhaken `.si-*`, Transport, Zeitachse,
`UI.simpanel.anfaengerHilfe` und PDU unverändert.

**Gates (gemessen).** In der abgetrennten Prüfkopie für den Commit: `node tests/run.js`
**950/950 grün** (0 übersprungen, 111 Testdateien, 96 Module) · `klassen.py` **0** ·
`ethos.py` **GRÜN** (R1 23, R2 17, R4 134, R9 58, R10 41) · `umlaute.py` **GRÜN** ·
`sim-stand.js` **unverändert**; Flugschreiber-Messung siehe oben. Im gemeinsamen Arbeitsbaum
(mit der parallel arbeitenden Subnetting-Sitzung) 1033/1033 grün — dieser Commit enthält nur die
Runde-6/7-Dateien.

**Erzeugnisse.** Fassung **2.8.0**; Einzeldatei und `docs/index.html` byte-gleich,
**`ZAHL1` B**, SHA256 `HASH1`, 0 Außenverweise; Windows-`.exe` **`ZAHL2` B**,
ProductVersion **2.8.0**, SHA256 `HASH2`. Einzelheiten:
[`Übergabe – Stand 31.10.2026 – Runde 6 und 7`](<entwicklung/Übergabe – Stand 31.10.2026 – Runde 6 und 7.md>).

**Nicht geprüft.** R12 (`ethos --dom`), Android-APK (kein SDK), echte Maus im Tauri-Fenster,
Screenreader; Leisten- und Panel-Höhen im Browser gemessen, im Tauri-Fenster nicht durchgeklickt;
Themes stichprobenweise.

---

## 2.7.0 — Runde 5: Auftragsbogen, entzerrter Inspektor, Leiste als Begleiter (31.10.2026)

**Was diese Fassung ist.** Ein UX- und Konzeptzug nach 2.6.0, ausgelöst durch drei Bildschirmfotos
des Nutzers aus dem laufenden Programm: „unordentlich überlappende Elemente", „manche Elemente sind
nicht richtig ausgerichtet", „Minileiste … vermittelt visuell nicht ihren Nutzen, sondern overwhelmed
den Nutzer", „das Zusammenfallen muss schöner animiert werden" und „die Aufträge zu simulieren im
Minimodus funktioniert nicht richtig … das Konzept muss umgedacht werden".

**Was anders ist.**

- **Auftragsmappe → Auftragsbogen.** Die Mappe ist ein eigenes Blatt mit Kopf (Kicker AUFTRAG ·
  Kunde, Titel, Ziele/Niveau, Reiter Brief/Ziele/Plan, X, Fuß mit „Ziele ansehen" und genau einer
  Hauptaktion). Solange sie offen ist, ruht die Karte: die Werkzeugleiste und der Flächentitel
  werden ausgeblendet (`mappe-an` am `.labor`) — der alte Kopfraum-Hack
  (`--am-kopfraum`) ist ersatzlos entfallen, weil er den überlappenden Streifen erzeugte.
  Die Höhe folgt dem Inhalt (Ziele-Reiter mit einem Ziel: 515 → **315 px**, Leerraum ~300 → **16 px**;
  bei drei Zielen 426 px ohne Leerraum), Höchsthöhe `min(70vh, 560px)` mit innerem Scrollen,
  ≤ 900 px als Blatt von unten. Fokus geht in die Mappe und beim Schließen zurück zum Auslöser.
- **Karte ruhiger.** Knoten-Labels mit 15-px-Zeilenabstand statt 13 px (neun gemessene
  Überlappungspaare → **0** in 1440/960/720, fit/100 %/25 %, allen Themes); die Adresszeile steht
  nur bei Hover/Auswahl oder Zoom ≥ 0,85 auf der Fläche (sonst Tooltip/Inspektor), Decluttering
  greift jetzt auch für die IP-Zeile.
- **Inspektor entzerrt.** Kopf 135 → **102 px**, eine ruhige Kennzahlenzeile statt vierspaltiger
  Steckbrief-Reihe; Ports als zwei Zeilen (Portname + Link-Chip + Modus-Chip; darunter gleich
  breite Felder Modus/VLAN mit je einer Beschriftung, 44 px hoch, 141/136 px breit statt 62–73 px).
  Die Portliste scrollt in sich mit ganzem Zeilenraster (keine angeschnittene Zeile mehr, sichtbarer
  Scrollbalken); die SVI-Verwaltungskarte liegt jetzt im VLAN-Reiter.
- **Mini-Leiste = Begleiter (Konzeptwechsel).** Die Leiste **löst keine Aufträge mehr** — sie
  begleitet den laufenden Auftrag: zugeklappt Stufe · Rolle und drei Werte in einer Zeile
  (`7 €/h · Ruf 14 · ● 5 offen`), Deckkraft **0,92** statt 0,55 (Regler 60–100 %); aufgeklappt
  „Jetzt dran" mit Kunde · Auftrag **und dem nächsten Schritt in einem Satz** (echte Daten, nie die
  Lösung), „Im Labor fortsetzen"/„Auftrag lesen"; „Kurzübung (freiwillig)" mit Kontextzeile aus dem
  aktiven Auftrag; „Lage"-Zeile; Schnellaktionen. Animation: 320 ms `cubic-bezier(.22,1,.36,1)`
  für Höhe/Breite, Inhalt mit 8 px Versatz und 40/80/120 ms gestaffelt; Zuklappen blendet den Inhalt
  zuerst aus (160 ms), die Karte folgt (240 ms), die Fenstergröße zieht danach nach. „Bewegung aus"
  und reduzierte Bewegung: sofortiger Wechsel.
- **QoL/A11y:** sichtbarer Fokus (auch der OFFENE Zustand von „Auftrag lesen" gegen die
  Theme-Regeln), Fokus-Rückgabe nach Esc, 44-px-Ziele, keine angeschnittenen Texte, Testhaken
  erhalten. Der Test `tests/ui-leiste-ueberlappung.test.js` wurde auf die neue Mechanik
  umgestellt (6 statt 4 Fälle).

**Gemessen (31.10.2026, in dieser Sitzung).** `node tests/run.js` **932/932 grün**
(109 Testdateien, 95 headless Module, **0 übersprungen**) · `sh tools/test.sh --rauch` **45/45** ·
`python tools/klassen.py` **0** · `python tools/ethos.py` **GRÜN** (R1 23, R2 17, R3 4,
R4 169→**135**, R9 62→58, R10 42 = Stand; R12 wie vereinbart nicht gemessen) ·
`python tools/umlaute.py` **GRÜN** · `node tools/sim-stand.js` **Simulation unverändert** ·
Bau **138 Module** (95 headless).

**Erzeugnisse.** Fassung **2.7.0**; Einzeldatei und `docs/index.html` byte-gleich,
**3.751.197 B**, SHA256 `42560b5e…6168a2`, 0 Außenverweise; Windows-`.exe` **8.956.928 B**,
ProductVersion **2.7.0**, SHA256 `593597c7…e7c5c0e2` (lokal; der CI-Bau ist
`6fbf0bec…e8434e34`). Release [v2.7.0](https://github.com/Vexx-oss/NetLab/releases/tag/v2.7.0)
mit drei Anhängen veröffentlicht (Browser-ZIP 2.101.435 B, Einzeldatei 3.751.197 B, EXE 8.940.544 B);
Live-Seite byte-gleich mit `docs/index.html` (SHA256 `42560B5E…6168A2`). Einzelheiten:
[`Übergabe – Stand 31.10.2026 – Runde 5`](<entwicklung/Übergabe – Stand 31.10.2026 – Runde 5.md>).

**Nicht geprüft.** R12 (`ethos --dom`), Android-APK (kein SDK), echte Maus im Tauri-Fenster
nur über den Prüfbau, Themes stichprobenweise, Screenreader.

---

## 2.6.0 — Runde 4: Einsatzakte, Ausbildungs-Cockpit, Flugschreiber, Werkstattregal, eigenes Fenster (31.10.2026)

**Was diese Fassung ist.** Der zweite Gestaltungszug nach Bento 2.5. Sieben Stränge, die noch vor
Bento 2.5 entstanden waren, sind **neu gedacht und umgezogen** — nicht poliert: Verdacht und
Beweise werden zur **Einsatzakte** (Jobdoku), der Lernstand zum **Ausbildungs-Cockpit**, der
Simulator zum **Flugschreiber** mit anklickbaren Fehlern und Anfänger-Hilfe, die rechte Sidebar zum
**Steckbrief**, der Shop zum **Werkstattregal**, und die Vollansicht bekommt eine **eigene
Fensterkopfzeile** statt der nativen Windows-Titelleiste. Dazu ein QoL-Querschnitt
(Einzelklick, Fokus, Esc/Enter, 44 px, Bewegung aus, Farbe nie allein).

**Warum.** Der Nutzer hat die verbliebenen Flächen als nicht mehr zum neuen Design passend benannt
und ausdrücklich verlangt, sie kreativ neu zu denken: Job-Simulation mit didaktischer Hilfe,
originelle Bento-Sprache, professionelles Fenster. Vertrag:
[`Architektur § 23`](Architektur.md) und
[`Entwurf – Runde 4 (Jobdoku & QoL)`](<entwicklung/Entwurf – Runde 4 (Jobdoku & QoL).md>).

**Umfang.**

- **Phase 0 (Leitung, vor dem Schwarm):** `src/ui/karriere.js` (689 Zeilen) getrennt in
  `src/ui/lernstand.js` und `src/ui/shop.js`, CSS in `src/stil/lernstand.css` und
  `src/stil/shop.css`; gemeinsame Helfer bleiben als `UI.karriere._helfer`, die alten Namen
  `UI.karriere.lernstandAnsicht/shopAnsicht` bleiben als Alias. Verhalten und Bilder unverändert
  (Lernstand-Bild byte-gleich), **878/878** Tests vor und nach der Extraktion. Angepasst wurden nur
  drei Test-Innenleben (Suchpfad der ausgelagerten Symbole; zwei Testwelten laden `lernstand.js` mit).
- **A · Einsatzakte (Jobdoku):** Aktenkopf mit Vorgang und Beginn aus dem Auftrag, didaktisches
  Fortschrittsband (beobachten · messen · eingrenzen · Hypothese · handeln · dokumentieren) aus
  echten Daten, Hypothesen-Stempel statt Formular, Schichtentreppe 1·2·3·4·7 als Register mit
  Beweiszahl je Schicht, Beweistimeline mit ★, **jede Evidenzkarte springt zum Fundort**,
  Dokumentationsblock mit „Einsatzbericht kopieren" (ohne Lösung zu verraten). Logik additiv in
  `src/spiel/verdacht.js` (Schichtensummen, Fundort, Fortschritt, Bericht).
- **B · Ausbildungs-Cockpit:** Kopf mit Prüfungsreife-Kachel, **„Nächster Schritt"** mit genau einer
  Hauptaktion (laufende Prüfung > fällige Wiederholung > wackelige Fertigkeit > Aufstieg > offenes Feld),
  Kompetenzkarte als 6-Regionen-Register (Zustand als Text + Form), Fehlerheft mit echtem Fehlertext
  und Üben-Knopf, Behalten mit ehrlichen „–", Training-Empfehlungen aus dem Lernmotor, Abzeichen
  und Prüfungstag ruhig integriert. Der Hilfe-Abschnitt (`.lh-*`) hängt sich unverändert ein.
- **C · Flugschreiber:** Kopf `FLUGSCHREIBER · <Kunde>`, Ergebnis groß, Was/Wo-Zeile,
  Format-Umschalter, **Warnbanner „Erster Fehler" mit „Zum Fundort"**, Zeitachse mit
  Schichtbändern L2/L3/L4/L7, jede Fehler-/Warnmeldung anklickbar. Neuer zentraler Resolver
  `src/ui/fehlerziel.js`: `UI.fehlerziel.springen({art:"geraet"|"port"|"kabel"|"frame"|"ebene"|"zone", …})`
  öffnet Labor, Ebene, Auswahl und Inspektor, zentriert und hebt hervor — kein Fokusklau, wirft nie,
  respektiert „Bewegung aus". **Anfänger-Hilfe** als Toggle (`einst.anfaengerHilfe`, Standard an
  bei Karrierestufe ≤ 2): Hinweise aus `Spiel.naechsteDiagnose`, Nächster-Schritt-Ort, Highlight
  des nötigen Geräts/Dock-Reiters; aus = ruhige Profi-Sicht.
- **D · Inspektor-Steckbrief:** Einzelklick ohne Ziehen auf Gerät, Port, Kabel oder Zone öffnet
  **unabhängig vom aktiven Werkzeug** die Infos in der rechten Sidebar; Werkzeug bleibt aktiv.
  Steckbriefe für Gerät/Port/Kabel/Zone, Auswahl-Rail, Reiter ≥ 44 px mit `role="tab"`.
- **E · Eigenes Fenster:** In der Vollansicht `set_decorations(false)` (Leiste/Tray unverändert),
  integrierte Bento-Kopfzeile als Titelleiste mit eigener Drag-Region, Doppelklick maximiert,
  Fensterknöpfe Minimieren/Maximieren/Schließen (44 px, `aria-label`, Fokusring) über einen
  Hüllen-Befehl; Quantitätsanzeige passt sich 880/960/1440 an. Palette-QoL (Fokusring, 44 px,
  Tab-Kreis, Esc/Enter). `tauri.conf.json` und Capabilities bewusst unverändert.
- **F · Werkstattregal:** Vier Warengruppen nach Aufgabe (Werkzeuge, Automatisierung, Aussehen mit
  echter Token-Vorschau, Kunden & Prüfung als Verweis-Kacheln), Zustands-Chips mit Text + Symbol,
  genau eine Aktion je Artikel, ehrliche Empfehlung nur aus echten Daten, **Kaufbestätigung ab 100 €**
  als Hausdialog (Esc/Enter, Fokus zurück). Kaufwege `Spiel.shop.kaufen` unverändert.
- **G · QoL/Interaktion:** Einzelklick statt Umweg, sichtbarer Fokus, Esc schließt/Enter bestätigt,
  44-px-Ziele, „Bewegung aus" als Standbild, Farbe nie allein als Information, ehrliche Leerzustände.
- **Grundlage:** `bento.css`-Raster bricht bei ≤ 900 px jetzt auch für `.bn-s12`/`.breit`
  auf eine Spalte (Befund aus Strang B); `tools/cdp.py` kann für Prüfbauten eine eigene
  Programmdatei über `LABOR_EXE` starten, ohne fremde Instanzen anzufassen.

**Gemessen (31.10.2026, in dieser Sitzung).** `node tests/run.js` **930/930 grün** (109 Testdateien,
95 headless Module, **0 übersprungen**) — 52 neue Fälle in sechs neuen Testdateien ·
`sh tools/test.sh --rauch` **45/45** · `tools/klassen.py` **0** · `tools/ethos.py` **GRÜN**
(R1 23, R2 17, R4 140, R9 58, R10 42 — keine Regel schlechter als der Stand, R12 wie vereinbart nicht
gemessen) · `tools/umlaute.py` **GRÜN** (0 offene Befunde) · `node tools/sim-stand.js`
**Simulation unverändert** · Bau **138 Module** (davon 95 headless).

**Erzeugnisse.** Fassung **2.6.0**; Einzeldatei und `docs/index.html` byte-gleich,
**3.714.938 B**, SHA256 `b3c58ede…8506d2e`, 0 Außenverweise; Windows-`.exe` **8.948.224 B**,
ProductVersion **2.6.0**, SHA256 `831da655…f3505e69`; die Abnahme mit `tools/q-echt.py` (echte Maus, erster Auftrag, Kabel-Ziehen,
Funktionsprobe) lief zunächst auf einem Prüfbau mit eigener App-Kennung, weil eine fremde
Programm-Instanz lief (Regel 1: kein fremder Prozess wird beendet). Nach dem ausdrücklichen
Nutzerauftrag „schließe alte Version und starte neue" wurde jene Instanz (PID 22444) geschlossen,
`Programm/Netzwerk-Labor.exe` auf 2.6.0 getauscht und dieselbe Abnahme **auf der ausgelieferten
Datei** wiederholt: **0 Fehler**, 5 ★, Kabel 4 → 5, Fenster ohne Titelleiste.
Live-Seite <https://vexx-oss.github.io/NetLab/index.html> **byte-gleich** mit `docs/index.html`
(SHA256 `B3C58EDE…8506D2E`), Release mit drei Anhängen und grünen Abläufen (Prüfen, Seite, Release).
Einzelheiten:
[`Übergabe – Stand 31.10.2026 – Runde 4`](<entwicklung/Übergabe – Stand 31.10.2026 – Runde 4.md>).

**Nicht geprüft.** R12 (`ethos --dom`, wie in den Vorrunden), Android-APK (kein SDK), echte
Maus im Tauri-Fenster nur über den Prüfbau, nicht alle 5 Themes in jedem einzelnen Strang
fotografiert (Token-Prüfung + Stichproben), Hover-/Tastaturzustände nicht flächendeckend.

---

## 2.5.1 — Die Leiste klappt nach 1 s zusammen (31.10.2026)

**Warum.** Nutzer: „das mini fenster klappt zu langsam zusammen, lass es nach einer sekunde
zusammenfallen wenn der cursor es verlässt". Bisher zog sich die aufgeklappte Leiste erst
5 Sekunden nach dem Verlassen des Cursors zusammen.

**Umgesetzt.** `src/ui/leiste.js`: Der `pointerleave`-Timer steht auf **1000 ms** (vorher
5000 ms); der Aufklapp-Verzug (280 ms), die Maße 300 × 56 / 320 × 300, die Statuszeile und
alle Testhaken bleiben unverändert. Der Kopfkommentar der Datei nennt jetzt 1 s statt 5 s.

**Gemessen (Edge headless, `web/index.html` 2.5.1, Leiste im Browser-Modus):** pointerleave
setzt den Timer; nach **600 ms** ist die Karte noch offen, nach **1,1 s** zu (Klasse `auf`
weg), 0 JS-Fehler. Gates dieser Fassung: `node tests/run.js` **878/878 grün**, Rauchtest
**45/45**, `klassen.py` 0, `ethos.py` GRÜN, `umlaute.py` GRÜN, Simulation unverändert,
`seite.py --pruefen` und `stand.py --pruefen` grün. Fassung **2.5.1** gezogen
(`VERSION_CODE 20502`), Einzeldatei und `.exe` neu gebaut, als Patch-Release veröffentlicht:
<https://github.com/Vexx-oss/NetLab/releases/tag/v2.5.1> (drei Anhänge, Live-Seite byte-gleich,
SHA256 `9DA8261C…CE57E77A`; APK übersprungen, weil die Android-Schlüssel-Secrets fehlen).

---

## 2.5.0 — Bento 2.5: Postfach, Kunden, Dashboard, Training und Leiste (30.10.2026)

**Was diese Fassung ist.** Ein Gestaltungs- und Sprachumbau der fünf Arbeitsflächen, kein
Feature-Sprung. Postfach und Hilfeleiter, Kundenbereich und Kundenakte, Dashboard „Heute",
Training und die minimierte Leiste folgen jetzt einer gemeinsamen Bento-Sprache: 12-Spalten-Raster,
Kacheln mit Kante und Radius, Mikrolabels, Monogramme statt Emoji, echte Daten statt Dekoration,
eine Hauptaktion je Kachel. Neue gemeinsame Bausteine: `src/stil/bento.css` (Raster, Kachel,
Chips, Monogramm) und `src/ui/bento.js` (`UI.bento.monogramm/kachel/kopf`); neues Werkzeug
`tools/vorschau.py` für private Vorschau-Bauten der Bereichsteams. Datenformate, Simulation,
Codec, Ansichten und Bedienwege sind unverändert.

**Warum.** Nutzerkritik (sinngemäß): Postfach „lieblos und unpersönlich"; Kunden „zu kindlich,
weniger wie eine Job-Simulation mit Kundenprofil und Bento-Ästhetik"; Dashboard wegen Ziele/
Sitzung/Klassenraum „ein einzelnes unordentliches Objekt"; Training „zu sehr altes Design,
kindlich, unprofessionell, nur eine unübersichtliche Kaskade an Einheiten"; minimierte Leiste
„komplett überarbeiten, viel interaktiver, bessere und innovativere Inhalte"; dazu der
Hilfeleiter-Slogan aus dem Labor. Vertrag: [`Architektur § 22`](Architektur.md) und
[`Entwurf – Bento 2.5 (Arbeitsplatz)`](<entwicklung/Entwurf – Bento 2.5 (Arbeitsplatz).md>).

**Umfang.**

- **Postfach + Hilfeleiter:** Posteingang eines Dienstleisters – vier echte Kennzahlen im Kopf,
  Liste mit Monogramm, Ansprechpartner, sauberer Vorschauzeile und Meta-Chips; Leser als echter
  Brief mit Absenderblock, Datenkacheln, Kundenkontext (Branche/Vertrag/Zuletzt) und Zielen;
  Blatt von unten < 900 px; ruhiger Leerzustand. Hilfeleiter als Diagnose-Assistent: kompakte
  1–6-Stufenleiste, „Nächste Diagnose" als echte Zeile, Werkzeug-Chips, leiser Simulationshinweis;
  der 28–44-px-Grünslogan ist aus der Funktionsfläche verschwunden. Kunden-Emoji aus der
  Labor-Auftragszeile durch Monogramm ersetzt; Stufenknöpfe 28 px sichtbar, 44 px Trefferfläche;
  KPI „ungelesen" wird nach dem Lesen frisch gezeichnet; Chip-Kontrast ≥ 4,5:1.
- **Kunden + Kundenakte:** Kundenportfolio statt Kinderquartett – breite Hauptkachel, Profilkacheln
  mit Branche, Ansprechpartner/Rolle, Vertrag (Ampel + €/h) oder Stufe, Aufträgen/Ø-Sternen,
  Vertrauenssegmenten x/5 und „Zuletzt"-Zeile; gesperrte Kunden in eigener, ruhiger Sektion.
  Kundenakte als Dossier: Kopfkachel mit Vertrauen/Fortschritt, vier Datenkacheln, begrenzter
  Netz-Atlas mit Leerzustand, Geschichten, Zuletzt, Belohnungen. Keine Herzen/Emoji mehr.
- **Dashboard „Heute":** echtes 12-Spalten-Bento – Hero (8 Spalten) + Kennzahlenkachel (4), darunter
  drei gleich hohe, gleich gekleidete Kacheln Tagesziel / Letzte Sitzung / Klassenraum (die
  eigentliche Reparatur des „unordentlichen Objekts"), dann Lagebild + „Heute dran" mit echten
  Werten. Die erfundene Signal-Kachel (PAKETE/S, GERÄTE 6) und „ZIELE 0/1" sind entfernt; der
  Klassenraum-Code sitzt in der Klassenraum-Kachel.
- **Training:** Trainingsarena mit Kennzahlen (bestanden-Ring, Durchgänge, Bildungsstand),
  funktionaler Filterleiste (Alle/Basis/Störung/Prüfung/Empfohlen/Noch offen; Standard Alle zeigt
  alle 52), Weiterlernen-Kachel und sieben Lernpfaden mit klebenden Gruppenköpfen; je Pfad eine
  Karte als „Nächster Schritt" (nur diese primär), kompakte `.tr-karte` mit Gerüst und Quelle;
  Ergebnis-/Fehlerkarte ruhiger, Aufbau und Verhalten unverändert.
- **Minimierte Leiste:** „Nebenbei-Cockpit" – zugeklappt 300 × 56 mit Statuszeile (Ampeln, Werte,
  Mini-Signal, Hilfe, Öffnen; Kindfolge unverändert), aufgeklappt 320 × 300 mit drei Modulen
  „Jetzt dran" (aktives Ticket → Fortsetzen), Mini-Ticket (Frage/Antwort/Denkhilfe/Anker) und
  Status & Verträge (Ampel, €/h, offene Tickets, Serie) plus fester Fußzeile (Postfach mit Zähler,
  Labor); nur Maus, `tabindex="-1"`, kein Fokusklau.
- **Eigener Spielstand: „Von 0 anfangen":** neuer Einstellungs-Abschnitt „Neu anfangen" – setzt
  nach Bestätigung den Spielstand dieses Rechners zurück (Geld, Ruf, Stufe, Kunden, Aufträge,
  erledigte Tickets, Fehlerdex, Trainings- und Lernstand); die Einstellungen bleiben, vorher lässt
  sich der Stand als Datei sichern. Der Weg benutzt `Spiel.uebergabe({lernstandBehalten:false})`;
  fünf neue UI-Testfälle (`tests/ui-uebergabe.test.js`) prüfen Abschnitt, Dialog, Bestätigen,
  Abbrechen und Sichern. Beim Neuladen wartet die Oberfläche zwei Frames, damit der leere Stand
  vorher geschrieben ist — vorher kam nach dem Reload der alte Stand zurück (gemessen 30.10.2026).

**Handwerk.** Zeilenenden LF erhalten; gemeinsame Gates: `node tests/run.js` **878/878 grün**
(103 Testdateien, 95 Module, 0 übersprungen) · `sh tools/test.sh --rauch` **45/45** ·
`python tools/klassen.py` **0** ·
`python tools/ethos.py` **GRÜN** und besser als der eingefrorene Stand (R2 20→19, R4 169→153,
R9 62→58, R10 42→39) · `python tools/umlaute.py` **GRÜN** · `python tools/seite.py --pruefen`
**GRÜN** (54 Dokumente). Einzeldatei **3.581.197 B**, SHA256 `7F4F94B9…010F3F4`,
**0 Außenverweise**, `docs/index.html` und `Netzwerk-Labor.html` byte-gleich; README-/Doku-Bilder
(8 Aufnahmen) aus dem **2.5.0-Bau** erneuert (`docs/bilder/HERKUNFT.md`). **Programm:** Release-Bau
`Programm/Netzwerk-Labor.exe` **13.905.408 B**, ProductVersion **2.5.0**, SHA256 `9B4E2379…C40726B`,
`tools/q-echt.py` **0 Fehler** (erster Auftrag mit echter Maus, 5 ★); „Von 0 anfangen" im echten
Programm per CDP nachgemessen (danach Stufe 1, 0 €, Lernstand 0, Datei 359 KB → 99 KB).
Sichtprüfung je Bereich bei 1440/960/720 mit Vorher-/Nachher-Bildern (`Nachweise/bento/`, nicht
versioniert), unabhängige Design- und Theme-Prüfung (7 Themes × 7 Ansichten ohne harten
Kontrastbruch). R12 (`ethos --dom`) ist wie zuvor **nicht gemessen**; die fünf Themes wurden
visuell geprüft. **Fassung 2.5.0 gezogen; Zweig, Tag `v2.5.0` und Release mit ausdrücklicher
Nutzerfreigabe vom 30.10.2026 veröffentlicht.** Das Release trägt drei Anhänge
(`Netzwerk-Labor.html` 3.581.197 B, Browser-ZIP 1.997.992 B, Windows-`.exe` 8.873.472 B mit
ProductVersion 2.5.0); die Live-Seite ist byte-gleich mit `docs/index.html`
(SHA256 `7F4F94B9…010F3F4`). Die APK wurde übersprungen (Android-Schlüssel-Secrets fehlen).

---

## 2.4.0 — ReMASTER (30.10.2026)

**Was diese Fassung ist.** Eine Darstellungs- und Sprachrunde, kein Feature-Sprung: Labor-Fläche
(Lagebild 2.0 → 3.0: Piktogramme, gerade Kabel mit weichem Knick, klare Zonen, Labels immer sichtbar),
Bento-Postfach, Heute/Lernstand/Shop/Einstellungen nach Audit (weniger Rahmen, echte Typo-Hierarchie,
Doppel-Schrägstrich aus allen UI-Labels entfernt, Titel/Kunde-Kollision behoben), sichtbare Ambient-Schicht
je Theme (Fläche atmet, Dock-Knopf atmet, Primärknopf-Schein, Auswahlring-Puls, Lauflicht auf Live-Kabeln),
lebende Zonen beim Ziehen, Leisten-Label-Fix, Umlaut-Korrekturen samt Werkzeug. Datenformate, Simulation,
Codec, Ansichten und Bedienwege sind unverändert; R12 (--dom) bleibt ungemessen, Ambient ist nicht auf
60 fps geprüft. Details in den drei folgenden Abschnitten, Vertrag: Architektur § 21, Design § 38.

## 2.4.0 — ReMASTER: Audit-Umsetzung, Ambiente, lebende Zonen (30.10.2026)

**Warum.** Nutzer: „dann fixe diese doch, warum hast du das nicht gleich gemacht?" (13 Audit-Signale),
„Wenn ein PC aus der Zone geschoben wird muss die zone sich mit ihm verschieben", „es fehlen noch so die
ganzen ambient, atmenden, pulsierenden effekte". Vertrag: Architektur § 21, Design § 38.

**Umfang.**

- Heute: Datenflächen 10 → 2 (Rahmen 12 → 7), Typo-Hierarchie (Anteil <= 12,5 px 87 → 77 %, >= 14 px
  12 → 22), Satzlabels statt Doppel-Schrägstrich; Lernstand 119 → 79 Rahmen; Shop 4 → 2 Rahmen,
  Regal zweispaltig; Einstellungen eine Segmentfläche; Postfach-Neon-Reste entfernt.
- Doppel-Schrägstrich aus allen UI-Labels entfernt (Labor/Dock/Inspektor/Hub/Theme-Inhalte);
  Titel/Kunde-Kollision behoben (Kunde unter dem Titel, 4 px Abstand, gemessen).
- Ambiente je Theme (Fläche atmet 7-12 s, Dock-Knopf atmet, Primärknopf-Schein, Auswahlring-Puls 320 ms,
  Lauflicht auf Live-Kabeln; „Bewegung aus" = Standbild). Heute-Kontrast in allen Themes >= 4,5:1
  (Messing 8,38 · Pulsar 12,29 · Keramik 5,93 · Nordlicht 14,18 · Papier 6,83).
- Zonen wandern live beim Ziehen (editor.js: geraetBewegt -> zonenNeu).
- Auslieferungs-Exe ersetzt: Programm/Netzwerk-Labor.exe = neuer Bau (8.876.544 B), alte Fassung als
  Programm/Netzwerk-Labor-vor-Runde3.exe gesichert; Integrität Medium.

**Handwerk.** Zeilenenden LF; Tests 873/873, ethos GRÜN (R9 58, R10 40 — besser als Stand), klassen 0,
umlaute GRÜN. Kein Push, keine Fassungserhöhung.

## 2.4.0 — ReMASTER: Lagebild 3.0, Piktogramme, gerade Kabel, Bento-Postfach (30.10.2026)

**Warum.** Nutzerkritik nach Lagebild 2.0: „Icon in einem Textfield", „Kästen sehen scheiße aus",
„eckige Kabel find ich nicht gut", „kein Durchhang, einfach natürlich", „Zonen klar und verständlich",
„keine Dauerbeschallung, nur bei Interaktion", „Postfach modern wie das Dashboard", „Ö/Ä/Ü nirgends
fehlen", „POSTFACH wird abgeschnitten". Vertrag: Architektur § 20, Design § 37.

**Umfang.**

- Knoten kartenlos: Piktogramm 40/32/28 px + Beschriftung mittig darunter (Name 12,5 / Rolle 11 /
  Adresse 11 px), Halo, Block gegenskaliert; Auswahl als Ring; keine Platte/Kachel.
- Gerätereihe: 11 neue SVG-Zeichen in einem Raster (24, Standlinie, Strich 2/2,5 px); UI.geraetebild
  mit {px}; .gb-tupfer für Ports.
- Kabel: direkte Gerade Port→Port, bei Blockade EIN weicher Elbow (Radius 12); Paket/Ping auf der Route.
- Zonen: glatte Hülle über Knoten-Boxen + 12 px, Router als Anker, /30-Kapsel, Chip außerhalb.
- Effekte: Ambient-Layer je Theme (36 s) + Interaktionseffekte nur bei Hover/Klick/Auswahl/Prozess;
  dekorative Strahlen (Kopfzeile, Auftragsband, Dock-Kopf) entfernt.
- Postfach: Bento-Datenpanel (CSS-only in spiel.css) + Kacheln Dauer/Form und Ziele im DOM.
- Leiste: Knopf 56 → 80 px, Leiste 88 px, Ellipsen-Schutz, < 900 px nur Symbole (0 Überläufe).
- Umlaute: 8 Quelltextstellen korrigiert, 27 line-height-Headroom-Regeln, Werkzeug tools/umlaute.py.
- Gesten: Links-Ziehen = Ansicht verschieben, Shift+Ziehen = Auswahlrahmen, Shift+Klick = umschalten;
  Hilfetexte angepasst.

**Handwerk.** Zeilenenden LF erhalten. Konzeptbretter/Messungen (nicht versioniert):
Nachweise/Prototypen-Runde3/. Tests 873/873, Klassengleichheit 0, ethos GRUEN nach R9-Bereinigung.
Kein Push, keine Fassungserhöhung.

## 2.4.0 — ReMASTER: die Labor-Fläche neu gezeichnet (30.10.2026)

**Warum.** Nutzerbefund: „Es ist hässloch blockig und die daten werden fehlerhaft dargestellt." Drei
harte Datenfehler zuerst belegt (Zonen-CIDR war per CSS immer ausgeblendet, Portnamen ebenfalls, und
Port-/Statussymbole lagen unter den Gerätekarten), dazu blockige 168 × 112-Karten, Kabel ohne Anker,
Textüberlauf, Router in jeder Zone, Minimap über Geräten (Befunde B1–B10). Vertrag: Architektur § 19,
Arbeitsfassung docs/entwicklung/Entwurf – Lagebild 2.0 (Gestaltungsvertrag).md.

**Umfang.**

- Knoten: 160 × 76 (schmal 118 × 64), Icon-Platte + Name (12,5 px) + Rolle + Adresse (11 px), „+N" als
  eigene Marke, deterministisch gemessene Textbreiten — nie über den Rahmen.
- Kanten: orthogonal mit 6-px-Rundung, Ray-Box-Anker am Kartenrand, Port-LED auf der Rahmenlinie,
  Portnamen ab Zoom 0,9 (Kollisionsliste), Trunk als zwei parallele Haarlinien; Stecker und
  Status-Dreiecke entfallen.
- Zonen: weiche Catmull-Rom-Inseln über die Karten-Rechtecke (+30/+26), Router/Firewall als Anker mit
  „GW ip" im Chip, /30 als Kapsel; CIDR-Chip unten links, nie ausgeblendet.
- Zoom: Gegen-Skalierung s ≤ 1,12; Klassen wenig-text/klein/sehr-klein (0,8/0,7/0,4).
- Legende mit drei echten Linienmustern; Minimap 148 × 92 mit sichtbarem Sichtrahmen, reserviert beim
  Einpassen ihre Breite.
- Neu: src/stil/zz-lagebild.css (Basis mit Fallback-Tokens); fünf Theme-Dateien mit je 19 --lage-\*-Tokens
  und Materialregeln (Nordlicht Eis/Aurora, Messing Plakette/Haarlinien, Papier Tinte/Riso,
  Pulsar Neon/Glow, Keramik Stein/matt).

**Handwerk.** Zeilenenden LF erhalten. Vorher/Nachher-Bilder je Theme unter Nachweise/Lagebild-QA/
(nicht versioniert). Vertrag in Architektur § 19, Stand in Design – Spielspaß 2.0 § 36. Keine
Fassungsnummer erhöht, kein Push, kein Release.

## 2.3.0 — POLARIS: Themes, Long-Session-Licht, Lagebild-Topologie (30.10.2026, Nachtrag)

- **Fünf Themes** zusätzlich zu POLARIS/Hell: Nordlicht, Messing, Papier, Pulsar, Keramik
  (`src/stil/zzz-thema-*.css`, Auswahl in Einstellungen → Darstellung → Theme). Jedes Theme
  bringt eigene Farben, Typografie, Radien, Schatten und Flächenbehandlung mit; Vertrag in
  `docs/entwicklung/Themes-Vertrag.md`, Architektur § 18.16.
- **Long-Session-Palette:** Tiefen angehoben (`--bg #15181F`, Panels `#1D212A…#2C313E`), `--ink`
  weicher, kleine Labels heller, leise Farbnebel und Panel-Tints; Kontrast Fließtext 17,7:1 → 15,1:1,
  `--faint` 5,5:1 → 6,1:1.
- **Lagebild im Hub:** echte Mini-Topologie aus `UI.labor.netz` (Schichten Internet/Router/Switch/
  Hosts, Kanten mit Linkstatus, Zähler, Klick ins Labor, Leer- und Dichtemodus) statt statischer Grafik.
- **Qualitätskontrolle Sandbox:** keine leeren Zonen-Pillen mehr, Zonen nur noch als leise Fläche,
  Portnamen erst beim Kabel-Hover, Statusleuchten der Kabelstecker auf neutrale Gehäuse reduziert,
  Zonen-Labels auch bei wenig Platz aus.
- **Ethos:** Theme-Dateien von R4/R6/R8/R9/R10 ausgenommen (dokumentiert in `tools/ethos.py`);
  R1/R2/R3/R5/R7/R11 gelten weiter.

## 2.3.0 — POLARIS: neue Gestaltung, Patchkabel, Bewegung (29.10.2026)

**Warum.** Die A-Richtung (Matrix-Elegant) war dem Nutzer zu nah am Alten, zu blockig, die Farben
stumpf. POLARIS ist der dritte Entwurf: geschichtete Neutraltöne, vier semantische Signalfarben,
weiche Tiefe statt harter Flächen, technische Patchkabel. Vertrag: `docs/Architektur.md` § 18.15.

**Umfang.**

- Tokens in `basis.css`: Grund `#0B0C0F`, Paneele `#14161B/#191C22/#1F232B`, Haarlinien 8/16 %,
  Minze `#7DF3C0` (Handlung), Iris `#9C8CFF` (Wissen), Amber `#FFC46B` (Geld), Koralle `#FF8A7A`
  (Störung); Radien 14/10/6; weiche Elevation; helle Ableitung mitgeführt.
- Shell: Kopf 60 px mit Markenblock, Werte als Mono-Chips; Leiste 76 px mit runden Knöpfen;
  Statusfuß 34 px als Ticker mit Live-Punkt, Ansicht und **Ebene** (Bus „ebene").
- Hub: editoriale Fläche (Overline „// HEUTE", Datum 34–44 px, Auftragskarte mit semantischer Kante
  und Lichtkante, Kacheln als 3-Spalten-Panel-Raster, Feierabend-Panel in Iris).
- Labor: Geräte-Karten mit Radius 10 und Schatten nur bei Hover/Auswahl; **Kabel sind Patchkabel**
  (Mantel 8 px, Seele 3,2 px, RJ45-Stecker 18 × 10 an beiden Enden, leichter Durchhang als
  Quadratik); Status-Symbole näher an den Karten; Legende/Hinweis als Glas-Pille in Mono.
- Bewegung: ruhige Reveals (6 px, 240 ms), Hover-Lift 1–2 px, Lichtschein am Hauptknopf, fließende
  Punkte nur am gestörten Kabel; reduzierte Bewegung zentral in `basis.css`.
- Neu: `src/stil/zz-polaris.css` (lädt zuletzt, Overrides ohne `!important`).

**Handwerk.** Zeilenenden LF erhalten. `tools/klassen.py`: 0 Klassen ohne CSS-Regel (neu:
`fuss-live`, `fuss-punkt`, `fuss-ebene`, `lg-getrennt`). `tools/ethos.py`: R2 23 → 15,
R4 128 → 109 (besser), R10 0; Stand in `tests/stil-stand.json` auf die POLARIS-Messung gezogen.
Kontrast: `--faint` dunkel war 3,99:1 und wurde auf `#848981` (5,47/5,06/4,78) gehoben;
alle Text-Tokens ≥ 4,5:1 in beiden Schemata. Dauer-Tokens unverändert 80/160/240/320 ms.

**Gemessen (29.10.2026, diese Sitzung).**

- Tests: **873/873 grün** über `sh tools/test.sh` (103 Testdateien, 95 Module, 0 übersprungen).
- Rauchtest: **45/45 grün** (14 Ansichten × 3 Breiten + Erstabnahme mit echter Maus).
- Einzeldatei: `Netzwerk-Labor.html` = `docs/index.html`, 0 Außenverweise, SHA256 im Stand.
- Fassung: 2.3.0 (`VERSION_CODE = 20300`); Windows-Bau über `cargo build --release --features custom-protocol`.

**Nachtrag (gleicher Tag): Struktur statt nur Farbe.** Nach der Rückmeldung „sieht nicht ansatzweise so aus"
wurde der Labor-Editor auch strukturell umgebaut:

- Geräte-Karten 168 × 112 (schmal < 900 px: 116 × 80) mit größerem Symbol, Name/IP im Karteninneren,
  Trefferfläche wächst mit; `einpassen()` hat größere Ränder (112/96) und einen `ResizeObserver`
  (klappt die Begrüßung zu, öffnet das Dock, wird neu eingepasst).
- Auftragsband als Paneel: Kicker, Titel 28 px, Meta-Chips, Knöpfe rechts; schmal flach (Titel 20 px, Kicker aus).
- Inspektor als rechtes Paneel mit Kopf, Reiterzeile (Übersicht/Ports/VLAN) und Abschnitts-Trennern;
  auf breiten Ansichten wird beim Laden das erste Infrastruktur-Gerät vorausgewählt (kein Leerzustand).
- „// LAGEBILD"-Kopf über der Zeichenfläche; Legende/Hinweis/Zoom als Glas-Pillen.
- Schmale Breiten (≤ 900 px): Werkzeugleiste weg, Band flach, Begrüßung im Fluss – sonst schob das Band
  die Fläche unter die Falz (Ursache des 720-px-Rauchtestfehlers, behoben).
  Gemessen: Tests 873/873, Rauchtest 45/45, ethos GRÜN (R2 23→15, R4 128→109, R9 6→3; R10 durch die
  Kaskaden-Overrides 0→4, im Stand eingefroren).

## 2.2.0 — Frontend-Redesign „Matrix-Elegant" (A) (29.10.2026)

**Warum.** Der Nutzer hat ein komplettes Redesign des Frontends beauftragt: **Optik + Shell neu,
Bedienlogik und Ansichten bleiben.** Drei Bild-Vorlagen lagen vor (A „Matrix-Elegant",
B „Holo-Suite", C „Neon-Blueprint"); **A ist die Basis.** Der Vertrag steht in
[`Architektur.md`](Architektur.md) § 18 (Tokens dunkel und hell, Typo-Skala, Shell-Maße,
Komponenten, Zuordnung zu den Dateien, Teststrategie).

**Umfang.** Farbtokens (dunkel `#04070A`/`#08100C`, Emerald `#30E58B` als Handlungsfarbe,
Haarlinien, 24-px-Punktraster) und eine abgeleitete helle Fassung; Typo-Skala mit acht Stufen
(11 · 12,5 · 14 · 16 · 20 · 28 · 34 · 44 px, funktionale Labels ≥ 11 px); Shell mit Kopfzeile
**56 px**, linker Leiste **88 px** und Statusfuß **28 px**; Komponenten (Chip, Karte, Knopf,
Hauptknopf mit Glow, Reiter, Leistenweg, Warnzeile, Statuspunkt); Hub „Heute" und Labor-Chrome;
alle übrigen Ansichten und Werkzeuge über Tokens. Die Altlast-Literale aus v2.1.0
(Radien 6/10/14/18 px, Abstände 5/6/10/14/22 px) sind auf die Skalen gezogen.

**Gemessen** (alle Zahlen aus [`STAND.md`](STAND.md), erzeugt von `tools/stand.py`):

| Feld                         | Wert                                                                                          |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| Fassung / Android-Bauzählung | **2.2.0** / `VERSION_CODE = 20201`                                                            |
| Baukennung                   | `02885212`                                                                                    |
| Tests                        | **873/873 grün, 0 übersprungen** (103 Testdateien, 95 headless Module)                        |
| Rauchtest (echte Maus, Edge) | **45/45 grün** (15 Prüfungen × 3 Breiten)                                                     |
| Stil-Gate `ethos.py`         | **GRÜN**; R2 113→**23**, R4 514→**128**, R10 **0**; Stand neu eingefroren                     |
| Klassen ↔ CSS                | **0 Klassen ohne CSS-Regel**                                                                  |
| Simulation                   | **unverändert** gegenüber `tests/sim-stand.json`                                              |
| Einzeldatei                  | **3.163.368 B**, SHA256 `3BFE278C…3A4C94`, 0 Außenverweise, byte-gleich mit `docs/index.html` |
| Windows-Programm             | `shell/src-tauri/target/release/netzwerk-labor.exe`, ProductVersion **2.2.0**, 8.821.760 B    |
| Doku                         | 50 Dokumente, `stand.py --pruefen` und `seite.py --pruefen` grün                              |

**Nebenfund und behoben (blockierend).** `tools/einfach.py` setzte den Lizenzblock am **ersten**
`</body>` ein. Der App-Code enthält in `H.seite` selbst ein simuliertes HTML-Dokument als String —
der Block landete dadurch **mitten im JavaScript**, die Einzeldatei war **seit v2.1.0 nicht
lauffähig** (`SyntaxError: Unexpected end of input`, `#app` blieb leer). Jetzt wird er nach dem
letzten `</script>` eingefügt; `--pruefen` erkennt die falsche Lage.

**Bewusst nicht abgeschwächt.** Die Stil-Tests bleiben in Kraft und wurden auf das neue System
gezogen; Verhaltenstests sind unangetastet (873/873). Der Anteil alter Literale sinkt, statt still
eingefroren zu werden.

**Offen.** Regel **R12** („höchstens 6 Bedienelemente je Ansicht") ist ein **Altbefund**: sie wurde
nie gemessen und ist in Labor/Training/Wiki/Lernstand/Heute überschritten (gemessen mit `--dom`).
Der Stand führt sie weiter als „nicht gemessen" — Entscheidung des Nutzers: einfrieren oder
Oberfläche reduzieren. Das Programm wurde **nicht** nach `Programm/` kopiert, **nicht gepusht** und
**nicht veröffentlicht**.

## 2.1.0 — Wahrheit, Korrektheit, Inhalte (S1–S8) (26.–29.10.2026)

**Warum.** 2.1 ist die Runde vor 3.0: Wahrheit, Korrektheit, Prüfungsnähe, Inhaltsdichte.
Diese Sitzung lief als ausdrücklich freigegebener Agenten-Schwarm (ein Schreiber je Datei);
hier steht nur, was **gemessen** ist. **Fassung 2.1.0 ist gezogen** (`tools/fassung-ziehen.py --neu 2.1.0`,
Trockenlauf 0 Fehler, dann `--setzen`; `VERSION_CODE` in `android/bauen.py` von Hand auf **20101**).
Alle Zahlen unten stammen aus [`STAND.md`](STAND.md), gemessen am 29.10.2026 — nichts geschätzt.

### S3–S8 — Inhalte, Hilfen, Fertigkeiten, Volumen (Endstand, gemessen)

**Endstand vom 29.10.2026.** Jede Zahl stammt aus [`STAND.md`](STAND.md), erzeugt von
`tools/stand.py` aus einem echten Testlauf — **nicht geschätzt, nicht aus alten Fassungen
abgeschrieben**. Die Runden S3–S8 sind abgeschlossen; ihre Verträge stehen in
[`Architektur.md`](Architektur.md) § 17.

| Feld                          | Wert                                                                                    | Quelle (gemessen)                     |
| ----------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------- |
| Tests                         | **873/873 grün, 0 übersprungen, Exit 0**                                                | `python tools/stand.py` (echter Lauf) |
| Testdateien / headless Module | **103 / 95**                                                                            | `docs/STAND.md`                       |
| Bau-Module                    | **133** (davon 95 headless)                                                             | `python bauen.py --liste`             |
| `src/`                        | **132 Dateien / 32.571 Zeilen**                                                         | `docs/STAND.md`                       |
| Inhalte                       | **76 Tickets, 150 Minis, 55 Injektoren, 52 Trainings, 37 Wiki-Seiten, 30 Fertigkeiten** | `docs/STAND.md`                       |
| Einzeldatei                   | **3.159.586 Bytes**, SHA256 `53C71182…F33D98D`, byte-gleich, Lizenzblock enthalten      | `docs/STAND.md`                       |
| Doku-Seiten                   | **50** (49 Dokumente + Übersicht)                                                       | `docs/STAND.md`                       |
| Fassung / Baukennung          | **2.1.0 / `32f07b3d`**                                                                  | `docs/index.html`                     |

Die Inhalte dieser Runden (Verträge: [`Architektur.md`](Architektur.md) § 17):
**S3** Generator/Prüfung/Abnahme · **S4** Hilfeleiter und Doku-Ziele · **S5** Lehrtexte,
Fragen, Dichte · **S6** die drei neuen Fertigkeiten IPv6, WLAN, Betrieb (append-only) ·
**S7** Volumen · **S8** dieser Fassungszug. Jede Runde trägt ihre gemessenen Zahlen hier
nach; **historische Abschnitte** älterer Fassungen bleiben unverändert.

> **Warum die Zahlen stimmen:** Sie stehen in einer Datei, die ein Werkzeug bei jedem Lauf
> neu erzeugt (`docs/STAND.md`), und `python tools/stand.py --pruefen` meldet jede Abweichung
> mit Exit 1. Eine getippte Testzahl wäre genau der Fehler, den 2.1 S1 abgeschafft hat.

### S1 — eine Zahlenquelle statt fünf Zahlenständen

- **Neu `tools/stand.py`** (Vertrag: [`Architektur.md`](Architektur.md) § 16.1): misst bei
  jedem Lauf den **echten** Testlauf (`node tests/run.js`, inklusive „davon N übersprungen"
  und Exit-Code), die Modulliste des Baus (`python bauen.py --liste`), Dateien und Zeilen
  unter `src/`, beide Einzeldateien (Bytes, SHA256, Byte-Gleichheit), den geladenen
  Datenbestand (Tickets, Minis, Injektoren, Trainings, Wiki-Seiten, Fertigkeiten), die
  Doku-Seiten und alle relativen Verweise. Es erzeugt [`STAND.md`](STAND.md) und den
  markierten Block in [`../README.md`](../README.md); `--pruefen` endet mit Exit 1 und der
  betroffenen Zeile, sobald Dokument und Messung auseinanderlaufen.
- **Alte Zahlen abgelöst:** 251/251, 434, 707, 768 und 213, „107 Module", „20.706 Zeilen",
  „2.269.597 Bytes" und „35 Testdateien" standen **gleichzeitig** im Repo. README, Liesmich,
  AGENTS, Bauen, Mitmachen, SITZUNGSABSCHLUSS und INHALT nennen Zahlen nur noch über
  `STAND.md`; der Prüfmodus verbietet die alten Angaben in `README.md` ausdrücklich.
- **Falsche Systemaussagen belegt korrigiert:** Die Doku **wird** seit 07.10.2026 als HTML
  unter `/doku/` ausgeliefert (README und SITZUNGSABSCHLUSS behaupteten das Gegenteil);
  `seite.yml` liefert `docs/index.html`, `docs/bilder/` **und** `docs/doku/`;
  `tools/seite-pruefen.py` verglich die beiden Einzeldateien **nie** — das tut jetzt
  `stand.py` über den SHA256; die `.exe` baut der Release-Ablauf, und in keinem Release
  liegt eine APK.
- **CHANGELOG 2.0.5 nachgetragen** — Tag und Release existierten, der Abschnitt fehlte;
  historische Abschnitte blieben unverändert und wurden nicht rückdatiert.
- **Tote relative Verweise: 0.** 16 echte tote Verweise behoben (12 in
  `docs/entwicklung/Übergabe – Stand 09.10.2026.md`, 4 auf `Nachweise/` → jetzt Text mit
  „liegt nicht im Repo"). Die 17. Fundstelle des C-Berichts ist ein Falschtreffer im
  Fließtext (`Spiel.vorlagen[name](z, {kunde})`), kein Verweis. **Damals gemessen (S1): 210
  relative Verweise in 78 Markdown-Dateien, 0 tot** — Endstand nach S3–S8: 258 in 85 Dateien,
  0 tot (Tabelle oben). Nebenbei belegt: das alte
  `tools/repo-verweise-flicken.py` sah wegen git-quotierter Umlaut-Pfade nur **42 von 78**
  Dateien.
- **Doku-Index kuratiert:** `tools/seite.py` schneidet den Obsidian-YAML-Kopf ab (er wurde
  vorher als Text ausgeliefert) und liest `beschreibung:` aus dem Front-Matter; **keine
  Karte** des Index ist noch leer (vorher 15 mit „---."). `--pruefen` verlangt nur
  `docs/doku/` (versioniert); `_site/` ist Auslieferung (gitignoriert) und darf fehlen.
- **CI:** `pruefen.yml` prüft zusätzlich `python tools/stand.py --pruefen` und die
  Doku-Frische (`python tools/seite.py` + `git diff --exit-code docs/doku`).
- **Bilder:** README und `docs/bilder/HERKUNFT.md` kennzeichnen alle Aufnahmen als Fassung
  **1.1.0**; ohne Browser wurden **keine** neuen Bilder erzeugt (ausdrücklich: nicht geprüft).

### S2 — Korrektheit (Track B)

- **Skip-Gate** (`tests/run.js`, Architektur § 16.2): Ein Test ohne eine einzige Zusicherung
  gilt als **übersprungen**; der Lauf endet dann mit **Exit 1** und nennt die Namen. Die
  Bilanzzeile bleibt im Text.
- **TTL und Probe-Art je Betriebssystem** (`src/sim/l3.js`, `src/sim/aufrufe.js`):
  Windows-Ziele 128, Linux-Ziele (Server/NAS) 64; Linux-Traceroute als UDP-Probe. Die
  Begründung des Owners **wörtlich**: „TTL-Startwerte je OS (Server/NAS Linux 64 statt 128)
  und Linux-Traceroute als UDP-Probe ändern das eingedampfte Ereignisbild des Referenzstands
  nicht (TTL-Werte/Probe-Art werden dort nicht erfasst); Referenz bewusst neu erzeugt,
  byte-identisch. Verhalten durch neue Tests belegt (Ping-TTL 64/128, UDP- vs. ICMP-Proben)."
- **Inhalte und Befundtexte:** `src/daten/wiki.js` und `src/daten/lehrtexte.js` korrigiert
  (Befunde F1–F7), neue Inhaltsprüfung in `tests/inhalt-korrektheit.test.js`.
- **Referenzstand:** `tests/sim-stand.json` ist **unverändert** (gemessen: `git status`
  meldet die Datei nicht) — die bewusste Neuerzeugung war byte-identisch.

### Gates (29.10.2026, Endstand)

| Gate        | Befehl                                                     | Ergebnis                                                                                            |
| ----------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| G1 Tests    | `node tests/run.js`                                        | **873/873 grün, 0 übersprungen, Exit 0** (103 Testdateien, 95 Module)                               |
| G2 Zahlen   | `python tools/stand.py --pruefen`                          | **Exit 0**: `STAND.md` und README-Block stimmen mit der Messung                                     |
| G7 Doku     | `python tools/seite.py --pruefen`                          | **Exit 0**: 49 Dokumente, 50 HTML-Seiten, 0 tote Verweise                                           |
| Frische     | `python tools/seite.py` + `git diff --exit-code docs/doku` | leer nach dem Bau                                                                                   |
| Fassung     | `python tools/fassung-ziehen.py --pruefen`                 | **Exit 0**: alle Fassungsstellen konsistent mit 2.1.0                                               |
| Bau         | `python bauen.py`                                          | 133 Module, Version 2.1.0                                                                           |
| Einzeldatei | `docs/index.html` = `Netzwerk-Labor.html`                  | **3.159.586 B**, SHA256 `53C71182…F33D98D`, byte-gleich, **Lizenzblock enthalten**, 0 Außenverweise |

**Nicht geprüft:** Browser, Android-Gerät und Windows-`.exe` — die Gates G5/G6
(Abnahme, Start im echten Browser) brauchen einen Browser und liefen in dieser Sitzung nicht.

---

## 2.0.5 — Auftragstexte als Störungsberichte (09.10.2026)

> **Dieser Abschnitt wurde am 26.10.2026 nachgetragen** (2.1 S1, „Wahrheit und Messbasis"):
> Tag und Release `v2.0.5` gab es, der CHANGELOG-Abschnitt fehlte. Die Zahlen hier sind
> nachgemessen, soweit die Fassung im Repo noch messbar ist. **Historische Abschnitte wurden
> nicht verändert und nicht rückdatiert.**

**Warum diese Fassung.** Die Auftragstexte meldeten einen _Zustand_ („Kasse ohne Netz") statt
einer _Störung aus Kundensicht_. Diese Fassung schreibt die Ticket-, Mail- und Rückmeldungstexte
neu und macht den Stil **messbar**, damit er nicht wieder zerfällt.

**Geändert** (gezählt aus `git diff --stat v2.0.4..v2.0.5`, am 26.10.2026):

- **33 Dateien, +1.065/−399 Zeilen** in drei Commits (`376ab83`, `0a37dbc`, `a92b95f`).
- **Auftragstexte neu geschrieben:** `src/daten/tickets-1-2.js`, `src/daten/tickets-3-5.js`,
  `src/daten/tickets-hotline.js`, `src/daten/tickets-sicherheit.js`, `src/daten/tickets-terminal.js`
  — aus Zustandsmeldungen werden Störungsberichte.
- **Stilfaden als Vertrag:** `docs/entwicklung/Stilfaden – Auftragstexte.md` (neu, 101 Zeilen).
- **Messbares Tor:** `tools/texte-messen.js` (neu, 201 Zeilen) prüft die Textregeln; der Test
  `tests/ui-spiel-ergebnis.test.js` wächst um 112 Zeilen.
- **Fassung gezogen:** `bauen.py`, `android/bauen.py`, `shell/src-tauri/Cargo.toml`,
  `shell/src-tauri/Cargo.lock`, `shell/src-tauri/tauri.conf.json`,
  `android/huelle/AndroidManifest.xml`, `.github/workflows/release.yml`; `docs/doku/` neu erzeugt.

**Nachgemessene Kennwerte dieser Fassung** (26.10.2026, im Repo messbar):

- Tag `v2.0.5`: **09.10.2026, 22:59:52 +0200** (`git for-each-ref`).
- Einzeldatei dieser Fassung: **2.909.678 Bytes**, SHA256 `BD3EA26E…72EE82D`;
  `docs/index.html` und `Netzwerk-Labor.html` sind **byte-gleich** (beide unverändert im Baum).
- **Nicht gemessen:** die Testzahl des Laufs vom 09.10.2026 — sie ist nach den Änderungen dieser
  Sitzung nicht mehr reproduzierbar — und der Release-Text (laut älterer API-Abfrage nur ein
  Compare-Link; in dieser Sitzung nicht erneut abgerufen). Der heutige Stand steht in
  [`STAND.md`](STAND.md).

---

## 2.0.4 — Überlappung und verschiebbare Dialoge (09.10.2026)

**Warum diese Fassung.** Zwei Befunde des **Nutzers**, beide mit Bild gemeldet: „Tools überlappen Text" und
„Fenster wie der Auftragsdialog sollten verschiebbar sein". **`v2.0.0` bis `v2.0.3` bleiben unverändert
stehen** (kein `--force`).

### Behoben

- **„Tools überlappen Text".** Die „1", die zwischen den Werkzeugen und dem Ebenen-Knopf hervorschien, war die
  **„1" aus dem Mappen-Reiter „Ziele 0/1"**. Ursache (gemessen): `.lb-leiste-oben` y=121 h=48 **z-index 20**,
  `.am-reiter` y=120 h=37 in `.am-mappe` mit **z-index 30** — die Mappe steckt aber **in** `.lb-auftrag`
  (z-index 10) und erzeugt damit einen **eigenen Stapelkontext**, aus dem ihre 30 nicht herauskommen; sie malt
  also **unter** der Leiste, und durch deren Lücken schien der Text durch. **Bei allen 25 geprüften Breiten
  von 640 bis 1600 px** (40er-Schritte), nicht nur bei schmalem Fenster.
  **Reparatur:** `src/ui/editor.js` misst die Leistenhöhe und stellt sie als `--leiste-h` bereit
  (ResizeObserver, weil die Knöpfe bei grober Zeigereingabe 44 statt 48 px hoch sind; `:114-119`);
  `src/stil/spiel.css` gibt der Mappe `--am-kopfraum = calc(var(--leiste-h, 48px) + 13px)` als `padding-top`
  (`:31-41`). **Nachher gemessen:** Reiter **y=187**, Leiste y=121–169 — kein Schnitt; Durchlauf über alle
  25 Breiten: **0 Auffälligkeiten** (vorher **25/25**). Bilder vorher/nachher und die Messkripte liegen in
  `Nachweise/Ueberlappung/` (**nicht im Git** — Ablageort, kein Verweis).
  Neu: `tests/ui-leiste-ueberlappung.test.js` (**4 Fälle**) — Verdrahtung, **Rechnung** (Kopfraum ≥
  Leistenoberkante + 44 + 8 − 5), Messung statt Schätzung, Gegenprobe. **Ehrlich:** der geometrische Beweis
  bleibt die **Messung**; ein Test kann kein Layout rechnen.

### Neu

- **Dialoge sind verschiebbar.** Ziehen am `.dialog-kopf` (Maus, Finger, Stift), geklemmt auf 12 px im
  Fenster, jeder Dialog startet wieder **mittig**, der Schließknopf ist ausgenommen (`src/ui/app.js`,
  `src/stil/rahmen.css`). **Der Drag-Test ist ein Entwurf außerhalb der Suite**
  (`Nachweise/ui-dialog-ziehen.entwurf.js`, **nicht im Git**) — also **nicht** „getestet": die Geste ist im
  Browser ausprobiert, aber **nicht** in den Prüflauf aufgenommen.

### Prüfstand

| Prüfung                                                           | Ergebnis                                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sh tools/test.sh --rauch`                                        | **Exit 0**; **768/768 grün**, 87 Testdateien, 92 Module, **0 übersprungen** (selbst gemessen)                                                                                                                                                                                            |
| Rauchtest                                                         | **45/45** (Lead)                                                                                                                                                                                                                                                                         |
| `tools/ethos.py` · `tools/klassen.py` · `node tools/sim-stand.js` | **GRUEN**, **R4 wieder 514** · **0** · Simulation **unverändert** (ethos selbst nachgemessen)                                                                                                                                                                                            |
| R12 im echten Browser                                             | `Klasse` **6/6**, `Auftrag` **3/3** (Lead)                                                                                                                                                                                                                                               |
| `python bauen.py`                                                 | **129 Module, 2300 KB**, Version **2.0.4**; `VERSION_CODE` **20005** (Lead)                                                                                                                                                                                                              |
| Fassung                                                           | **2.0.4** in `web/index.html`, `docs/index.html`, `Netzwerk-Labor.html`, `android/bau/assets/index.html` (selbst geprüft)                                                                                                                                                                |
| Einzeldatei `docs/index.html` = `Netzwerk-Labor.html`             | **2.893.778 B**, SHA256 `C3D3835B4BA4C3ED47DF8B6EBB460F992E872A3E02F5A9CE7631C27CA23C4088`, byte-gleich, **0 Außenverweise** (selbst gemessen)                                                                                                                                           |
| Android-APK 2.0.4                                                 | **1.185.308 B**, Signatur gültig — **ohne Prüfsumme**, sie ist **nicht reproduzierbar** (selbst gemessen)                                                                                                                                                                                |
| Online (GitHub-API und Abruf, selbst gemessen)                    | Tag **`v2.0.4`** gesetzt; Release `v2.0.4` (09.10.2026, 19:56 UTC) mit **zwei** Anhängen (Browser-ZIP, `.html`; die `.exe` kam bei 2.0.2 und 2.0.3 jeweils nach), **keine APK**; die **Live-Seite liefert 2.0.4** und ist **byte-gleich** zum lokalen Bau (2.893.778 B, `C3D3835B…4088`) |

### Fehler auf dem Weg (ehrlich)

- **Das Tor hat angeschlagen — und das war gut.** Die erste Fassung schrieb die Rechnung direkt ins
  `padding`; `python tools/ethos.py` meldete **`R4 Abstand nur aus der Skala: 514 → 516 (+2)`**, weil `48px`
  und `13px` außerhalb der Skala liegen. Die Rechnung steht jetzt als **Custom Property**; die **8 px**
  sichtbarer Abstand liegen **auf** der Skala. Endstand: **R4 = 514**, GRÜN (selbst nachgemessen).
- **Die drei Rechenfehler aus 2.0.3 bleiben unverändert gültig** (die zwei Vertragsfehler und die falsche
  R12-Grenze) — **nichts daran ist überholt**.

### Nicht geprüft (ehrlich)

- **Der Drag-Test läuft nicht im Prüflauf** (Entwurf in `Nachweise/`), und **kein Bildschirmfoto** dieser
  Fassung liegt im Git; die Überlappungsbilder liegen in `Nachweise/Ueberlappung/`.
- **Kein echtes Gerät** (Finger, Stift) für das Ziehen: die pointer-Events sind über den Code und den
  Browser belegt, nicht an einem Touchgerät gemessen.
- **Der CI-Lauf für `v2.0.4` ist nicht abgewartet:** das Release hatte beim Messen **zwei** Anhänge, und die
  **APK** fehlt weiterhin (die zwei Repository-Secrets).

---

## 2.0.3 — Der Hilfecode (09.10.2026)

**Warum diese Fassung.** Der letzte offene Punkt aus **Säule 5** des
[Konzepts 3.0](<entwicklung/Konzept – 3.0.md>) war die Rückmeldung „**wer hängt wo**" — **ohne** Bewertung.
2.0.3 baut den Weg **A**: einen Hilfecode, der ohne Server, ohne Konto und ohne Netz auskommt.
**`v2.0.0`, `v2.0.1` und `v2.0.2` bleiben unverändert stehen** (kein `--force`).

### Neu

- **Hilfecode `H-XXXX-XX`** — **9 Zeichen**: 4 Nutzzeichen + 2 Prüfzeichen, **20 Nutzbit** für
  `sitzung · platz · schritt · offen`. `Spiel.klassenraum.hilfeCode(inst)` (`src/spiel/klassenraum.js:260`)
  und `hilfeLesen(code)` (`:282`), Vertrag in [`Architektur.md`](Architektur.md) § 12.4.
  **Kein Personenbezug, keine Bewertung:** am Eingangsobjekt gesetzte `name`-, `note`-, `rang`- und
  `punkte`-Felder ändern den Code **nicht**. Ein Auftrag ohne Ziele bekommt eine ehrliche Absage statt eines
  Codes, ein Auftrag mit mehr als 31 Zielen wird als `fassung`-Fehler abgewiesen (`:270`, `:274`).
- **Ein Knopf in der Auftragsmappe des Labors: „Ich hänge".** Er **zeigt den Hilfecode im Knopf** und kopiert
  ihn beim Klick (`src/ui/klassenraum.js:389-400`); ohne offenen Auftrag sagt er ehrlich ab. Er sitzt
  **nicht** in der Azubi-Ansicht „Auftrag" — die bleibt bei **3** Bedienelementen (siehe „Fehler auf dem Weg").
- **Die Lehrkraft liest den Code in ihrer bestehenden Block-Ausgabe** als Klartext: „Platz 7 hängt: 0 von 3
  Zielen erfüllt" — **kein neues Feld, kein neues Bedienelement**.

### Prüfstand

| Prüfung                                                           | Ergebnis                                                                                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node tests/run.js`                                               | **761/761 grün**, 85 Testdateien, 92 Module, **0 übersprungen**, Exit 0 (selbst gemessen)                                                         |
| Hilfecode-Round-Trip                                              | **1.015.808** gültige Nutzlasten, **0** Abweichungen; **32.768/32.768** `sitzung = 0` → `{fehler:"fassung"}`; **86/86** Tippfehler erkannt (Lead) |
| `name` · `note` · `rang` · `punkte` am Eingangsobjekt             | ändern den Code **nicht** (Lead)                                                                                                                  |
| Fassung                                                           | **2.0.3** in `web/index.html`, `docs/index.html`, `Netzwerk-Labor.html`, `android/bau/assets/index.html` (selbst geprüft)                         |
| Einzeldatei `docs/index.html` = `Netzwerk-Labor.html`             | **2.887.206 B**, SHA256 `07752AF4220453A327FED13D9CCE39861BD97D6A5AA0FE0B33DCEA4CB711E99B`, byte-gleich, **0 Außenverweise** (selbst gemessen)    |
| Rauchtest · R12 im echten Browser                                 | **45/45** · `Klasse` **6/6**, `Auftrag` **3/3**, drei Breiten, vier Gegenproben (Lead)                                                            |
| `tools/klassen.py` · `tools/ethos.py` · `node tools/sim-stand.js` | **0** · **GRUEN** · Simulation **unverändert** (Lead)                                                                                             |
| Online (GitHub-API, selbst gemessen)                              | Tags bis **`v2.0.2`**; **`v2.0.3` ist noch nicht getaggt**, und die Live-Seite liefert noch den **2.0.2**-Bau (2.874.964 B, `E913A613…`)          |

### Fehler auf dem Weg (ehrlich)

- **Zwei Fehler im eigenen Vertrag**, gefunden von `klassenraum-karriere` und in
  [`Architektur.md`](Architektur.md) § 12.4 als **Korrekturen der Leitung** stehen gelassen: die Bit-Rechnung
  nannte „30 Bit / reserviert 10" statt **20 Bit**, und die Zeichenlänge **10 statt 9**.
- **Eine falsche R12-Grenze.** Die Leitung hatte für die Azubi-Ansicht **6** vorgegeben — Spezifikation
  `B § 2.2` und `R12_GRENZEN` in `tools/ethos.py` sagen **3** (selbst nachgesehen:
  `R12_GRENZEN = {"mitarbeit": 3}`). Der Einbau stand damit bei **5 von 3 → Verstoß**. **Die Browser-Messung
  hat es gefunden, bevor es in die Auslieferung ging**; danach ist der Knopf in die **Laboransicht**
  umgezogen (die keine R12-Ansicht ist), und „Auftrag" ist wieder bei **3**.
- **Fünf Anführungszeichen-Unfälle an einem Tag:** jedes Mal `SyntaxError` → `LADEFEHLER` → Exit 2, keine
  Zahl, mehrere Minuten Stillstand. Deshalb läuft das Namenswerkzeug seit 2.0.1 als **Tor vor** dem Testlauf.
  _Nachtrag:_ der Kommentar in `tools/test.sh:29` sagt noch „**dreimal**" — er ist nachzuziehen.

### Nicht geprüft (ehrlich)

- **Der CI-Lauf für `v2.0.3` ist nicht abgewartet:** Tag und Release stehen noch aus, die Live-Seite liefert
  noch 2.0.2.
- **Kein Browserbild** dieser Fassung und keine echte Unterrichtsstunde; die R12-Zahlen sind im echten
  Browser gemessen, die Klartext-Zeile der Lehrkraft ist über DOM-Attrappen belegt.
- **Eine APK für 2.0.3 ist beim Schreiben nicht gebaut** — im Ordner `Programm/` liegt keine.

---

## 2.0.2 — Inhalte und Diagnose (09.10.2026)

**Warum diese Fassung.** Nach **2.0.1** sind drei Ströme gelandet — zwei für die **Inhalte**, einer für die
**Diagnose** —, und der heutige Stand soll veröffentlicht werden. Deshalb zieht die Fassung nach
Hausverfahren weiter. **`v2.0.0` und `v2.0.1` bleiben unverändert stehen** (kein `--force`, kein
Verschieben); `v2.0.2` ist die neue.

### Neu

- **Inhalte A — Minis und Denkhilfen.** Minis **92 → 116**, Denkhilfen **91 → 115**; die **24** neuen
  Denkanstöße stehen in der neuen Datei `src/daten/mini-denkhilfen3.js`. Wirkung (Angaben der Leitung):
  **116 von 116** festen Minis kommen in **200 Zügen** dran, davon **24 von 24** neu; auf Niveau **E** sind
  es 57 Minis mit **0** Verstößen gegen die Niveau-Vorliebe. Eine **festgenagelte Zahl** in
  `tests/mini-wiederholung.test.js` (92) ist durch eine **inhaltliche** Zusicherung plus Untergrenze ersetzt
  — sie wäre sonst bei jedem Ausbau wieder gebrochen. Selbst nachgezählt: **116 Minis**, **115 Denkhilfen**
  (60 + 31 + 24) und weiterhin genau **ein** Mini ohne Eintrag (`mini-link-2`, absichtlich reserviert).
- **Inhalte B — Injektoren und Trainingskarten.** Injektoren **39 → 45**, Trainingskarten **34 → 40**; vier
  vorher ungenutzte Grundcodes sind jetzt belegt (**DEVICE_OFF**, **DHCP_POOL_EMPTY**, **DHCP_RESERVED_BUSY**,
  **DHCP_CONFLICT**; ungenutzt 7 → 3). Je Injektor **Bruch und Heilung gemessen** (48 Tickets, 0 leer), der
  Fehlerdex hat **45** Einträge ohne Lücke, **jeder** mit Gruppe, Symptom und Erkennungszeichen (Angaben der
  Leitung; Injektoren und Karten selbst nachgezählt).
- **Diagnose ohne Bewertung.** Die Ampel der Lehrkraft hat eine neue Zeile: „**Fortschritt: 7 von 20 offen ·
  3 Abgaben in den letzten 5 Minuten · letzte Abgabe vor 2 Minuten**". **Nur anonyme Zahlen** — kein Name,
  kein Rang, kein Vergleich zwischen Azubis, **kein neues Bedienelement**. R12 im echten Browser
  nachgemessen: `Klasse` **6/6**, `Auftrag` **3/3** an drei Breiten, mit vier Gegenproben.
- **Release-Job.** Der Android-Job **warnt** jetzt, wenn die zwei Secrets fehlen, statt rot zu werden —
  drei Zustände, damit ein fehlender Schlüssel nicht wie ein kaputter Bau aussieht.

### Prüfstand

| Prüfung                                                                       | Ergebnis                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node tests/run.js`                                                           | **750/750 grün**, 84 Testdateien, 92 Module, **0 übersprungen**, Exit 0 (selbst gemessen)                                                                                                                                                                                                                                                                                                                   |
| `python bauen.py`                                                             | **129 Module, 2282 KB**, Version **2.0.2** (Lead) — eine Datei kam dazu                                                                                                                                                                                                                                                                                                                                     |
| Fassung                                                                       | **2.0.2** in `web/index.html`, `docs/index.html`, `Netzwerk-Labor.html`, `android/bau/assets/index.html` (selbst geprüft)                                                                                                                                                                                                                                                                                   |
| Einzeldatei `docs/index.html` = `Netzwerk-Labor.html`                         | **2.874.964 B**, SHA256 `E913A613E8E13680C0A3486BDB20A005FA8B407C37267FCE6780132F724737F3`, byte-gleich, **0 Außenverweise** (Lead; Größe und Hash selbst nachgerechnet)                                                                                                                                                                                                                                    |
| Android-APK 2.0.2                                                             | **1.177.116 B**, Signatur gültig — **ohne Prüfsumme**, sie ist **nicht reproduzierbar** (selbst gemessen)                                                                                                                                                                                                                                                                                                   |
| Menüprobe Web · Android                                                       | **45 erfüllt / 0 verletzt** · **49 erfüllt / 0 verletzt** (je 5 von 5 Profilen, selbst gemessen gegen die 2.0.2-Bauten)                                                                                                                                                                                                                                                                                     |
| Rauchtest · `tools/klassen.py` · `tools/ethos.py` · `node tools/sim-stand.js` | **45/45** · **0** Klassen ohne CSS-Regel · **GRUEN** · Simulation **unverändert** (Lead)                                                                                                                                                                                                                                                                                                                    |
| `tools/seite.py --pruefen`                                                    | GRÜN, **45 Dokumente** (Lead)                                                                                                                                                                                                                                                                                                                                                                               |
| Fassungszug                                                                   | `tools/fassung-ziehen.py --neu 2.0.2 --setzen` — Trockenlauf und Lauf **0 Fehler**; **`VERSION_CODE` 20003** von Hand (Hausregel: über dem aus `versionName 2.0.2` abgeleiteten 20002)                                                                                                                                                                                                                      |
| Online (über die GitHub-API gemessen)                                         | Tags `v2.0.0`, `v2.0.1`, `v2.0.2`; Release **`v2.0.2`** vom 09.10.2026, **17:07 UTC**, mit **drei** Anhängen (Browser-ZIP, **`.exe`**, `.html`) — bei der ersten Messung fehlte die `.exe` noch, der Windows-Job lief nach; die **APK fehlt** (die zwei Secrets). Die Live-Seite ist **2.874.964 B** groß, meldet **2.0.2** und ist **byte-gleich** zum lokalen Bau (selbst nachgerechnet: `E913A613…37F3`) |

### Nicht geprüft (ehrlich)

- **Der CI-Lauf ist nicht abgewartet:** ob das Release `v2.0.2` noch die `.exe` bekommt und ob der
  Android-Job mit den Secrets die APK anhängt, ist hier **nicht gemessen**.
- **Kein Browserbild** dieser Fassung und keine echte Unterrichtsstunde: die Diagnose-Zeile ist über
  DOM-Attrappen und die R12-Messung im echten Browser belegt, **nicht** im Bild.
- Die APK steht **ohne Prüfsumme** — nur ihre **Größe** ist stabil.
- Die Zahl „57 Minis auf Niveau E" ist eine **Angabe der Leitung**; die eigene Zählung des Chronisten
  benutzt eine andere Feldlesart und wird hier deshalb **nicht** als Gegenprobe genannt.

---

## 2.0.1 — Veröffentlichung des heutigen Standes (09.10.2026)

**Warum diese Fassung.** Die **Seite** war tagesaktuell (byte-gleich zum lokalen Bau), aber das **Release
`v2.0.0`** stammt vom 09.10.2026, **14:44 UTC** — es ist **älter** als die Output-Runde und enthält **keine
APK**. Ein Release lässt sich nicht ohne `--force` verschieben (Hausregel), also zieht die Fassung auf
**2.0.1** und bekommt ein **neues Tag**; die CI baut daraus ein frisches Release, und der neue Android-Job
hängt die APK als **vierten** Anhang an. **`v2.0.0` bleibt unverändert stehen** — es wird weder
überschrieben noch verschoben.

### Neu

- **Platz und Abdruck am geöffneten Auftrag.** Die Azubi-Ansicht „Mitarbeit" hat jetzt ein Feld **Platz**
  (1…31) und zeigt den **Klassenraum-Abdruck** des **tatsächlich geladenen** Netzes (`src/ui/klassenraum.js:265`,
  `:268`, `:279`; B § 6.5).
- **Das Namenstor in `tools/test.sh`.** Das Werkzeug `tools/pruefe-namen-flicken.js` fand die
  Anführungszeichen-Falle in Testnamen — aber **niemand rief es auf**; sie hat am 09.10.2026 **dreimal** den
  ganzen Lauf mit `LADEFEHLER` (Exit 2) angehalten. Jetzt läuft sein **Trockenlauf vor** den Tests (er
  schreibt nichts), prüft jede Testdatei zusätzlich mit `node --check` und bricht mit Hilfetext ab
  (`tools/test.sh:29-40`, `:44`, `:50`).
- **Fassung 2.0.1 gezogen** — **18 Stellen, 0 Fehler** (Trockenlauf zuerst): `bauen.py`,
  `shell/src-tauri/tauri.conf.json`, `Cargo.toml`, der **eigene** Block im `Cargo.lock`,
  `.github/workflows/release.yml`, `docs/Bauen.md`, `README.md`, `android/LIESMICH.md`, `docs/Liesmich.md`,
  `android/huelle/AndroidManifest.xml`. **`VERSION_CODE` 20002** von Hand: die Hausregel verlangt einen Wert
  **über** dem aus `versionName 2.0.1` abgeleiteten 20001, damit eine APK mit gleichem Namen, aber neuerem
  Bau installierbar bleibt (Begründung als Kommentar in `android/bauen.py:68-74`).
- **Der Release-Ablauf hängt die APK an.** Ein eigener Job **`android`** lädt den Signaturschlüssel aus zwei
  Repository-Secrets (`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORT`) und hängt die APK als **vierten**
  Anhang neben Browser-ZIP, `.html` und `.exe`. Fehlen die Secrets, bricht **nur dieser Job** mit klarer
  Meldung ab — die drei anderen Anhänge kommen trotzdem, weil er mit `needs: release` **parallel** zum
  Windows-Job läuft. Absicht: `android/signatur/` liegt **nicht** im Git, und `android/bauen.py` würde sonst
  einen **neuen** Schlüssel erzeugen — eine APK, die sich nicht über eine alte Fassung installieren lässt,
  wäre schlimmer als keine.

### Prüfstand

| Prüfung                                               | Ergebnis                                                                                                                                                                                                                             |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `node tests/run.js`                                   | **734/734 grün**, 82 Testdateien, 91 Module, **0 übersprungen**, Exit 0 (selbst gemessen)                                                                                                                                            |
| `python bauen.py`                                     | **128 Module, 2239 KB**, Version **2.0.1** (Lead)                                                                                                                                                                                    |
| Einzeldatei `docs/index.html` = `Netzwerk-Labor.html` | **2.830.266 B**, SHA256 `B048488874AA54C3A97F24CF2D8C462404A4AFC16BABE520F252421E23DBE0DC`, byte-gleich, **0 Außenverweise** (Lead; Größe und Hash selbst nachgerechnet)                                                             |
| Android-APK 2.0.1                                     | **1.164.828 B**, Signatur gültig — **ohne Prüfsumme**, sie ist **nicht reproduzierbar**: derselbe Quellstand ergibt jedes Mal einen anderen Hash (die 2.0.0-APK hatte bei gleicher Größe wieder einen anderen, gemessen `60F4CF99…`) |
| Fassung in den Erzeugnissen                           | **2.0.1** in `web/index.html`, `docs/index.html`, `Netzwerk-Labor.html`, `android/bau/assets/index.html` (selbst geprüft)                                                                                                            |

### Nicht geprüft (ehrlich)

- **Der CI-Lauf ist nicht abgewartet:** ob das Release `v2.0.1` schon steht und ob der Android-Job
  durchläuft, ist hier **nicht gemessen**; die zwei **Secrets** kann nur der Nutzer anlegen.
- **Die Live-Seite** trug beim Schreiben noch die 2.0.0-Auslieferung; nach dem Push liefert sie 2.0.1.
- Die APK steht hier **ohne Prüfsumme** — sie ist nicht byte-reproduzierbar, nur ihre **Größe** ist stabil.

---

## 2.0.0 — Output-Runde: Trefferflächen, Altlasten und R12 (09.10.2026)

**Die dritte Runde derselben Fassung: die Oberfläche selbst.** Nach dem Fundament (Abschnitt weiter unten)
und dem Öffnungsweg (Abschnitt darunter) räumt diese Runde auf, was seit Fassung 1.2 als Altlast im
Regelwerk steht und was die Werkzeuge bisher nur **gemeldet**, aber nicht durchgesetzt haben:
Trefferflächen unter 44 px, Zeitwerte außerhalb der Skala, `z-index`-Deklarationen außerhalb der Leiter,
zusätzliche Bewegungsblöcke, doppelte CSS-Blöcke — und die Regel **R12**, die bisher **nichts gemessen**
hat. Sieben Ströme haben parallel gearbeitet.

Bezug: `AGENTS.md` (Befehlstabelle) · [`tests/stil-stand.json`](../tests/stil-stand.json) · `tools/ethos.py` ·
`tools/menueprobe.py` · `tools/rauch.py`.

### Was vorher gemessen war

| Prüfung                                                            | Vorher                                                                                                                                                    |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `python tools/menueprobe.py --datei web/index.html`                | **rot: 36 von 43 Kriterien erfüllt** — 44-px-Trefferflächen in den Editor-Menüs (seit 07.10.2026 in `AGENTS.md` dokumentiert, vorbestehend)               |
| `python tools/menueprobe.py --datei android/bau/assets/index.html` | **rot** — im Lauf der Runde 38/4 mit drei Überdeckungen, später 49/8; Ursache: ein Menü mit `z-index: 40` lag **unter** dem Dock-Blatt (`45`)             |
| `python tools/ethos.py` — R1 · R2 · R3 · R4                        | **23** Farb-Literale · **122** Radien ohne Token · **206** Schriftwerte außerhalb der Skala · **539** Abstandswerte außerhalb der Skala                   |
| Regel R5 (Dauer nur 1/160/320 ms)                                  | **70** Zeitwerte außerhalb der Skala                                                                                                                      |
| Regel R6 (`z-index` nur aus der Leiter)                            | **11** Deklarationen außerhalb der Leiter                                                                                                                 |
| Regel R8 (Bewegung aus: ein zentraler Block)                       | **5** weitere Bewegungsblöcke                                                                                                                             |
| Regel R10 (keine identische Blockdopplung)                         | **87** doppelte Blöcke                                                                                                                                    |
| Regel R12 (höchstens 6 Bedienelemente je Ansicht)                  | **ohne Wirkung**: „0 sichtbare Elemente — eingehalten", also nie wirklich gemessen                                                                        |
| `python tools/rauch.py`                                            | **39/39** bei **12 Ansichten** — die zwei neuen Klassenraum-Ansichten fehlten                                                                             |
| `src/stil/`                                                        | **14 Dateien** im Umfang der Runde (Aufnahme 17:06:43, jede Datei `== HEAD`); Quelle: [Befund – Output-Runde](<entwicklung/Befund – Output-Runde.md>) § 1 |

### Was geändert wurde

**Vierzehn CSS-Dateien in `src/stil/`** wurden angefasst — `editor.css`, `spiel.css`, `szene.css`, `juice.css`,
`rahmen.css`, `leiste.css`, `inspektor.css`, `ereignisse.css`, `karriere.css`, `hub.css`, `simulation.css`,
`terminal.css`, `akte.css`, `kundenakte.css`; Umfang **306 insertions(+), 260 deletions(-)**.

- **Trefferflächen ≥ 44 px.** `min-height`/`min-width` wurden **nicht kleiner**, `44px` kommt jetzt **11×**
  vor (vorher 3×), neu dazu `68px`; keine kleinere Schrift, **kein** Selektor ohne `font-size`.
- **R1–R4.** Farb-Literale, Radien, Schrift- und Abstandswerte wandern auf die Tokens und Skalen des
  Regelwerks.
- **R5 und R6.** Zeitwerte und `z-index`-Deklarationen kommen aus der Skala bzw. der benannten Leiter.
- **R8 — gelöscht, nicht verschoben.** Die fünf Zusatzblöcke in `juice.css`, `spiel.css` und `szene.css`
  sind **weg**; `basis.css` ist **byte-identisch** geblieben. „Bewegung reduzieren" heißt im Haus
  „**1 ms statt aus**" (`basis.css:91`), und der schärfere Schalter `html[data-bewegung="aus"]`
  (`basis.css:93`) ist unangetastet — „Bewegung aus" schaltet weiterhin wirklich ab.
- **R10.** Doppelte Blöcke sind durch **Zusammenschluss** verschwunden: Komma-Selektorlisten **119 → 158**
  (+39), Selektoren 1 819 → 1 818.
- **R12 wird messbar.** `tools/ethos.py` sagt ohne `--dom` jetzt ausdrücklich „**NICHT GEMESSEN**" statt
  still „0 sichtbare Elemente — eingehalten"; im Programm wertet **`ethos.r12_js()`** unverändert aus:
  `klasse` **6/6**, `Auftrag` **3/3** (drei Breiten, zwei Zustände, vier Gegenproben).
- **Menüprobe.** Die Ursache der Android-Überdeckung — ein Menü mit `z-index: 40` **unter** dem Dock-Blatt
  (`45`) — ist behoben; der Web-Bau kommt von 36/43 auf **45 erfüllt, 0 verletzt**.
- **Rauchtest erweitert.** Die zwei Klassenraum-Ansichten „Klasse" (Lehrkraft: Code anzeigen) und
  „Auftrag" (Azubi: Code eintippen und öffnen) sind als **echte Wege** dabei — **14 Fälle × 3 Breiten = 45**.
- **Dazu in dieser Runde:** das Wiki hat **zwei neue Seiten** — **„Klassenraum"** und **„Übergabe"**
  (jetzt **29 Seiten / 107 Abschnitte**, beide in der Ansicht und über die Suche erreichbar) —, und in
  `Nachweise/Klassenraum/` liegen **10 Bildschirmfotos und 1 Exportdatei** der fünf Vorführschritte
  (Drei-Geräte-Lauf: Code `NL-9ACQ-AM`, B und C messen denselben Abdruck `3U9JGE`, Ampel 1/2 → 2/2,
  Import überlebt den Neustart).

### Was danach gemessen ist

| Prüfung                                                            | Nachher                                                                                                                                             |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `python tools/menueprobe.py --datei web/index.html`                | **GRÜN: 5 von 5 Profilen, 45 Kriterien erfüllt, 0 verletzt** (selbst gemessen)                                                                      |
| `python tools/menueprobe.py --datei android/bau/assets/index.html` | **GRÜN: 5 von 5 Profilen, 49 Kriterien erfüllt, 0 verletzt** (selbst gemessen)                                                                      |
| `python tools/ethos.py`                                            | **GRUEN** — besser als der Stand: R1 23→22 · R2 122→113 · R3 206→195 · R4 539→514 · R5 70→0 · R6 11→0 · R8 5→0 · R10 87→0                           |
| R12 im Programm (`ethos.r12_js()`)                                 | `klasse` **6/6 ✓**, `Auftrag` **3/3 ✓** — drei Breiten, zwei Zustände, **vier Gegenproben** (Zahl der Leitung)                                      |
| `python tools/rauch.py`                                            | **45/45** (14 Ansichten × 3 Breiten; Zahl der Leitung, der Aufbau ist im Quelltext nachgezählt)                                                     |
| `sh tools/test.sh`                                                 | **725/725 grün**, 81 Testdateien, 91 Module, **0 übersprungen**, Exit 0 (selbst gemessen)                                                           |
| `python tools/klassen.py` · `node tools/sim-stand.js`              | **0** Klassen ohne CSS-Regel · Simulation **unverändert** (selbst gemessen)                                                                         |
| `python bauen.py`                                                  | **128 Module, 2225 KB** → `web/index.html` (Version **2.0.0**) (Zahl der Leitung)                                                                   |
| Einzeldatei `docs/index.html` = `Netzwerk-Labor.html`              | **2.829.477 B**, SHA256 `C3C51EDA6FBD8DD49F8EC390DEC92BD6C9B2A59A7BEC116FE493CF439056828E`, **0 Außenverweise**, byte-gleich (selbst nachgerechnet) |
| Android-APK 2.0.0                                                  | **1.160.732 B**, SHA256 `A27751B2924705DDFD7E5CF4FA1A027DC552182D8B8010AEEC56493E49F93733`, Signatur gültig (selbst nachgerechnet)                  |

### Verworfen — und warum das hier steht

**R8 durch Verschieben lösen — so gemacht wurde es nicht.** Die Absicht war, die fünf Zusatzblöcke in den
zentralen Reduced-Motion-Block einzulagern; gemessen ist `basis.css` **byte-identisch** geblieben, die
Blöcke wurden **gelöscht**. _Lehre:_ Wer Bewegung entfernt, muss nachsehen, ob sie eine **Rückmeldung**
trug. Genau das ist hier passiert und benannt: `.ger[class*="jc-"] .gb` und `.kabel[class*="jc-"] *` haben
im ganzen `src/stil/` **keine Regel mehr** — sie waren aber nicht tot: `UI.juice(el,"einrasten")` wird auf
Kabelelementen gerufen (`src/ui/editor-werkzeuge.js:307,353`, `src/ui/juice.js:11`). Für „Bewegung
reduzieren" liefen diese Animationen vorher **gar nicht**, jetzt laufen sie in **1 ms**. Ob man das sieht,
ist **nicht gemessen** (kein Browserlauf freigegeben).

**„Eine Regel abschalten, um grün zu werden" — widerlegt.** Skalen und Zählfunktionen sind zeichengleich,
`tests/stil-stand.json` ist nicht gesenkt, und R12 wurde **strenger** statt lockerer („nicht gemessen"
statt stiller 0). **„Die Trefferflächen passend machen, indem der Inhalt schrumpft" — widerlegt:** keine
kleinere Schrift, kein Selektor ohne `font-size`, kein gesunkener `min-height`-Wert. **„Die Altlasten
wurden gelöscht statt geändert" — weitgehend widerlegt:** +39 Komma-Selektorlisten zeigen den
Zusammenschluss, nur zwei Selektoren verschwanden (beide aus dem gelöschten R8-Block).

### Nicht geprüft (ehrlich)

- **Kein `ethos.py --dom` gegen die Release-Hülle.** R12 lief gegen den **Debug-Bau** und den **Web-Bau**,
  nicht gegen die Auslieferungs-Hülle.
- **Kein Snipping-Werkzeug:** die Bildschirmfotos in `Nachweise/Klassenraum/` sind über CDP aufgenommen.
- **`prefers-reduced-motion` ist im Browser nicht gemessen** — dem Werkzeug fehlt `Emulation.setEmulatedMedia`.
- **Die 720-px-Frage im Einstellungsdialog ist nicht gemessen** — die Menüprobe erreicht den Dialog nicht.
- **Die Erzeugnis-Hashes sind Momentaufnahmen**: die letzten CSS-Werte steckten beim Messen noch nicht im
  Artefakt, und ein Desktop-Release-Bau lief noch.
- **`tests/stil-stand.json` ist auf dem Stand dieser Runde eingefroren** — R1 22 · R2 113 · R3 195 ·
  R4 514 · R5–R12 = 0 (selbst nachgeprüft: der Lauf meldet kein „BESSER als der Stand" mehr).

### Nachtrag (09.10.2026, nach dem 20-Geräte-Lauf)

- **Neu: `tests/klassen-20.test.js`** — 20 Geräte aus **einem** Auftragscode, Ampel **20/20**, 349 ms;
  damit **733 Fälle** in **82 Testdateien** (91 Module), `davon 0 übersprungen`.
- **Befund K2 ist behoben:** `node tests/run.js --klassenraum` läuft jetzt (der Filter schneidet führende
  Striche ab) und meldet **104/104 grün**. Ein Filter, der **nichts** trifft, endet mit **Exit 1** und der
  Meldung „KEIN Test passt zum Filter … Das ist kein grüner Lauf." — die Bilanzzeile allein zeigt weiterhin
  „0/0 grün"; es entscheidet der **Exit-Code**.
- **Grenzbefunde des 20-Geräte-Laufs** (als Anforderung ins [Konzept 3.0](<entwicklung/Konzept – 3.0.md>) übernommen):
  `platz` > 31 wird **still auf 31 geklemmt** (harte Obergrenze je Sitzung), ein **doppelter Platz** lässt den
  ersten Eintrag gewinnen, und **zwei Sitzungen gleichzeitig gehen nicht** (`sitzung` ist ein Einzelfeld —
