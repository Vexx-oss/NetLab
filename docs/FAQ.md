---
beschreibung: Häufige Fragen und Troubleshooting — ehrlich beantwortet, mit Verweis auf die Stelle, an der es belegt ist.
erstellt: 2026-10-29
aktualisiert: 2026-12-13
---

# Häufige Fragen und Troubleshooting

Hier stehen die Fragen, die beim Ausprobieren, im Unterricht und beim Beitragen
erfahrungsgemäß zuerst kommen — jeweils mit der **Stelle, an der es belegt ist**. Wo etwas
nicht gemessen wurde, steht das ausdrücklich so. Die Antworten gelten für die Fassung
**4.1.1**; Zahlen (Tests, Module, Größen) stehen grundsätzlich nicht hier, sondern in
[STAND.md](STAND.md) — sie werden bei jedem Lauf gemessen, nicht abgeschrieben.

## Spielen und Starten

### 1. Muss ich für das Spiel ins Internet?

**Nein.** Die ausgelieferte Einzeldatei (`Netzwerk-Labor.html`) lädt nichts nach: Schriften
sind eingebettet, es gibt **0 Außenverweise**. Das prüft `python tools/einfach.py --pruefen`
über `<link>`, `<script src>`, `<img src>` und `url()`. Die Browser-Fassung im Netz braucht
natürlich einmal eine Verbindung, um geladen zu werden.

### 2. Wo liegt mein Spielstand — und warum ist er im Desktop-Programm nicht da?

Browser und Desktop-Hülle speichern **getrennt**:

- Browser: `localStorage` der jeweiligen Adresse, Schlüssel `netzwerk-labor`
- Desktop: `spielstand.json` im App-Datenverzeichnis — unter Windows
  `%APPDATA%\de.fisi.netzwerklabor\spielstand.json`, unter Linux
  `~/.local/share/de.fisi.netzwerklabor/spielstand.json`

Sie tauschen sich nicht aus. Ob ein Browser `localStorage` für eine per Doppelklick
geöffnete Datei (`file://`) dauerhaft behält, ist **nicht gemessen** — für den Unterricht ist
der Weg über die veröffentlichte Seite oder das Desktop-Programm verlässlicher.

### 3. Das Windows-Programm öffnet kein Fenster. Was ist los?

Gemessener Grund im damaligen Fall: ein **Integritätslabel „Niedrig"** auf dem Programmordner
(Überrest einer Werkzeug-Sandbox). Die `.exe` erbt es, läuft als Low-Prozess und darf
`%LOCALAPPDATA%` nicht beschreiben; die WebView2-Laufzeit kann ihr Profil nicht anlegen und
bricht ab (`failed to create webview`, `0x800700AA`).

**Abhilfe (ohne Administratorrechte, wiederholbar):** `Programm/Integritaet-reparieren.cmd`
doppelklicken. Der Ordner `Programm/` ist **nicht versioniert** und liegt nicht im
Auslieferungspaket; der ausführliche Befund steht in [Bauen.md](Bauen.md) und
[Architektur.md](Architektur.md). Ob dieser Fall bei einer frisch geladenen `.exe` auftritt,
ist **nicht geprüft** — er stammt aus der Entwicklungsumgebung.

### 4. SmartScreen warnt beim Start. Ist das ein Problem?

Die `.exe` ist **nicht signiert** — Windows zeigt deshalb beim ersten Start den
SmartScreen-Hinweis („Weitere Informationen" → „Trotzdem ausführen"). Das ist erwartbar und
kein Fehler des Programms. Eine Signatur kostet Geld und ist nicht Teil des Projekts.

### 5. Warum hängt im Release keine Android-APK?

Im Klon liegt keine `.apk`, und keine bisherige Veröffentlichung enthielt eine — die
3.1.0-Veröffentlichung trägt `Netzwerk-Labor.html`, `Netzwerk-Labor-3.1.0-Browser.zip` und
`Netzwerk-Labor.exe`. Der Release-Ablauf hängt eine APK nur an, wenn die Keystore-Secrets
gesetzt sind. Die APK baut man selbst: `python android/bauen.py` (Android-SDK mit
build-tools ≥ 35 und JDK 17+ nötig). **Nicht geprüft** ist ein Lauf auf einem echten Telefon
oder Emulator — ein Gerät stand nicht zur Verfügung. Details: [Bauen.md](Bauen.md),
Abschnitt Android, und [android/LIESMICH.md](../android/LIESMICH.md) (nicht Teil der Doku-Seite).

### 6. Läuft es auf Linux und macOS?

Im **Browser** ja — die Einzeldatei ist plattformunabhängig. Für **Linux** gibt es kein
fertiges Paket: Die Desktop-Hülle baut man selbst (`cargo tauri build` in `shell/src-tauri`,
unter Linux mit den WebKit-Paketen aus dem Kopf von `tools/linux-bauen.sh`; entwickelt wird
auf Arch Linux). Ob Leiste, Tray und globales Tastenkürzel unter Wayland funktionieren, ist
**nicht geprüft** — Wayland erlaubt kein „immer im Vordergrund". macOS ist **nicht geprüft**,
auch nicht im Browser.

### 7. Die Bilder im README zeigen eine ältere Version. Warum?

Die Screenshots stammen aus dem 4.1.1-Bau (aufgenommen am 13.12.2026, Theme hell) und zeigen
die aktuelle Oberfläche mit Kopfleiste, Terminalfenster und Inspektor. Herkunft, Quellpfad und
SHA256 jeder Aufnahme stehen in [bilder/HERKUNFT.md](bilder/HERKUNFT.md). Es sind
**Schlüsselbilder** — dass sie jeden Zustand des Spiels zeigen, ist **nicht geprüft**.

## Unterricht, Lizenz, Weitergabe

### 8. Darf ich das im Unterricht oder in der Ausbildung einsetzen?

**Ja.** PolyForm Noncommercial 1.0.0 erlaubt Spielen, Üben und Unterricht — auch in Schulen
und Bildungseinrichtungen. Kein Konto, kein Server, keine Bewertung, kein Netz nötig.
Der Klassenraum (Lehrkraft sagt einen Code an, jedes Gerät baut denselben Auftrag) ist in
**Stufen A+B** gebaut; eine Bewertung gibt es nicht. Seit 4.1 hat der Auftragscode zwei
Formen: `NL-XXXX-XX` (v1, 58 eingefrorene Aufträge, bleibt gültig) und `NL2-XXXX-XXXX`
(v2, 12 Bit, adressiert alle Handtickets). Server (Stufe C) und QR (Stufe D) waren für 3.1
geplant und sind **nicht gebaut** — Stand in [Architektur.md](Architektur.md) § 12
(Datenform § 12.1, API § 12.2; Server/QR: § 12.6/§ 12.7) und § 35 (Codec v2).

### 9. Darf ich es verkaufen oder kommerziell nutzen?

**Nein**, nicht ohne gesonderte Erlaubnis. Verkaufen, Vermieten, kostenpflichtiges Hosten und
der Einbau in ein kommerzielles Produkt sind untersagt — auch als Teil einer bezahlten
Schulung einer Firma. **Weitergeben ist erlaubt**, solange die Lizenztexte beiliegen, kein
Geld damit verdient wird und die Fassung nicht als das Original ausgegeben wird. Der
verbindliche Text ist `LICENSE`, die deutsche Erklärung mit Ausnahmen (Schriften, Inhalte,
Marken) steht in `LIZENZ.md`. Beide Texte liegen dem Auslieferungspaket bei und sind seit
2.1.0 **auch in der Einzeldatei** als Lizenzblock enthalten (PolyForm + die drei OFL-Texte
der eingebetteten Schriften).

### 10. Ist die Doku öffentlich?

**Ja** — seit 07.10.2026 wird die gesamte Doku als HTML unter
[vexx-oss.github.io/NetLab/doku/](https://vexx-oss.github.io/NetLab/doku/) ausgeliefert
(erzeugt von `python tools/seite.py` aus den Markdown-Dateien, versioniert in `docs/doku/`).
Das umfasst auch die langen Entwicklungsnotizen. Wer etwas Internes nicht öffentlich haben
will, legt es nicht in `docs/` ab.

## Beitragen und Bauen

### 11. Wie baue ich das Spiel selbst?

Voraussetzung: **Python 3.12 oder neuer** (Werkzeuge; auf dem Entwicklungsrechner 3.14.10)
und **Node 24 oder neuer** (Tests; dort 26.13.1).

```bash
git clone https://github.com/Vexx-oss/NetLab.git
cd NetLab
python bauen.py            # src/ -> web/index.html
python tools/einfach.py    # web/ -> docs/index.html und Netzwerk-Labor.html (byte-gleich)
sh tools/test.sh           # Tests headless in Node
python tools/stand.py --pruefen   # die Zahlen in STAND.md/README gegen die Messung
```

Die Reihenfolge ist wichtig (`bauen.py` zuerst). Für die Desktop-Hülle kommen Rust und
Tauri 2 dazu (`cargo tauri build` in `shell/src-tauri`), für Android das Android-SDK.
Details: [Bauen.md](Bauen.md).

### 12. Warum stehen im README keine Testzahlen?

Weil sie zu oft falsch abgeschrieben wurden: Bis 2.1 standen **fünf** verschiedene
Testzahlen im selben Repo (aus fünf Fassungen). Seit 2.1 gibt es genau **eine** Quelle:
[STAND.md](STAND.md), erzeugt von `python tools/stand.py` aus einem echten Testlauf;
`--pruefen` meldet jede Abweichung. Zahlen in README und Doku werden nicht mehr getippt.

### 13. Ein Test schlägt fehl. Wie melde ich das?

Ein **Issue** im Repo (Vorlage: `.github/ISSUE_TEMPLATE/bug_report.md`) mit: Befehl,
vollständiger Ausgabe, Betriebssystem, Node-Fassung und ob die FISi-Spielhalle daneben liegt
(`../FISI-Spielhalle`). Keine Zugangsdaten, keine Spielstände mit Klarnamen anhängen.
**Sicherheitslücken** bitte nicht als öffentliches Issue: siehe `SECURITY.md`.

### 14. Ich will etwas beitragen — was gilt?

Arbeite auf dem Zweig `ausbau-1.2`, halte dich an [../AGENTS.md](../AGENTS.md) (kurz: keine
Prozesse nach Namen beenden, kein Push ohne Absprache, nichts behaupten, was nicht gemessen
ist) und an [Mitmachen.md](Mitmachen.md). Ein Beitrag zählt erst, wenn er **im Programm
wirkt** („Wirkung vor Grün") und die Tests grün bleiben. Fehlt eine Zahl, gehört sie in
`STAND.md` — nicht in Prosa wiederholt.

### 15. Was fehlt noch (IPv6, OSPF, WLAN, STP)?

Seit 4.0 und 4.1 ist der CCNA-Kern weitgehend gebaut:

- **IPv6:** Adressierung mit NDP und Ping6 auf **einem Link** (4.0), dazu über Router hinweg:
  statische Routen, Router Advertisements und SLAAC (4.1). **Nicht** gebaut: DHCPv6, ACL6,
  OSPFv3, Prefix-Delegation, Privacy Extensions. Für IPv6 gibt es **kein Training** — geübt
  wird über Handtickets, Minis, Wiki, Lehrtext und Hilfe (begründete Ausnahme in
  [STAND.md](STAND.md)).
- **OSPF:** OSPFv2 mit Nachbarschaften bis FULL, LSA/DBD/LSR/LSU, SPF und Routen mit
  Administrative Distanz 110. Single-Area ist genau, Multi-Area vereinfacht (keine
  Summary-LSAs); DR/BDR und periodische Hellos sind vereinfacht.
- **WLAN:** als **Lite** gebaut (4.1) — Access Point, Notebook, SSID→VLAN, WPA2/WPA3-PSK,
  Gastnetz, DHCP über den AP. **Nicht** gebaut: 802.1X/RADIUS, CAPWAP, Roaming, Funkphysik.
- **STP:** seit 4.0 gebaut — BPDUs, Root-Wahl, Port-Rollen, BPDU Guard, RSTP; dazu
  EtherChannel/LACP. Im Labor ist STP standardmäßig **aus**, damit der Broadcast-Sturm als
  Lernfall sichtbar bleibt; einschalten gehört zum Ticket.

Ein Wiki-Befehl, den das Labor nicht kann, ist dort ausdrücklich als „echtes Gerät"
gekennzeichnet (Architektur § 15.2, Punkt 5). Der Plan der 4.0-Runde steht in
[Fleet – 4.0](<entwicklung/Fleet – 4.0.md>), die Grenzen der 4.1 in
[Release – 4.1](<entwicklung/Release – 4.1.md>).

### 16. Funktioniert der Klassenraum ohne Server?

**Ja.** Stufe A (Auftragscode) und B (zwei Ansichten, Ampel, Export/Import) tragen den
Unterricht vollständig: Die Lehrkraft sagt einen Code an, jedes Gerät baut denselben Auftrag
selbst; Ergebnis- und Hilfecodes werden eingetippt. Server (Stufe C) und QR (Stufe D) waren
für 3.1 geplant und sind **nicht gebaut** — Belege: [Architektur.md](Architektur.md)
§ 12.6/§ 12.7. Ein Aufbau mit Klassennetz und Firewall-Freigabe ist **nicht geprüft**.

### 17. Ist die Oberfläche barrierefrei — und was ist R12?

Automatisch gemessen werden Kontrast, Trefferflächen und abgeschnittene Texte (Werkzeuge
`tools/rauch.py`, `tools/ethos.py`). Die Regel **R12** („höchstens sechs sichtbare
Bedienelemente je Ansicht") wird nur mit `ethos.py --dom` gemessen; die verbindliche
Letztmessung steht in `tests/r12-stand.json` und wird in [STAND.md](STAND.md) ausgewiesen:
**maximal 59 sichtbare Bedienelemente, 44 Messungen (Ansicht × Breite), 32 davon über der
Grenze eingefroren**. Die Werte über der Grenze sind bekannt und dokumentiert; das Gate
verbietet nur den **Zuwachs** je Ansicht und Breite. Ein Screenreader-Audit ist
**nicht geprüft**.

### 18. Wie bekomme ich das Spiel auf ein Android-Gerät?

Im Browser: die Live-Seite oder die Einzeldatei. Als App: APK selbst bauen
(`python android/bauen.py`, Android-SDK und JDK nötig), aufs Telefon kopieren und dort
installieren. Ein Lauf auf einem echten Gerät oder Emulator ist **nicht geprüft** (kein Gerät
vorhanden); geprüft ist die Seite im Browser mit Telefonmaßen. Details:
[android/LIESMICH.md](../android/LIESMICH.md).

### 19. Welche Daten verlassen das Gerät?

**Keine** — das Labor ist offline, kontofrei und ohne Telemetrie. Die Einzeldatei lädt nichts
nach (0 Außenverweise, geprüft mit `python tools/einfach.py --pruefen`). Der Klassenraum
überträgt per Code nur Sitzung, Platz, Sterne, Fehlversuche und Dauer — keinen Namen, keine
Kennung; der Server (Stufe C) ist weiterhin **nicht gebaut** ([Architektur.md](Architektur.md)
§ 12.6/§ 12.8). Spielstände bleiben lokal (Browser: `localStorage`, Desktop:
`spielstand.json` im App-Datenverzeichnis), siehe Frage 2.

### 20. Läuft das Spiel ohne Internet?

**Ja.** Die Einzeldatei enthält Programm und Schriften; sie lädt nichts nach (0 Außenverweise,
geprüft mit `python tools/einfach.py --pruefen`). Die Doku liegt im Browser-ZIP als Ordner
`doku/` bei und ist offline lesbar; nur die Live-Seite braucht eine Verbindung, um geladen
zu werden. Details: [Liesmich.md](Liesmich.md) und [README](../README.md).

---

**Wenn etwas hier fehlt:** Issue mit der Frage stellen. Was oft gefragt wird, wandert in
diese Datei — und was dabei als „nicht geprüft" herauskommt, bleibt genau so stehen.
