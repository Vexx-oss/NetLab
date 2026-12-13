---
tags: [FISI, Lernspiel, Netzwerk-Labor, Plattform]
erstellt: 2026-10-01
---

# Netzwerk-Labor – Plattform-Ergebnisse

⬆️ [[10-Projekte/Lernprojekte/Netzwerk-Labor/Liesmich|Netzwerk-Labor]] · Konzept § 9.4 und § 11 (Phase 0)

**Arbeitsplatz seit 2026: Arch Linux** (Hyprland/Wayland), Hülle auf **Tauri 2**. Die Tabellen
unten sind **Messungen der Fassungen 1.0/1.1** auf einem Windows-11-Rechner und in einer
WSL-Ubuntu mit WSLg; sie bleiben als Nachweis stehen und gelten **nicht** für den heutigen
Linux-Arbeitsplatz. Was dort gemessen ist und was nicht, steht in „Linux heute“.

## Was wirklich geht (gemessen 30.09./01.10.2026, Fassungen 1.0/1.1)

Windows-Spalte: Version 1.1, getestet am 01.10.2026. Linux-Spalten: Version 1.0, getestet am
30.09./01.10.2026 auf dem damaligen Rechner (Windows 11 Pro, 1920×1200, Skalierung 125 %) und in
der WSL-Ubuntu 26.04 mit WSLg. **WSLg ist kein echtes GNOME oder KDE** – auf einem echten
Linux-Desktop kann es anders aussehen (Tray, Fensterplatzierung).

| Funktion                                                                                                             | Windows 11                                                                          | WSLg X11 (`GDK_BACKEND=x11`) | WSLg Wayland                           |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------- | -------------------------------------- |
| Programm startet, Spiel lädt, keine JS-Fehler                                                                        | ✅                                                                                  | ✅                           | ✅                                     |
| Leiste: rahmenlos, 300×56 / 320×300 (bis 1.0: 320×220)                                                               | ✅ gemessen                                                                         | ✅ (gemeldet)                | ✅ (gemeldet)                          |
| Leiste ohne Fokus, ohne Ton, ohne Pop-up                                                                             | ✅ (Fokus und Vordergrund nachgeprüft: nein)                                        | – nicht geprüft              | – nicht geprüft                        |
| Immer im Vordergrund                                                                                                 | ✅                                                                                  | ✅                           | ❌ Wayland erlaubt es Programmen nicht |
| Leiste selbst positionieren (unten rechts, je Monitor gemerkt; Ecke in den Einstellungen wählbar – seit 1.1 wirksam) | ✅                                                                                  | – nicht geprüft              | ❌ der Compositor platziert            |
| Tray-Symbol mit Punkt und Tooltip                                                                                    | ✅                                                                                  | ❌ in WSLg kein Tray-Dienst  | ❌ in WSLg kein Tray-Dienst            |
| Globales Tastenkürzel Strg+Alt+L                                                                                     | ✅ registriert                                                                      | ✅ registriert               | ❌ unter Wayland nicht möglich         |
| Autostart (still im Tray)                                                                                            | ✅ Schalter vorhanden (nicht eingeschaltet getestet)                                | ✅ ~/.config/autostart       | ✅ ~/.config/autostart                 |
| Klick-Durchlässigkeit                                                                                                | ❌ nicht eingebaut                                                                  | ❌                           | ❌                                     |
| Vollbild/Präsentation blendet die Leiste aus                                                                         | ✅ eingebaut (SHQueryUserNotificationState), nicht mit echter Präsentation getestet | ❌                           | ❌                                     |
| Systembenachrichtigungen                                                                                             | ❌ bewusst nicht eingebaut (Punkt am Tray statt Pop-up)                             | ❌                           | ❌                                     |
| Einzelinstanz (zweiter Start holt das Fenster)                                                                       | ✅ geprüft (ein Prozess bleibt)                                                     | – nicht geprüft              | – nicht geprüft                        |
| Spielstand atomar + Sicherungen (täglich 5 + „vorheriger Stand“ alle 15 min)                                         | ✅ geprüft (beschädigte Datei → vorheriger Stand geladen)                           | ✅ (gleicher Code)           | ✅                                     |
| Beschädigte Datei → Sicherung + Meldung                                                                              | ✅ geprüft (beschädigte Datei bleibt als `spielstand.beschaedigt-…json`)            | –                            | –                                      |

Wo etwas fehlt, zeigt das Programm es in den Einstellungen ausgegraut mit einem Satz Begründung
(`Plattform.kann()`); ohne Tray beendet „Schließen“ das Programm, statt es unsichtbar weiterlaufen
zu lassen.

## Linux heute (gemessen 13.12.2026)

- **System:** Arch Linux, Hyprland/Wayland. Werkzeuge im `PATH`: Node **26.13.1**, Python
  **3.14.10**, Rust **1.100.0**; Chromium und Google Chrome sind installiert (nötig für
  `tools/rauch.py` und `tools/browser-linux.py`).
- **Hülle:** Tauri **2** (`shell/src-tauri/Cargo.toml`: `tauri = "2"` mit `tray-icon`,
  `image-png`, dazu `single-instance`, `autostart`, `global-shortcut`, `dialog` — alle Version 2).
  Das gebaute Binary liegt unter `shell/src-tauri/target/release/netzwerk-labor`.
- **Tauri-CLI:** `cargo tauri` ist auf diesem Rechner **nicht** installiert (gemessen). Gebaut wird
  deshalb mit `cargo build --release --features custom-protocol`; Bundles macht
  `tools/linux-bauen.sh`.
- **Nicht gemessen:** ob das Linux-Binary startet, ob Tray, globales Kürzel und Einzelinstanz unter
  Hyprland/Wayland funktionieren, und wie hoch der Speicherverbrauch unter Linux ist. Die Zeilen
  der Tabelle oben sind Windows-/WSLg-Messungen von 1.0/1.1 und **kein** Ersatz dafür.

## Leerlauf (Windows, 30–45 s gemessen, `tools/messen.ps1`)

Historische Messung der 1.x-Reihe auf Windows; für Linux liegt **keine** Messung vor.

| Zustand          | Prozesse | CPU (alle Kerne) | Arbeitsspeicher (Working Set) | privat |
| ---------------- | -------- | ---------------- | ----------------------------- | ------ |
| Leiste           | 7        | 0,01 %           | 551 MB                        | 280 MB |
| Tray (versteckt) | 7        | 0,10 %           | 479 MB                        | 207 MB |
| Vollansicht      | 7        | 0,02 %           | 609 MB                        | 337 MB |

**Ehrlich:** Die CPU ist im Leerlauf praktisch null (Ziel erreicht). Der Speicher ist deutlich höher
als „minimal“ – das ist die WebView2 (Chromium) mit GPU-, Netzwerk- und Renderprozessen; das Working
Set zählt geteilte Seiten mehrfach. Gemessen mit eingeschaltetem Fernsteuerungs-Port (Testaufbau).
Möglicher späterer Hebel: WebView2 ohne GPU-Prozess starten (geringerer Speicher, langsamere Grafik)
– nicht eingebaut. Unter Linux trägt WebKitGTK dieselbe Rolle; gemessen ist dort nichts.

## Bauen

| Was                            | Befehl                                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web-Teil (immer zuerst)        | `python bauen.py` → `web/index.html`                                                                                                                    |
| Tests                          | `sh tools/test.sh` (Node aus dem `PATH`) bzw. `web/tests.html` im Browser                                                                               |
| Linux (Normalfall)             | `cd shell/src-tauri && cargo build --release --features custom-protocol` → `shell/src-tauri/target/release/netzwerk-labor`                              |
| Linux-Pakete                   | `tools/linux-bauen.sh` → `Programm/linux/` (Binary und `.tar.gz`; mit `cargo tauri` zusätzlich `.deb` und AppImage)                                     |
| Windows (Sonderfall)           | `cd shell/src-tauri` · `CARGO_TARGET_DIR=<Zielordner> cargo tauri build --no-bundle` → `netzwerk-labor.exe` nach `Programm/Netzwerk-Labor.exe` kopieren |
| Test im echten Programm        | `python tools/cdp.py start [pfad/zum/binary]` · `python tools/cdp.py eval "…"` · `python tools/cdp.py shot bild.png` · `python tools/cdp.py stop`       |
| Browser-Fassung (Nebenprodukt) | `python tools/paket.py` → `dist/Netzwerk-Labor-<version>-Browser.zip`                                                                                   |

Hinweis für Windows: Für `wsl … /mnt/c/…` vorher `MSYS_NO_PATHCONV=1` setzen, sonst schreibt
Git-Bash den Pfad um. Auf Linux entfällt das.

## Installiert (mit Version)

**Heute (Arch Linux, gemessen 13.12.2026):** Node 26.13.1, Python 3.14.10, Rust 1.100.0 — alle aus
dem `PATH`; dazu Chromium und Google Chrome für die Browser-Messungen. Tauri 2 ist als Bibliothek
in `shell/src-tauri` eingebunden, die Tauri-CLI **nicht** installiert.

**Historisch (1.x, Windows/WSL):** tauri-cli 2.12.0 (`cargo install`), Node 24.21.0 portabel unter
`%LOCALAPPDATA%\node-portable` (SHA256 gegen nodejs.org geprüft), Rust 1.97.1, MSVC 14.44 und
WebView2. In der WSL-Ubuntu 26.04 (als root): build-essential, pkg-config, libwebkit2gtk-4.1-dev
2.52.6, libgtk-3-dev, librsvg2-dev, libayatana-appindicator3-dev, libssl-dev, nodejs, curl, wget,
file, xdotool, wmctrl, imagemagick; Rust über rustup; tauri-cli 2. Beim AppImage-Bau lädt
tauri-cli linuxdeploy und AppRun von GitHub (tauri-apps, linuxdeploy).

## Linux-Pakete

**Stand 13.12.2026: es gibt lokal keine Linux-Pakete.** `Programm/` enthält nur die Ordner
`Endversion-1.0` und `Endversion-1.1`; ein `Programm/linux/` mit `.deb`/AppImage ist dort nicht
vorhanden (gemessen). Wer Pakete braucht, baut sie mit `tools/linux-bauen.sh` — Ergebnis ist
`Programm/linux/` mit Binary, `.deb`, AppImage (wenn `cargo tauri` und linuxdeploy verfügbar sind)
und `.tar.gz`. Ob die so gebauten Pakete starten, ist **nicht gemessen**.

**Historisch (Fassung 1.0, Windows/WSL-Bau):**

- `Netzwerk-Labor_1.0.0_amd64.deb` (Ubuntu/Debian): `sudo apt install ./Netzwerk-Labor_1.0.0_amd64.deb` – zieht WebKitGTK als Abhängigkeit.
- `Netzwerk-Labor_1.0.0_amd64.AppImage` (bringt fast alles mit): ausführbar machen (`chmod +x`), starten. Auf neueren Ubuntu-Versionen ggf. `libfuse2` installieren oder mit `--appimage-extract-and-run` starten (nicht auf einem echten Desktop geprüft).
- `netzwerk-labor` / `.tar.gz`: nacktes Binary, braucht `libwebkit2gtk-4.1-0` auf dem System.
