# AGENTS.md – Betriebsregeln für das Netzwerk-Labor

Gilt für **jedes** Modell und jeden Menschen, der in diesem Projekt arbeitet. Kurz, verbindlich, ohne Ausnahmen.
Vorbild für diese Datei: docs/entwicklung/Design – Spielspaß 2.0.md § 24 (Auftrag „R“, Punkt 1).

**Arbeitsplatz (gemessen 13.12.2026):** Arch Linux mit Hyprland/Wayland. Node **26.13.1**, Python
**3.14.10** (`python` und `python3`), Rust **1.100.0**, Tauri **2**. Alle Werkzeuge liegen im `PATH`;
es gibt kein portables Node und keine WSL mehr. Der frühere Windows-Weg steht nur noch im
[Anhang](#anhang-windows-sonderfälle-bis-2026) — er ist nicht der Normalfall.

## Absolute Verbote

1. **Beende NIE Prozesse nach Namen oder Muster.** Nicht `node`, nicht `python`, nicht `chromium`,
   nicht `netzwerk-labor`. Du darfst **höchstens eine PID beenden, die du in dieser Sitzung selbst
   gestartet hast** — und nur diese. Starte nichts neu, starte den Rechner nicht neu.
   _Grund (belegt, Windows, 05.10.2026):_ 13 `msedgewebview2.exe` wurden zwangsweise beendet,
   darunter die Hosts der Shell. Die Regel gilt unverändert weiter, auch für Browser und Testläufe.
2. **Kein `git push`, kein `--force`, kein `reset --hard`, kein Zweigwechsel, kein Commit auf
   `master`, keine Zweige löschen.** Gearbeitet wird auf dem Zweig, den der Integrator für die
   Sitzung nennt (in dieser Sitzung `modernisierung`); die Auslieferungs- und Fleet-Zweige
   (`ausbau-1.2`, `fleet/4.0`) werden nicht angefasst.
3. **Keine Dateien außerhalb des Projektordners ändern.** Die Ordner `Nachweise/` und `Programm/`
   werden **nicht** gelöscht (dort liegen Bildschirmfoto-Nachweise und die gebauten Programme).
   Ausnahme: die Prüfkopie unter `/tmp/opencode/` (A5).
4. **Keine Software installieren oder deinstallieren.**
5. **Behaupte nichts, was du nicht in dieser Sitzung gemessen hast.** „Wahrscheinlich“, „vermutlich“
   und „nicht geprüft“ müssen genau so dastehen.

## Befehle

**Am Ende jeder Sitzung:** [`docs/SITZUNGSABSCHLUSS.md`](docs/SITZUNGSABSCHLUSS.md) — die acht
Schritte von „aufräumen" bis „nachmessen, was online steht", samt der Regeln, die aus Fehlern
stammen (Fassung ziehen, Zeilenenden prüfen, erzeugen und gegenprüfen, Stand nachziehen,
veröffentlichen nur mit Freigabe). Erst diese Reihenfolge, dann die Tabelle unten.

| Zweck                               | Befehl                                                                   | Erwartung                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests                               | `sh tools/test.sh`                                                       | meldet `N/N grün` + `davon N übersprungen` (Zahlen: **[`docs/STAND.md`](docs/STAND.md)**, bei jedem Lauf gemessen — nicht hier gepflegt). Ein Test mit **0 Zusicherungen** gilt als übersprungen. **Filter:** `node tests/run.js <name>` filtert nur die Ausgabe; führende Striche werden abgeschnitten (`--klassenraum`), ein Filter **ohne** Treffer endet mit **Exit 1** („KEIN Test passt zum Filter … Das ist kein grüner Lauf."). Es entscheidet der **Exit-Code**. |
| Eine Testdatei (Sekunden)           | `node tools/einzel-test.js tests/<name>.test.js`                         | lädt dieselben headless-Schichten wie `tests/run.js` (Quelle `src/module.json`) und genau diese Datei; Exit 0/1. Für Merge-Queue und Squads; der volle Lauf bleibt `sh tools/test.sh`.                                                                                                                                                                                                                                                                                    |
| Merge-Queue-Gate                    | `sh tools/gate.sh` · `--schnell`                                         | 12 Schritte: Statik, Manifest, Bau, Einzeldatei (2×), Tests, Sim-Referenz, Klassen, Ethos, Stand, Einzeldatei-Prüfung, Browser-Smoke. `--schnell` überspringt nur den Testlauf. Endet mit `GATE GRÜN` oder `ABBRUCH: Schritt N …`.                                                                                                                                                                                                                                        |
| Statische Gates                     | `python3 tools/statik.py`                                                | Offline, Determinismus, DOM-frei in headless Schichten, Dateibudget, TODO-Marker, Manifest-Abgleich. Exit 1 nur bei Fehlern; zwei dokumentierte Ausnahmen im Frühstart.                                                                                                                                                                                                                                                                                                   |
| Browser-Smoke                       | `python3 tools/browser-linux.py`                                         | Chromium/Chrome headless (plattformunabhängig), prüft Titel/DOM-Größe, schreibt `/tmp/opencode/netlab-start.png` (1366×900). Kein Playwright, kein npm.                                                                                                                                                                                                                                                                                                                   |
| + Rauchtest der Oberfläche          | `sh tools/test.sh --rauch`                                               | zusätzlich die Ansichten-Fälle in 1366/960/720 px mit echter Maus; die Zahlen stehen in [`docs/STAND.md`](docs/STAND.md). Die 720-px-Laborfälle sind seit 2.7.0 vorbestehend rot; die Messhygiene in `tools/rauch.py` schließt Auftragsbogen/Toasts vor der Hauptaktions-Prüfung wie ein Nutzer.                                                                                                                                                                          |
| Gegen die Falle in Testnamen        | `node tools/pruefe-namen-flicken.js [--setzen]`                          | findet `pruefe("…„…"…")`, das den Lauf mit `LADEFEHLER` (Exit 2) anhält — trockener Lauf zuerst                                                                                                                                                                                                                                                                                                                                                                           |
| Tiefe Menüebenen                    | `python3 tools/menueprobe.py --datei web/index.html --lauf`              | klickt Geräteblatt, Kontextmenü, Dock, Kopfmenü durch und prüft Trefferflächen und Überdeckung; für die Android-Fassung `--datei android/bau/assets/index.html` (nur nach einem Android-Bau vorhanden). Die Zahl der erfüllten Kriterien steht in [`docs/STAND.md`](docs/STAND.md), nicht hier.                                                                                                                                                                           |
| Simulation gegen Referenzstand      | `node tools/sim-stand.js`                                                | „Simulation unverändert gegenüber dem Referenzstand“                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Klassen ↔ CSS                       | `python3 tools/klassen.py`                                               | `0 Klassen ohne CSS-Regel`                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Regelwerk (Minimalismus)            | `python3 tools/ethos.py`                                                 | `GRUEN: keine Regel schlechter als tests/stil-stand.json`; Zahlen und Stand siehe [`docs/STAND.md`](docs/STAND.md). **Achtung:** R12 misst nur mit `--dom`; ohne es meldet der Lauf ausdrücklich „NICHT GEMESSEN".                                                                                                                                                                                                                                                        |
| Bauen (Browser-Fassung)             | `python3 bauen.py`                                                       | immer **vor** dem Hüllen-Bau                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Entwicklungsrunde (Linux)           | `sh shell/entwickeln.sh` · `--nur-bauen` · `--ohne-spiel`                | baut `web/`, dann das Debug-Profil, dann Start; Pendant zur historischen PowerShell-Runde (Windows-Anhang). |
| Hülle (Linux)                       | `cd shell/src-tauri && cargo build --release --features custom-protocol` | `shell/src-tauri/target/release/netzwerk-labor` — das Binary liegt dort bereits (gemessen 13.12.2026). `cargo tauri` ist auf diesem Rechner **nicht** installiert (gemessen); Bundles (`.deb`, AppImage) macht `tools/linux-bauen.sh`.                                                                                                                                                                                                                                    |
| Doku-Seite erzeugen und prüfen      | `python3 tools/seite.py` · `--pruefen`                                   | **Pflicht ist `docs/doku/`** (versioniert, 76 HTML-Dateien inkl. Übersicht; Quellen: 75 Markdown-Dokumente). `_site/` ist nur Auslieferung und gitignoriert; existiert es nicht, meldet `--pruefen` einen Hinweis und bleibt grün. Frische beweist die CI: `python3 tools/seite.py` + `git diff --exit-code docs/doku`                                                                                                                                                    |
| Einzeldatei (auch die Wurzel-Datei) | `python3 tools/einfach.py` · `--ziel Netzwerk-Labor.html`                | beide byte-gleich (**beweist `python3 tools/stand.py`** über den SHA256), `0 Außenverweise`                                                                                                                                                                                                                                                                                                                                                                               |
| R12-Messung (Rauch)                 | `python3 tools/rauch.py --r12 [datei]`                                   | schreibt `Nachweise/rauch/r12.json` (je Ansicht × Breite); ohne Browser ausdrücklich `gemessen:false` + Grund, nie 0                                                                                                                                                                                                                                                                                                                                                      |
| R12 verbindlich                     | `python3 tools/ethos.py --dom --r12 <rohdatei>` · `--festhalten`         | `--festhalten` schreibt die versionierte Letztmessung `tests/r12-stand.json`; `stand.py` liest nur diese. Ratsche: je Ansicht × Breite größer als Baseline = ROT, fehlende Evidenz = „nicht gemessen“.                                                                                                                                                                                                                                                                    |
| Abnahme (DoD)                       | `python3 tools/abnahme.py` · `--schnell` · `--gegenprobe`                | die Achsen B1–B7 der Abnahme, `abnahme.json`; `nicht geprüft` zählt im End-Gate wie ROT. Die alte 3.0-Fassung des Gates heißt `tools/abnahme-3.0.py`.                                                                                                                                                                                                                                                                                                                     |
| Echtes Programm                     | `python3 tools/q-echt.py` (vorher `python3 tools/cdp.py start <binary>`) | Abnahme im laufenden Programm: erster Auftrag mit echter Maus, Sprechblase, Fernwartung, Bildschirmfotos. Der Windows-Lauf ist gemessen (07.10.2026), der Linux-Lauf **nicht**.                                                                                                                                                                                                                                                                                           |
| Randbefunde 2.7 nachmessen          | `python3 tools/nachprobe-menuefix.py`                                    | `GRÜN: alle drei Befunde behoben`                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Android-APK                         | `python3 android/bauen.py`                                               | 7 Schritte, endet mit `GRUEN`. Braucht `ANDROID_SDK_ROOT` (oder `--sdk`), build-tools ≥ 35 und JDK 17+. **Auf diesem Rechner ist `ANDROID_SDK_ROOT` nicht gesetzt — hier ist keine APK gebaut** (gemessen 13.12.2026).                                                                                                                                                                                                                                                    |
| Fassung ziehen                      | `python3 tools/fassung-ziehen.py --neu <fassung>` · `--setzen`           | Trockenlauf zuerst; im `Cargo.lock` bleibt nur der eigene Block; **`VERSION_CODE` in `android/bauen.py` von Hand nachziehen** (muss über dem aus `versionName` abgeleiteten Wert liegen)                                                                                                                                                                                                                                                                                  |
| Tote Verweise finden                | `python3 tools/stand.py --pruefen`                                       | prüft alle relativen Verweise in allen `*.md` (0 tot) — das alte `tools/repo-verweise-flicken.py` **übersieht** Dateien mit Umlauten im Pfad (git quotet sie) und **schreibt**; trockener Lauf zuerst                                                                                                                                                                                                                                                                     |
| Zahlen prüfen (eine Quelle)         | `python3 tools/stand.py --pruefen` · `--testlog <datei>`                  | 0 Abweichung: `docs/STAND.md` und der Stand-Block in `README.md` stimmen mit der Messung; Exit 1 mit betroffener Zeile. `--testlog` liest die Bilanzzeile eines schon gelaufenen `tests/run.js` statt die Suite ein zweites Mal zu starten (so macht es die CI); `--ohne-tests` und `--testlog` schließen sich aus.                                                                                                                                                                                                                                                                                                                                                    |
| Klassenraum-Codec messen            | `node tools/klassenraum-probe/A-codec-probe.js`                          | erschöpfender Code-Round-Trip über 2²⁰ Nutzlasten (~250 s), schreibt `Nachweise/Klassenraum/A-codec.json`                                                                                                                                                                                                                                                                                                                                                                 |
| Klassenraum-Server bauen            | `cargo build --release` in `tools/klassenraum`                           | eine `.exe`/ein Binary **ohne jede Kiste**, `cargo test` 10/10                                                                                                                                                                                                                                                                                                                                                                                                            |
| Klassenraum-HTTP-Probe              | `pwsh -File tools/klassenraum-probe/C-http-probe.ps1`                    | 20 echte HTTP-Messungen, endet mit `20/20`, Port danach frei. PowerShell — unter Linux hier **nicht** ausgeführt.                                                                                                                                                                                                                                                                                                                                                         |

`node`, `python3` und `rustc` liegen im `PATH` (Fassungen siehe oben). `tools/test.sh` sucht in
dieser Reihenfolge: `$NODE`, die alten portablen Windows-Pfade, dann `node` aus dem `PATH` — unter
Arch Linux greift der `PATH`. `tools/stand.py` ebenso. Ein Workaround für Git-`/usr/bin` ist nicht
mehr nötig (`sh` ist hier dash/bash).

**Ehrlicher Befund (im Quelltext gemessen, 13.12.2026):** `tools/browser-linux.py` findet
Chromium/Chrome über den `PATH`; die **klickenden** Browser-Gates tun das noch nicht. Die
Kandidatenliste in `tools/starttest.py` und `EDGE` in `tools/rauch.py` nennen nur Windows-Pfade —
auf diesem Rechner brechen sie deshalb mit „kein Edge/Chrome gefunden“ ab, bis dort POSIX-Pfade
ergänzt sind. `tools/menueprobe.py` und `android/werkzeuge/mobilprobe.py` holen ihren Browser aus
`starttest.py` und sind davon mitbetroffen.

## Zeilenenden: immer LF

`.gitattributes` erzwingt `* text=auto eol=lf`; im Index **und** im Arbeitsbaum liegt LF.
Gemessen 13.12.2026: `git ls-files --eol` meldet für alle 748 Textdateien `i/lf w/lf`, **0 × CRLF**.
Vor dem Commit stichprobenartig prüfen:

```bash
git ls-files --eol <Datei>          # muss "i/lf w/lf" zeigen
file <Datei>                        # darf kein "CRLF line terminators" melden
```

Schreibt ein Werkzeug CRLF (Editor, Skript, Windows-Umgebung), wird umgewandelt (`sed -i 's/\r$//'`
oder den Editor auf LF stellen). Eine Datei **nicht** aus Git wiederherstellen, um Zeilenenden zu
reparieren — die eigenen Änderungen wären weg. Der Bau selbst schreibt LF: `bauen.py`,
`tools/einfach.py` und `tools/bilder.py` lesen mit Normalisierung und schreiben mit
`newline="\n"`.

## Arbeitsweise

- **Senkrechter Schnitt vor Breite.** Lieber eine Funktion vollständig — Modell, Simulation, Konsole, Oberfläche,
  Lehrtext, Fehlerinjektor, Ticket, Test — als fünf halbe Funktionen. Nach jedem Schritt muss etwas **spielbar** sein.
- **Wirkung vor Grün.** Ein Baustein zählt erst, wenn er im Programm vorkommt. Grüne Tests ohne Aufruf aus Ticket oder
  Oberfläche gelten als **nicht fertig**. _Belegtes Gegenbeispiel:_ Der gesamte DHCP-Pool-Modus der Konsole war seit
  1.0 wirkungslos, weil der Test nur den Prompt prüfte (gefunden 05.10.2026). Ein Test, der nur den Prompt prüft, ist
  kein Test.
- **Vertrag zuerst.** Jede Änderung an Datenformen steht zuerst in `docs/Architektur.md` (Datenform, Verhalten, Gründe,
  Trace-Format). Danach der Code.
- **Zonen statt Schwärme.** Ungestreute Agentenschwärme rissen zweimal das Limit, und drei von vier
  Teammitgliedern brachen am 05.10.2026 mitten in der Arbeit ab, ohne etwas zu hinterlassen. Deshalb
  gilt seit 13.12.2026 (A7): parallele Schreiber nur mit **disjunkten Schreibzonen**, ein Schreiber je
  Datei, Staging und Commits nur der Integrator, kein Push ohne Freigabe. Wer eine Datei außerhalb
  seiner Zone braucht, meldet sie an, statt sie zu ändern. Die drei datierten Ausnahmen **A1–A3** der
  3.0-Session stehen im [Anhang](#anhang-historische-ausnahmen-300-31102026).
- **Nach jedem Commit den Stand nachziehen.** `docs/entwicklung/Design – Spielspaß 2.0.md` (neuer Abschnitt) und
  `docs/Architektur.md` (Stand-Tabelle) müssen den echten Zustand zeigen. Kein Commit ohne Stand.
- **Tests statt Augenschein, wo es geht.** Nach jeder Änderung an `src/sim/` oder `src/modell/` zusätzlich
  `node tools/sim-stand.js` laufen lassen und jede Abweichung benennen: gewollt oder ungewollt.
- **Eine Zahlenquelle.** Zahlen in README und Doku werden **nicht** von Hand gepflegt:
  `python3 tools/stand.py` misst (echter Testlauf, Modulliste, Dateisystem) und schreibt
  `docs/STAND.md` + den markierten Block in `README.md`; `python3 tools/stand.py --pruefen` hält
  beides gegen die Messung. Historische CHANGELOG-Abschnitte bleiben unangetastet.
- **Determinismus.** Kein `Math.random` ohne Seed, kein Datum, keine Uhr in `src/sim/` und `src/cli/`.
- **Ehrlich berichten.** Stand nachzählen statt schätzen, offen sagen, was **nicht** geprüft wurde. Antworten auf
  Deutsch.

## Ablage

- `src/` – Code in Schichten: `kern` · `modell` · `sim` · `cli` · `daten` · `spiel` · `plattform` · `ui` · `stil`
- `tests/` – Tests (`sh tools/test.sh`), dazu die versionierte Simulations-Referenz `tests/sim-stand.json`
- `tools/` – Bau-, Mess- und Prüfwerkzeuge: unter anderem `test.sh`, `gate.sh` (Merge-Queue), `statik.py`
  (statische Gates), `seite.py` (Doku-Seite), `abnahme.py` (DoD), `browser-linux.py` (Browser-Smoke),
  `stand.py` (eine Zahlenquelle)
- `fremd/` – von außen übernommene Dateien; `fremd/lernmotor.js` macht das Projekt allein baubar
- `shell/` – Tauri-2-Hülle (`src-tauri/`); Linux-Bundles über `tools/linux-bauen.sh` (`.deb`, AppImage)
- `Programm/` – gebaute Programme · `Nachweise/` – Bildschirmfotos und Messdateien (**beide nicht im Git**)

## Ausnahmen, die gerade gelten

Datiert, weil sie die Verbotsliste oben berühren; alles nicht Genannte bleibt unverändert verbindlich.
Push, Tag und Release legt die Sitzung dem Nutzer **einzeln** vor; ohne Zustimmung bleibt alles lokal.

- **A4 Write-Owner und Zweige (28.11.2026, ausdrückliche Nutzerfreigabe).** Der Nutzer hat den
  Fleet-Plan freigegeben. Erlaubt sind der Arbeitszweig **`fleet/4.0`** und Unterzweige
  **`fleet/<squad>`**; pro Squad eine **disjunkte Schreibzone** (ein Schreiber je Datei), Staging und
  Commits macht nur der Integrator. Verboten bleiben `git push`, `--force`, `git reset --hard`, das
  Löschen von Zweigen und Commits auf `master`.
- **A5 Prüfkopie (28.11.2026).** Messfenster dürfen eine temporäre Prüfkopie unter
  `/tmp/opencode/` halten; dort wird nicht versioniert und nichts zurückkopiert.
- **A6 Kein Prozess-Eingriff (28.11.2026).** Regel 1 gilt unverändert auch für Browser und
  Testläufe: gestartete Prozesse werden höchstens über ihre eigene PID beendet.
- **A7 Parallele Schreib-Agenten (13.12.2026, ausdrückliche Nutzerfreigabe).** Der Nutzer hat für
  diese Sitzung mehrere **gleichzeitig schreibende Agenten mit disjunkten Zonen** freigegeben. Es
  gelten dieselben Leitplanken wie in A4: **ein Schreiber je Datei**, keine Zone wird von zwei
  Agenten bearbeitet, Staging und Commits macht **nur der Integrator**, kein Push und kein Tag ohne
  eigene Freigabe. Erzeugnisse (`docs/STAND.md`, `docs/doku/`, `Netzwerk-Labor.html`,
  `docs/index.html`, `web/`, `_site/`, `dist/`, `tests/*.json`, `src/`) werden von Agenten nicht
  angefasst. Wer einen Widerspruch in einer fremden Zone findet, meldet ihn, statt sie zu ändern.

## Anhang: historische Ausnahmen (3.0.0, 31.10.2026)

Diese drei Ausnahmen galten **nur** für die Sitzung, die Fassung **3.0.0** gebaut hat, und sind
hier nur noch als Nachweis der Herkunft festgehalten. Für die laufende Sitzung gelten sie **nicht**;
an ihre Stelle treten A4–A7 oben.

- **A1 Write-Owner (31.10.2026).** Statt „max. 5 Schreib-Owner" galten **10 Write-Owner mit
  disjunkten Globs** (kern/sim/cli/spiel/inhalt/ui/stil/tests/doku/bau), ein Schreiber je Datei;
  Staging und Commits machte der Integrator. Kein Owner schrieb in einem fremden Glob.
- **A2 Prüfkopie (31.10.2026).** Messfenster durften eine temporäre read-only Prüfkopie unter
  `%TEMP%\netlab-3.0-pruefkopie` halten (Windows). Dort wurde nicht versioniert, nichts
  zurückkopiert. Ersetzt durch A5.
- **A3 Commit-Monopol (31.10.2026).** Commits machte nur der Integrator. Fremde
  Programm-Instanzen wurden **nie** beendet (Regel 1), sondern durch einen Prüfbau mit eigener
  App-Kennung ersetzt.

## Anhang: Windows-Sonderfälle (bis 2026)

Der Arbeitsplatz ist seit 2026 Arch Linux. Die folgenden Befunde stammen von der früheren
Windows-Maschine; sie gelten nur noch, wenn jemand dort baut, und sind hier als Nachweis der
Herkunft festgehalten — nicht als Anleitung für diese Sitzung.

- **Node portabel.** Auf dem Windows-Rechner lag Node unter `C:\Program Files\nodejs\node.exe`; das
  portable Node unter `%LOCALAPPDATA%\node-portable\` war dort nicht vorhanden. `tools/test.sh`
  sucht beide Wege weiterhin, bevor es den `PATH` nimmt.
- **Git-Bash in Sandboxen.** Wurde `sh.exe` direkt aufgerufen, fehlte `dirname`, weil Git-`/usr/bin`
  nicht im `PATH` lag; verlässlich war `& "C:\Program Files\Git\bin\bash.exe" -c 'export PATH=/usr/bin:/bin:$PATH; sh tools/test.sh'`.
- **Integritätslabel der `.exe` (05.10.2026).** `Programm/Netzwerk-Labor.exe` erbte ein
  Integritätslabel „Niedrig“ (Überrest der Werkzeug-Sandbox), lief als Low-Prozess, durfte
  `%LOCALAPPDATA%` nicht beschreiben und brach beim Anlegen des WebView2-Profils ab
  (`failed to create webview`, `0x800700AA`/`0x8000FFFF`). Reparatur ohne Administratorrechte:
  `Programm/Integritaet-reparieren.cmd` oder `icacls Programm /setintegritylevel (OI)(CI)Medium /T`.
  Der alte Befund in `Design – Spielspaß 2.0.md` § 25 und in `docs/Architektur.md` ist damit
  überholt. Unter Linux entfällt das Label vollständig.
