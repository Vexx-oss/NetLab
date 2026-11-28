#!/usr/bin/env python3
"""Linux-Browser-Smoke ohne Playwright, npm oder Node: nur Chromium/Chrome und Python.

Warum: Die bisherigen Browser-Gates liefen nur auf Windows mit Edge. Für die Merge-Queue
auf Linux fehlte eine billige Gegenprobe, dass die gebaute Einzeldatei überhaupt startet:
Titel da, DOM plausibel groß, Screenshot nicht leer. Das ersetzt keinen Rauchtest
(tools/rauch.py prüft Klickpfade) — es verhindert nur, dass ein kaputter Bau still durchläuft.

Aufruf:
  python tools/browser-linux.py

Ablauf:
  1. Browser im PATH suchen: chromium, chromium-browser, google-chrome-stable, google-chrome.
  2. docs/index.html per file:// laden (falls nicht vorhanden: web/index.html).
  3. `--headless=new --no-sandbox --disable-gpu --virtual-time-budget=4000 --dump-dom`
     → Titel muss „Netzwerk-Labor" enthalten, DOM > 100 KB.
  4. `--screenshot=/tmp/opencode/netlab-start.png --window-size=1366,900`
     → Datei existiert, ist größer als 0 Bytes und beginnt mit der PNG-Signatur.

Ausgabe: eine Zeile `GRUEN: …` oder `ROT: …`; Exit 0/1.
Kein Prozess wird nach Namen beendet. Jeder Browseraufruf blockiert und endet selbst;
bei Zeitüberschreitung beendet subprocess.run ausschließlich das selbst gestartete Kind.
Das Browserprofil liegt unter /tmp/opencode/ (Ausnahme A5), damit nichts außerhalb des
Projekts und außerhalb von /tmp/opencode geschrieben wird.
"""

from __future__ import annotations

import html
import re
import subprocess
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

HIER = Path(__file__).resolve().parent.parent
BILDER = Path("/tmp/opencode")
SCREENSHOT = BILDER / "netlab-start.png"
PROFIL = BILDER / "netlab-browser-profil"
KANDIDATEN = ("chromium", "chromium-browser", "google-chrome-stable", "google-chrome")
DOM_MINDESTGROESSE = 100 * 1024
TIMEOUT_SEKUNDEN = 120


def finde_browser() -> str | None:
    from shutil import which

    for name in KANDIDATEN:
        pfad = which(name)
        if pfad:
            return pfad
    return None


def finde_seite() -> Path | None:
    if len(sys.argv) > 1:
        ziel = Path(sys.argv[1]).resolve()
        return ziel if ziel.is_file() else None
    for name in ("docs/index.html", "web/index.html"):
        pfad = HIER / name
        if pfad.is_file():
            return pfad
    return None


def starte(befehl: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(
        befehl,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=TIMEOUT_SEKUNDEN,
        check=False,
    )


def kurz(text: bytes, grenze: int = 400) -> str:
    lesbar = text.decode("utf-8", "replace").strip()
    return lesbar[-grenze:] if len(lesbar) > grenze else lesbar


def rot(grund: str, details: str = "") -> int:
    print(f"ROT: {grund}")
    if details:
        print(f"  {details}")
    return 1


def main() -> int:
    browser = finde_browser()
    if not browser:
        return rot(
            "kein Chromium/Chrome im PATH",
            "gesucht: " + ", ".join(KANDIDATEN),
        )

    seite = finde_seite()
    if not seite:
        return rot("weder docs/index.html noch web/index.html gefunden")

    url = seite.as_uri()
    print(f"Browser: {browser}")
    print(f"Seite:   {url}")

    BILDER.mkdir(parents=True, exist_ok=True)
    PROFIL.mkdir(parents=True, exist_ok=True)

    gemeinsam = [
        browser,
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        f"--user-data-dir={PROFIL}",
    ]

    # 1) DOM holen und prüfen
    try:
        dom_lauf = starte(
            gemeinsam
            + [
                "--virtual-time-budget=4000",
                "--dump-dom",
                url,
            ]
        )
    except subprocess.TimeoutExpired:
        return rot(f"DOM-Abruf nach {TIMEOUT_SEKUNDEN} s nicht beendet")
    except OSError as e:
        return rot("Browser konnte nicht gestartet werden", str(e))

    if dom_lauf.returncode != 0:
        return rot(
            f"DOM-Abruf Exit {dom_lauf.returncode}",
            kurz(dom_lauf.stderr),
        )

    dom_bytes = dom_lauf.stdout
    dom_text = dom_bytes.decode("utf-8", "replace")
    groesse = len(dom_bytes)
    if groesse <= DOM_MINDESTGROESSE:
        return rot(
            f"DOM zu klein: {groesse} Bytes (erwartet > {DOM_MINDESTGROESSE})",
            kurz(dom_bytes[:400]),
        )

    treffer = re.search(
        r"<title\b[^>]*>(.*?)</title>", dom_text, re.IGNORECASE | re.DOTALL
    )
    titel = html.unescape(treffer.group(1)).strip() if treffer else ""
    if "Netzwerk-Labor" not in titel:
        return rot(
            f"Titel enthält nicht „Netzwerk-Labor“: {titel!r}",
            "DOM wurde geladen, aber der Titel passt nicht.",
        )

    # 2) Screenshot schreiben und prüfen
    try:
        SCREENSHOT.unlink()
    except FileNotFoundError:
        pass
    except OSError as e:
        return rot("alter Screenshot ließ sich nicht entfernen", str(e))

    try:
        bild_lauf = starte(
            gemeinsam
            + [
                f"--screenshot={SCREENSHOT}",
                "--window-size=1366,900",
                "--virtual-time-budget=4000",
                url,
            ]
        )
    except subprocess.TimeoutExpired:
        return rot(f"Screenshot nach {TIMEOUT_SEKUNDEN} s nicht beendet")
    except OSError as e:
        return rot("Browser konnte nicht gestartet werden", str(e))

    if bild_lauf.returncode != 0:
        return rot(
            f"Screenshot Exit {bild_lauf.returncode}",
            kurz(bild_lauf.stderr),
        )
    if not SCREENSHOT.is_file():
        return rot("Screenshot wurde nicht geschrieben", str(SCREENSHOT))

    bild_bytes = SCREENSHOT.stat().st_size
    if bild_bytes <= 0:
        return rot(f"Screenshot ist leer: {SCREENSHOT}")
    with SCREENSHOT.open("rb") as f:
        signatur = f.read(8)
    if signatur != b"\x89PNG\r\n\x1a\n":
        return rot(
            f"Screenshot ist kein PNG: {SCREENSHOT}",
            f"erste Bytes: {signatur!r}",
        )

    print(f"Titel:   {titel}")
    print(f"DOM:     {groesse} Bytes (> {DOM_MINDESTGROESSE})")
    print(f"Bild:    {SCREENSHOT} ({bild_bytes} Bytes, PNG)")
    print(
        f"GRUEN: Seite lädt, Titel stimmt, DOM {groesse} Bytes, "
        f"Screenshot {bild_bytes} Bytes."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
