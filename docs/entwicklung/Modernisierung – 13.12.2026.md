# Modernisierung – 13.12.2026

Bericht der Sitzung, die das Repositorium auf den Stand 4.1.1 gebracht hat: veröffentlichen,
aufräumen, Hüllen und CI aktualisieren. Zahlen (Tests, Module, Einzeldatei, Doku-Seiten) stehen
ausschließlich in [`../STAND.md`](../STAND.md); dieser Bericht nennt nur, was er belegen kann.

## Auftrag und Umfang

Der Nutzer hat eine **komplette Modernisierung und Aktualisierung** des Repositoriums
freigegeben, ausdrücklich ohne Umbau der Spiellogik. Umfang (vom Nutzer so entschieden):

1. **Veröffentlichen** — `ausbau-1.2`, Tags, GitHub-Release, Pages.
2. **Hygiene** — CI, Doku, Repo-Standarddateien, GitHub-Profil.
3. **Stack** — Tauri-Hülle und Android-Hülle aktualisieren.

Nicht im Umfang: die sechs offenen Punkte aus [`ToDo – 4.2 UX.md`](<ToDo – 4.2 UX.md>) und ein
History-Rewrite des Repositoriums.

Der Nutzer hat für diese Sitzung parallele Schreib-Agenten mit **disjunkten Zonen** freigegeben
(neue Ausnahme **A7** in [`../../AGENTS.md`](../../AGENTS.md)); Commits, Bau, Stand und Push hat
der Integrator gemacht.

## Was geschehen ist

### 1. Veröffentlichung (4.0 und 4.1 waren nie online)

- `ausbau-1.2` von `0d513fb` auf `ed7d6f6` gepusht (6 Commits, fast-forward), Tags `v4.0.0` und
  `v4.1.0` gesetzt und gepusht. Bis dahin zeigten Release und Pages **3.1.0**.
- Pages-Lauf: grün; die Live-Seite lieferte danach den 4.1.0-Bau.
- Der **erste Release-Lauf brach ab**: `android/LIESMICH.md` und der Manifest-Kommentar nannten
  noch `versionCode 30101` statt `40101`; der Fassungs-Konsistenztest ist dabei rot, und weil er
  vor dem Bau läuft, entstand **kein** Release. Genau diese Drift behebt 4.1.1.
- Konsequenz: Die Fassung wurde auf **4.1.1** gezogen (Patch, keine neuen Spielfeatures), damit
  der Release-Lauf mit einem sauberen Tag wiederholt werden kann.
- **Ergebnis:** Release [`v4.1.1`](https://github.com/Vexx-oss/NetLab/releases/tag/v4.1.1) ist
  „latest" und trägt Browser-ZIP, Einzeldatei und die im Windows-Job gebaute
  `Netzwerk-Labor.exe` (8.700.928 B). Die Live-Seite liefert `LABOR_VERSION = "4.1.1"` mit
  Baukennung `df0013d9`. Der Android-Job scheitert am Schritt „Secrets prüfen": die
  Repository-Secrets `ANDROID_KEYSTORE_B64` und `ANDROID_KEYSTORE_PASSWORT` fehlen — bewusst
  keine Code-Änderung, das ist eine Entscheidung des Eigentümers.

### 2. CI (GitHub Actions)

- Aktionen auf die aktuellen Hauptversionen: `checkout@v7`, `setup-node@v7`, `setup-python@v7`,
  `upload-artifact@v7`, `cache@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`.
- `pruefen.yml`: `permissions: contents: read`, `timeout-minutes`; Testsuite läuft **einmal**,
  `tools/stand.py --testlog` liest das Protokoll statt die Suite ein zweites Mal zu starten.
- Frische-Gate für **beide** großen Erzeugnisse (`docs/doku`, `docs/index.html`,
  `Netzwerk-Labor.html`) — vorher wurde nur `docs/doku` verglichen.
- `release.yml`: Workflow-Eingaben über `env:` statt direkter `${{ … }}`-Interpolation in
  `run:`-Blöcken; Timeouts je Job.
- `browser.yml`: nächtlicher Lauf, Forks übersprungen.
- Dependabot für Actions, Cargo und pip.
- Flaky-Wanduhr-Schwellen in drei Testdateien entschärft: der Nachtlauf war mit **gleichem
  Commit** abwechselnd rot und grün (13.12. rot, 12.12. grün, 11.12. rot).
- **Echter CI-Fund nach dem ersten Push:** `tests/run.js` beendete den Prozess direkt nach
  `console.log`. Wenn stdout eine Pipe ist (Actions, Node 24), verschluckt `process.exit()` den
  letzten Puffer — die Bilanzzeile fehlte, `tools/zaehl-gate.js` meldete „keine Bilanzzeile" und
  der Lauf war rot, obwohl 1.530/1.530 Tests grün waren (Lauf 49168449420). Jetzt wird
  `process.exitCode` gesetzt; der nächste Lauf ist grün.

### 3. Tauri-Hülle

- Tauri 2.12.0 → **2.13.1** samt Plugins. Der Sprung war nur mit gtk/glib 0.18 → 0.19 möglich
  (wry 0.58 verlangt gtk 0.19); `cargo check --all-targets` und ein Laufzeittest mit
  `LABOR_SELBSTTEST=1` sind grün.
- `security.csp` ist nicht mehr `null`: Skripte laufen nur mit Hash, Stile bleiben inline-fähig.
- Bundle-Ziele um `nsis` ergänzt; `shell/entwickeln.sh` als Linux-Pendant zur PowerShell-Runde.
- Die Hülle bettet jetzt `web/huelle/` ein (Spiel + Schriften) statt des ganzen `web/`; die
  4,97-MB-Selbsttestseite steckt nicht mehr im Binary.

### 4. Android-Hülle

- `targetSdk`/`compileSdk` fest auf **36** (vorher „höchste installierte Plattform", also auf
  zwei Rechnern unterschiedlich), Java-Release 17.
- Edge-to-Edge über Plattform-APIs statt der seit API 30 veralteten Inset-Aufrufe; Predictive
  Back (`enableOnBackInvokedCallback` plus `OnBackInvokedDispatcher`, `onKeyDown` als Rückfall);
  Sicherungsregeln für den Spielstand statt pauschalem `allowBackup`.

### 5. Doku

- `AGENTS.md`, `docs/Bauen.md`, `Programm/PLATTFORM.md` beschreiben jetzt **Arch Linux**
  (Node, Python, Rust, Tauri 2) statt des Windows-Arbeitsplatzes; Windows bleibt als datierter
  Anhang.
- `FAQ`, `Liesmich`, `INHALT`, `README`: 4.0/4.1-Inhalte korrekt (IPv6-Routing, OSPFv2,
  WLAN-Lite, Codec v2), keine `Programm/linux/`-Zusage ohne Datei, keine PowerShell-Reste in
  der öffentlichen Anleitung.
- `Architektur.md` § 12.8 widerspricht nicht mehr § 35 (Codec: 58 v1-IDs, v2 adressiert alle 85).
- `CHANGELOG`: Tag-Liste ergänzt, UX-Umbau des 4.1-Release-Commits dokumentiert, neuer
  Abschnitt 4.1.1.
- Bilder: neue Aufnahmen aus dem 4.1.1-Bau, Beleg in `docs/bilder/HERKUNFT.md`.

### 6. Repo-Standard

- `NOTICE` (PolyForm-Kopf + fremde Bestandteile), `CODEOWNERS`, `.mailmap`, Issue-Config,
  `.nvmrc`, `.python-version`, `pyproject.toml`.
- Eine Quelle für Zeilenenden: `.gitattributes` und `.editorconfig` sagen beide LF.
- `.gitignore` um lokale Werkzeugausgaben ergänzt.

## Messungen dieser Sitzung

| Was                                                                           | Ergebnis                                         |
| ----------------------------------------------------------------------------- | ------------------------------------------------ |
| Voller Testlauf                                                               | siehe Bilanz in [`../STAND.md`](../STAND.md)     |
| `tools/statik.py`, `tools/syntax.js`, `tools/klassen.py`, `tools/ablaeufe.py` | grün                                             |
| `tools/fassung-ziehen.py --pruefen`                                           | grün (alle Fassungsstellen konsistent mit 4.1.1) |
| `cargo check --all-targets` (Tauri 2.13.1)                                    | grün, 0 Warnungen                                |
| Laufzeittest Hülle (`LABOR_SELBSTTEST=1`)                                     | Seite lädt, 0 JS-Fehler, CSP-Hash greift         |
| `python3 -m py_compile android/bauen.py`, Manifest/XML wohlgeformt            | grün                                             |

## Ehrliche Grenzen

- **Keine `.exe`, keine APK, keine Installer** wurden in dieser Sitzung gebaut: Windows-Toolchain
  und Android-SDK (`ANDROID_SDK_ROOT`, `javac`) fehlen hier; die Tauri-CLI ist nicht installiert.
  Die Hüllen sind geprüft, soweit es ohne Gerät und CLI geht.
- **Kein Gerätetest** für Edge-to-Edge, Predictive Back und die Sicherungsregeln.
- **Kein History-Rewrite**: jede alte Fassung der Einzeldatei liegt weiter im Pack (rund 172 MB
  plus ein 11,2-MB-ZIP). Ein Aufräumen wäre ein eigener Vorgang mit Force-Push.
- Die **Browser-Rauchgates** (`tools/rauch.py`, `tools/starttest.py`-Vorgänger) sind weiterhin
  Windows-lastig; lokal läuft der schlanke Smoke (`tools/browser-linux.py`), die vollen Gates
  laufen in CI auf Windows.

## Offene Punkte

1. **Android-APK:** Repository-Secrets `ANDROID_KEYSTORE_B64` und `ANDROID_KEYSTORE_PASSWORT`
   hinterlegen (der Schlüssel liegt absichtlich außerhalb des Repos), sonst bleibt der
   Android-Job rot. Ohne Schlüssel ist eine update-fähige APK nicht möglich.
2. **Browser-Gate bei 720 px ist rot — vorbestehend, nicht durch diese Fassung verursacht:**
   gemessen 14/64 auf `ed7d6f6` *und* auf 4.1.1 (identische Fälle). Die 4.2-Oberfläche legt die
   Hauptaktion bei 720 px unter die Falz; `tools/rauch.py` verlangt „ohne Scrollen sichtbar".
   Das ist offene UX-Arbeit aus `ToDo – 4.2 UX.md` (Tests für die neue Oberfläche), kein
   Regressionsbefund dieser Sitzung.
3. Der Tag `v4.1.0` existiert ohne Release (Lauf abgebrochen). Entweder löschen oder als
   historisch stehen lassen — beides ist eine Nutzerentscheidung.
3. `fleet/4.0` ist identisch mit `ausbau-1.2` (toter Zweig).
4. Restliche Wanduhr-Schwellen in `tests/spiel-postfach-lebenszyklus.test.js` und
   `tests/namen-gate.test.js` prüfen, falls der Nachtlauf erneut wackelt.
5. `master` liegt 241 Commits zurück; als eingefroren markieren oder per Fast-Forward nachziehen.
6. GitHub erkennt PolyForm weiterhin als `Other / NOASSERTION` (GitHubs Lizenzdetektor führt
   PolyForm nicht); der Lizenztext und die SPDX-Kennung in `LICENSE` sind korrekt. Kein Fehler
   im Repo, nur eine Grenze der Plattform.
