---
name: Sitzungsabschluss Netzwerk-Labor
wann: Am Ende jeder Arbeitssitzung im Netzwerk-Labor — vor allem, wenn etwas ausgeliefert werden soll
---

# Sitzungsabschluss: von der Änderung zur veröffentlichten Fassung

Diese Reihenfolge ist am 06.10.2026 (Fassung 1.2.2) und erneut am 07.10.2026 (Fassung 1.2.3) **ganz**
durchlaufen worden und hat beim ersten Mal drei Fehler aufgedeckt, die sonst erst nach dem Push
aufgefallen wären. In der 3.0.0-Sitzung (31.10.–01.11.2026) lief sie über sechs Integrations-Commits
(W0–W3 und W5) und drei getrennte Prüf-Gates; der Abschnitt „Beispiel: Sitzungskette einer großen
Fassung“ hält fest, was dabei anders war. Sie gilt für jede Sitzung, die den Arbeitszweig verändert.
Entwickelt wird auf **Arch Linux**; die Befehle unten sind POSIX-`sh`/`git` (gemessen 13.12.2026).
Der Windows-Sonderfall steht jeweils daneben.

## Voraussetzungen

- `AGENTS.md` gelesen. Sie verbietet `git push`, Tags und Zweigwechsel **ohne ausdrückliche
  Freigabe des Nutzers** — jede dieser Handlungen einzeln erfragen, nicht pauschal.
- Kein Prozess wird nach Namen beendet. Nur, was diese Sitzung selbst gestartet hat (PID).
- Der Nutzer entscheidet, ob überhaupt veröffentlicht wird. Ohne ihn: lokal committen, Ende.

## Die acht Schritte

### 1. Aufräumen, bevor irgendetwas gebaut wird

Ein einziges Suchen-und-Ersetzen ist **verboten**, seit `cargo check`/Änderungen passiert sind,
ist nichts mehr sicher. Stattdessen:

```bash
git status --porcelain                 # was ist überhaupt offen?
git ls-files | wc -l                   # Bestand zählen, nicht schätzen
```

- Erzeugnisse gehören nicht ins Git (`web/`, `dist/`, `android/bau/`, `shell/src-tauri/target/`,
  `Programm/*.exe`, `Programm/*.apk`, `Nachweise/`) — prüfen, dass sie draußen sind.
- Beim Verschieben von Dateien **`git mv`** benutzen (die Versionsgeschichte bleibt erhalten)
  und danach **jeden** relativen Verweis prüfen, nicht nur die offensichtlichen. Zwei Werkzeuge
  dafür liegen in `tools/`: `repo-aufraeumen.py` (verschiebt und schreibt Verweise
  neu) und `repo-verweise-flicken.py` (setzt tote Verweise gerade und prüft am Ende jede
  Markdown-Datei gegen die Wirklichkeit).

### 2. Fassung ziehen — an allen Stellen, und vorsichtig im `Cargo.lock`

```bash
python tools/fassung-ziehen.py            # Trockenlauf
python tools/fassung-ziehen.py --setzen
```

> Alle hier genannten Werkzeuge liegen in `tools/` und sind damit **versioniert** — in einem
> frischen Klon also vorhanden. Wer ein neues Werkzeug baut, legt es ebenfalls dorthin und trägt es
> in die Befehlstabelle in `AGENTS.md` ein. Unter `Nachweise/` liegt nichts, was Git kennt.

Betroffene Stellen: `bauen.py` (`VERSION`), `shell/src-tauri/Cargo.toml`,
`shell/src-tauri/tauri.conf.json`, `shell/src-tauri/Cargo.lock` (**nur** der eigene Block —
im `Cargo.lock` tragen fremde Pakete dieselbe Nummer; ein blindes Ersetzen beschädigt die
Sperrdatei), dazu die Doku: README (ZIP-Name, Fassungsangaben), `docs/Bauen.md` (Tag-Beispiel),
`android/LIESMICH.md` und `docs/Liesmich.md` (APK-Dateiname), `android/huelle/AndroidManifest.xml`
(Kommentar), `.github/workflows/release.yml` (Beispielbefehl).

Nicht anfassen: der `CHANGELOG`-Verlauf alter Fassungen, `Design`/`Plan`-Notizen (das sind
Protokolle), und `versionCode` in `android/bauen.py` — Bauzählung und Spielversion sind zwei
Zahlen.

### 3. Prüfen und bauen, in dieser Reihenfolge

```bash
sh tools/test.sh                       # erwartet: N/N grün, 0 übersprungen (Zahl: docs/STAND.md)
python tools/stand.py --pruefen         # Zahlen in docs/STAND.md und README.md gegen die Messung
python tools/seite.py --pruefen         # Doku-Seite: jede Quelle erzeugt, 0 tote Verweise
                                       # Pflicht ist docs/doku/ (versioniert); _site/ ist nur
                                       # Auslieferung (gitignoriert) und darf fehlen
python tools/seite.py                  # Doku-Seite neu bauen, DANN Frische prüfen:
git diff --exit-code docs/doku         # leer = das versionierte Erzeugnis ist aktuell
python tools/ethos.py                  # GRUEN gegen tests/stil-stand.json
python tools/klassen.py                # 0 Klassen ohne CSS-Regel
node tools/sim-stand.js                # Simulation unverändert
python bauen.py                        # src/ -> web/
python tools/einfach.py                # web/ -> docs/index.html
python tools/einfach.py --ziel Netzwerk-Labor.html
python tools/seite-pruefen.py          # docs/index.html eigenständig und mit Schriften
python android/bauen.py                # braucht ANDROID_SDK_ROOT (oder --sdk); ~5 s, endet GRUEN
```

Danach **gegenprüfen**, dass die Fassung wirklich drinsteckt:

```bash
grep -o 'const LABOR_VERSION = "[^"]*"' docs/index.html    # muss die neue Nummer zeigen
grep -o 'LABOR_BAU = "[^"]*"' docs/index.html             # Baukennung, muss zu STAND.md passen
sha256sum docs/index.html Netzwerk-Labor.html              # beide Summen müssen gleich sein
```

Die letzte Zeile ist keine Kleinigkeit: `docs/index.html` ist das, was GitHub Pages ausliefert,
`Netzwerk-Labor.html` ist der Ein-Klick-Download. **Beide müssen byte-gleich sein.**

Für die Fassung der Oberfläche (Android + Telefonmaße; `android/bau/assets/index.html` existiert nur
nach einem Android-Bau). Fehlt das SDK, entfällt der Android-Teil und wird als **„nicht gebaut“**
gemeldet — nicht als grün:

```bash
python tools/menueprobe.py --datei web/index.html --lauf
python tools/menueprobe.py --datei android/bau/assets/index.html --lauf
python android/werkzeuge/mobilprobe.py --geraet pixel7 --ausrichtung hoch,quer --lauf --mit-ansichten --port 0
```

### 4. Die Hülle — nur wenn du die Minuten hast, dann aber **messen**

Die `.exe` liegt nicht im Git. Sie wird bei jedem **Tag** vom Release-Ablauf auf
`windows-latest` gebaut und an das Release gehängt (`.github/workflows/release.yml`, zweiter
Job).

**Linux (Normalfall seit 2026).** Das Binary entsteht ohne Tauri-CLI (die ist hier nicht
installiert, gemessen 13.12.2026):

```bash
python bauen.py
(cd shell/src-tauri && cargo build --release --features custom-protocol)
# Ergebnis: shell/src-tauri/target/release/netzwerk-labor
python tools/cdp.py start shell/src-tauri/target/release/netzwerk-labor   # öffnet das Fenster mit Fernsteuerungs-Port
python tools/q-echt.py                 # MUSS laufen: erster Auftrag mit echter Maus, 0 Fehler
```

Ob dieser Start auf Linux durchläuft, ist **nicht gemessen** (gemessen ist der Windows-Weg).

**Windows (Sonderfall, 06.10.2026: 4 m 25 s).** Für einen lokalen Bau auf einem Windows-Rechner:

```bash
cd shell/src-tauri
cargo tauri build --no-bundle
cd ../..
cp shell/src-tauri/target/release/netzwerk-labor.exe Programm/Netzwerk-Labor.exe
python tools/q-echt.py                 # MUSS laufen: Fenster offen, erster Auftrag gelöst, 0 Fehler
```

Die Fassung in der Binärdatei gegenprüfen (nicht behaupten, nachsehen). Unter Windows:

```powershell
(Get-Item "Programm\Netzwerk-Labor.exe").VersionInfo | Select-Object ProductVersion, FileVersion
```

Unter Linux steht die Fassung in `shell/src-tauri/Cargo.toml` und in der Baukennung der
Einzeldatei (`docs/STAND.md`); ein Versionsfeld im Binary ist hier **nicht gemessen**.

> **Nur Windows:** Zeigt `icacls Programm\Netzwerk-Labor.exe` **kein** Integritätslabel, ist alles
> gut (Standard ist Mittel). Steht dort „Niedrig", startet die WebView2 nicht — dann
> `Programm\Integritaet-reparieren.cmd`.

### 5. Stand nachziehen — kein Commit ohne Stand

Pflicht laut `AGENTS.md`:

- `docs/CHANGELOG.md`: neuer Abschnitt mit **gemessenen** Zahlen, und am Ende die erzeugten
  Dateien mit Bytes und SHA256.
- `docs/Architektur.md`: Stand-Tabelle und, wenn sich ein Vertrag geändert hat, der Vertrag.
- `docs/entwicklung/Design – Spielspaß 2.0.md`: neuer Abschnitt — auch die **verworfenen**
  Versuche gehören hinein, sonst tritt der nächste Mensch in dasselbe Loch.
- `docs/INHALT.md`, wenn Dateien umgezogen sind.

Zahlen **nachzählen**, nicht schätzen. Wenn sich eine Datei geändert hat, ändert sich ihr
SHA256 — dann steht in der Doku der alte Wert und niemand merkt es.

### 6. Committen (lokal, ohne Freigabe)

```bash
git add <die geänderten Dateien>       # keine Erzeugnisse, keine fremden Dateien
git status --short                     # prüfen, was wirklich im Index liegt
git -c i18n.commitEncoding=UTF-8 commit -F <Nachrichtendatei>
```

- Die Nachrichtendatei nach UTF-8 schreiben und mit `-F` übergeben — `-m` verstümmelt Umlaute.
- **Vor** dem Commit prüfen, ob die Bearbeitung die **Zeilenenden** umgestellt hat. Die Falle:
  `git diff --numstat` und `--ignore-cr-at-eol` können **identisch** aussehen, obwohl der ganze
  Dateiinhalt von LF auf CRLF gedreht wurde. Verlässlich sind zwei Blicke:

  ```bash
  git ls-files --eol <Datei>   # muss "i/lf w/lf" zeigen (Repository und Arbeitsbaum)
  file <Datei>                 # darf kein "CRLF line terminators" melden
  ```

  Meldet eine der beiden Zeilen CRLF, mit `sed -i 's/\r$//' <Datei>` zurückstellen und die Datei
  **nicht** aus Git wiederherstellen (die eigenen Änderungen wären weg).

### 7. Veröffentlichen — **nur mit ausdrücklicher Freigabe**

```bash
git push origin <zweig>
git tag -a v<fassung> -m "Netzwerk-Labor <fassung>"   # Nummer aus bauen.py
git push origin v<fassung>
```

Drei Abläufe laufen dann von selbst — und man sollte wissen, was sie tun:

| Ablauf        | Auslöser              | Wirkung                                                                                                                                      |
| ------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `pruefen.yml` | Push auf `ausbau-1.2` | Tests auf GitHub                                                                                                                             |
| `seite.yml`   | Push auf `ausbau-1.2` | **veröffentlicht die Seite**: `docs/index.html`, `docs/bilder/` **und `docs/doku/`** (die ganze Doku als HTML)                               |
| `release.yml` | **Tag**               | prüft, baut das Paket, legt das Release mit den Anhängen an; ein zweiter Job auf `windows-latest` baut die `.exe` und hängt sie ebenfalls an |

**Ein Release erneut auslösen** — z. B. um die Anhänge zu erneuern, ohne ein neues Tag zu setzen:
Actions → „Release anlegen" → _Run workflow_ → Tag angeben; oder
`gh workflow run release.yml -f tag=v1.2.3`. Der Ablauf ist idempotent (er ersetzt die Anhänge).
**Gemessene Falle:** `gh release upload --clobber` scheitert beim Ersetzen gleichnamiger Anhänge mit
`HTTP 404` auf `uploads.github.com`; der Ablauf löscht sie deshalb vorher ausdrücklich, wartet 5 s und
wiederholt den Upload. Der zweite Job läuft nur, wenn der erste grün ist (`needs`) — ein rotes
Release-Ergebnis heißt also: erst den Linux-Job ansehen.

### 8. Nachmessen, was wirklich online steht

Nicht annehmen, dass ein grüner Ablauf das Richtige ausgeliefert hat:

```bash
# Ergebnis der Abläufe (ohne Token möglich)
curl -sS -H "User-Agent: NetLab" "https://api.github.com/repos/Vexx-oss/NetLab/actions/runs?per_page=10"
# Release und Anhänge
curl -sS -H "User-Agent: NetLab" "https://api.github.com/repos/Vexx-oss/NetLab/releases/latest"
# die veröffentlichte Seite gegen die eigene Datei
curl -sS -H "User-Agent: NetLab" -o /tmp/opencode/live.html "https://vexx-oss.github.io/NetLab/index.html"
sha256sum /tmp/opencode/live.html docs/index.html      # muss gleich sein
```

Zum Prüfen der Ladelinks **nur den Kopf** abfragen (`curl -sSI …`), nicht die ganze Datei laden.
Erwartet wird `Content-Disposition: attachment` — sonst ist der „Ein-Klick-Download" keiner.

## Beispiel: Sitzungskette einer großen Fassung (3.0.0, 31.10.–01.11.2026)

Große Fassungen werden in **Wellen mit eigenem Prüf-Gate** gebaut; jeder Wellen-Commit geht vor dem
Commit durch das Gate, der nächste baut darauf auf. Als belegtes Beispiel die 3.0.0-Sitzung —
die Wellen heißen W0 bis W5, die Zahl der Wellen richtet sich nach der Fassung:

| Commit    | Inhalt                                                                                       |
| --------- | -------------------------------------------------------------------------------------------- |
| `dd42723` | W0: Messbasis, Ausnahmen A1–A3, § 12 des Vertrags wiederhergestellt                          |
| `aa08057` | W1: Klassenbetrieb-Grundlage, Simulation, Inhalte, Oberfläche, Gates gehärtet                |
| `d0785d6` | W1-Hotfix: Antwort-Platzhalter verrät die Lösung nicht mehr (Z-07)                           |
| `ff06834` | W2: Klassenraum 3.0 (Sitzungen, Korrektur, Diagnose, Übersicht), Spiel/Lernkern, R12 messbar |
| `1a177b4` | W3: Klassenraum-Betrieb rund, Sichturteile behoben, Gates/CI gehärtet                        |
| (W4)      | Sicht-Matrix (12 Ansichten × 3 Breiten × 7 Themes) und Prüfprotokolle — **kein Commit**      |
| `b23c4a4` | W5: Fassungszug 3.0.0, Bildstand 3.0.0, Doku und Stand nachgezogen                           |

**Was bei einer solchen Welle zusätzlich zum Acht-Schritte-Ablauf gilt** (hier mit den Belegen der
3.0.0; für eine andere Fassung tritt `<fassung>` an ihre Stelle):

- **Ein Eingangs-Gate je Welle** mit voller Abnahmekette, danach eine letzte Welle mit Fassungszug
  und Bildstand. Die Gate-Protokolle der 3.0.0 liegen unter `Nachweise/3.0/gates/`, die Messbasis in
  `Nachweise/3.0/00-Messbasis.md` (§ 17–19).
- **R12-Ratsche:** `tools/rauch.py --r12` → `tools/ethos.py --dom --r12` → versionierte
  `tests/r12-stand.json` → `docs/STAND.md`; Zuwachs je Ansicht × Breite ist ROT, der Bestand ist
  eingefroren. Ein Wechsel des Messwegs (W1 direkt, W2 über den Rauch-Flow) wird als
  Messweg-Effekt dokumentiert, nicht als Produktänderung.
- **Werte-Gate der Doku:** `python tools/doku-claims.py --pruefen` und `--gegenprobe`; das Gate
  prüft Werte (Versionsnummern, Tag-Zahl, Bildstand, INHALT-Abdeckung) statt Musterpräsenz.
- **DoD-Gate:** `python tools/abnahme.py` (die 3.0.0 nutzte `python tools/abnahme-3.0.py`) mit
  sieben Achsen; `nicht gemessen` zählt dort wie ROT.
- **Artefakte lokal gebaut und gemessen** (Einzeldatei, Browser-ZIP, Hülle, APK); Veröffentlichung
  erst nach Freigabe. Werte und Prüfsummen der 3.0.0:
  [`Übergabe – Stand 3.0.0`](<entwicklung/Übergabe – Stand 3.0.0.md>).
- **Nicht gemessen** (3.0.0): GitHub-CI-Läufe, Live-Seite, Release-API, Keystore-Secrets,
  Geräteinstallation, Tauri-Fenster und Screenreader.

## Release — Checkliste (jede Fassung, nur mit Freigabe)

Diese Liste ist der Ablauf für die Auslieferung **einer** Fassung; `<fassung>` ist überall die
Nummer aus `bauen.py` (Beispiel: `4.1.0`). **Nichts davon passiert automatisch**, und Punkt 8 ist
eine harte Sperre: ohne ausdrückliche Freigabe des Nutzers kein Commit, kein Tag, kein Push, kein
Release.

1. **Gates grün, vollständig.** `sh tools/test.sh` („N/N grün", **0 übersprungen**, Exit 0) ·
   `python tools/klassen.py` · `node tools/sim-stand.js` · `python tools/ethos.py` ·
   `python tools/stand.py --pruefen` (Exit 0) · `python tools/seite.py --pruefen` (Exit 0) ·
   `git diff --exit-code docs/doku` nach `python tools/seite.py` (**leer**) ·
   `python tools/doku-claims.py --pruefen` und `--gegenprobe` (Exit 0) ·
   `python tools/bilder.py --pruefen` (Exit 0) · `python tools/abnahme.py`
   (Exit 0; `nicht gemessen` zählt wie ROT).
2. **Fassung prüfen, dann ziehen** (Trockenlauf zuerst):
   `python tools/fassung-ziehen.py --pruefen` → muss **GRÜN** sein. Der Zug beginnt mit
   `--neu <fassung>` und endet erst nach Freigabe mit `--setzen`. Ob er für die geplante Fassung
   schon gelaufen ist, sagt `--pruefen` — nicht die Erinnerung.
3. **Android-Bauzählung von Hand:** `VERSION_CODE` in `android/bauen.py` muss **über** dem aus
   `versionName` abgeleiteten Wert liegen; der Fassungszug ändert sie nicht. Der aktuelle Wert steht
   in `docs/STAND.md` (Android-Bauzählung) — für 4.1.0 ist es `40101`, für 3.0.0 war es `30001`.
4. **Bauen:** `python bauen.py` · `python tools/einfach.py` (schreibt `docs/index.html` **und**
   `Netzwerk-Labor.html`) · beide **byte-gleich**, **0 Außenverweise**, **Lizenzblock enthalten**.
   Die Fassung in den Erzeugnissen gegenprüfen: `LABOR_VERSION`/`LABOR_BAU` in `docs/index.html`,
   unter Windows zusätzlich `(Get-Item Programm\Netzwerk-Labor.exe).VersionInfo.ProductVersion`.
5. **Zahlen und Doku nachziehen:** `python tools/stand.py` (schreibt `docs/STAND.md` + den Block in
   `README.md`) · `python tools/stand.py --pruefen` (Exit 0) · `python tools/seite.py` ·
   `python tools/seite.py --pruefen` (Exit 0) · `git diff --exit-code docs/doku` (leer).
6. **Abnahme:** `python tools/abnahme.py`; der Browseranteil (Rauchtest, Sichtmatrix)
   läuft **nur mit Browser** — ohne Browser ist er ausdrücklich „nicht geprüft". Die Schlüsselbilder
   in `docs/bilder/` gehören auf die Fassung `<fassung>` (Herkunft: `docs/bilder/HERKUNFT.md`); die
   Sicht-Matrix einer Welle liegt unter `Nachweise/<fassung>/sicht/` (für 3.0.0:
   `Nachweise/3.0/sicht/w4/matrix`).
7. **CHANGELOG-Abschnitt `<fassung>` prüfen:** vorhanden, keine Platzhalter, Zahlen nur über
   `docs/STAND.md`. Ein Nachtrag braucht einen neuen Commit.
8. **Freigabe abwarten** (harte Sperre): Commit, Tag `v<fassung>`, `git push` und Release **nur**
   nach ausdrücklicher Zustimmung des Nutzers. Der Owner schreibt nicht selbst.
9. **Release-Inhalt:** CHANGELOG-Abschnitt als Release-Text, Anhänge `…-Browser.zip`,
   `Netzwerk-Labor.html`, `…exe`, dazu eine `SHA256SUMS`-Datei mit den Prüfsummen. Android-APK nur
   anhängen, wenn gebaut und geprüft — bei der 3.0.0 war sie lokal gebaut und signiert, die
   Entscheidung lag beim Nutzer; für 4.1.0 liegt **keine** lokal gebaute APK vor.
10. **Nachmessen** wie in Schritt 8 oben: Live-Seite hashen, Anhänge und `Content-Disposition`
    prüfen, `SHA256SUMS` gegen die heruntergeladenen Dateien rechnen.

## Harte Regeln, die aus Fehlern stammen

1. **Ein grüner Ablauf ist kein Beweis.** Nach dem Aufräumen vom 06.10.2026 scheiterte
   `seite.yml` einmalig im letzten Schritt (`deploy-pages`), obwohl an den veröffentlichten
   Dateien nichts geändert worden war. Erst prüfen (`git diff` gegen den Vorgänger-Commit,
   Live-Seite hashen), dann handeln. Ohne Token hilft kein Re-Run über die API — dann einen
   **leeren Commit mit Begründung** pushen, der den Ablauf erneut auslöst.
2. **Den Zustand nach dem Klick messen, nicht davor.** Ein Klick auf den Reiter des _bereits
   offenen_ Bereichs klappt ihn ein. Wer vor dem Klick misst, hält das Zuklappen für leeren
   Inhalt. (Hat in dieser Sitzung zweimal zu falschen Befunden geführt.)
3. **`display:none` heißt „nicht messbar".** Ein unsichtbares Element liefert für jedes Rechteck 0. Zum Messen `visibility:hidden` und Animationen aus.
4. **Nichts behaupten, was nicht in dieser Sitzung gemessen wurde.** „Nicht geprüft" darf
   dastehen — es ist ehrlicher als eine geglättete Zusammenfassung.
5. **Der Nutzer entscheidet über Veröffentlichung.** Push, Tag und Release je einzeln freigeben
   lassen; im Zweifel nur lokal committen und fragen.
6. **Zwei Zähler, zwei Bedeutungen — nicht verwechseln** (09.10.2026). Der Schalter in der
   Oberfläche heißt **„Subagent parallelism limit"** und steuert `maxActiveSubagents` (gleichzeitige
   Subagenten, Profilwert **16**). Die **Team-Größe** ist etwas anderes: `maxMembers` im Bundle
   `@deepseek-ai/dsh-experimental-agent-team`. Das Profil-Bundle setzte ihn hart auf **8** (der
   Standard des Plugins wäre 16), deshalb waren in der Sitzung vom 09.10.2026 nur acht
   Teammitglieder möglich — und die waren schnell belegt, weil Plätze **dauerhaft** sind (inaktive
   Mitglieder zählen weiter). Wer den einen Wert verdoppelt, ändert am anderen nichts.
   Der Patch steht seit 09.10.2026 in `~/.dsh/profiles/desktop/cordis.patch.yml` (`maxMembers: 16`).
   **`maxMembers` wird beim START gelesen und ist danach unveränderlich** („maximum immutable
   roster entries per Team") — die Änderung wirkt erst nach einem Neustart, nicht durch einen
   Profil-Neuladen. Der Menüpunkt dafür heißt **Application → „Restart App and Host"**.

## Was am Ende dastehen muss

Ein Satz je Punkt, mit Zahl:

- Fassung in allen Erzeugnissen (Browser-Einzeldatei, Hülle, `.apk`) — mit SHA256 bzw. Versionsangabe.
- Testergebnis (`N/N grün`), `ethos`, `klassen`, `sim-stand`, `seite.py --pruefen`,
  `doku-claims.py --pruefen`/`--gegenprobe`, `bilder.py --pruefen`, `abnahme.py`.
  Die Zahlen dieser Läufe stehen in `docs/STAND.md` und in den Gate-Protokollen unter
  `Nachweise/<fassung>/gates/` — nicht doppelt in Prosa.
- Was **nicht** geprüft werden konnte, ausdrücklich.
- Die Adressen, an denen es steht: Seite, Release, Anhänge.
- Ein Übergabetext in `docs/entwicklung/` (für 3.0.0:
  [`Übergabe – Stand 3.0.0`](<entwicklung/Übergabe – Stand 3.0.0.md>)).
