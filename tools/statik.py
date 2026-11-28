#!/usr/bin/env python3
"""Statische Gates für src/ — prüft den Quelltext, nicht das Verhalten.

Warum: Einige Versprechen des Labors sind nur als Quelltext-Eigenschaft prüfbar. „Läuft offline"
heißt: kein Netzwerkruf im Programm. „Deterministisch" heißt: keine Uhr und kein Zufall in der
Simulation. „Headless" heißt: kein DOM-Zugriff in den Schichten, die auch Node lädt. Dieses
Werkzeug macht daraus Regeln mit Datei:Zeile und einer ehrlichen Bilanz.

Aufruf:
  python tools/statik.py            alle Regeln, Exit 1 nur bei FEHLERN
  python tools/statik.py --hilfe    diese Übersicht

Regeln (F = Fehler → Exit 1, W = Warnung → kein Exit-Fehler):
  A  F  src/**: keine Netzwerk-APIs — fetch(, XMLHttpRequest, WebSocket, EventSource,
        navigator.sendBeacon. Das ist das Offline-Versprechen.
  B  F  src/sim/** und src/cli/**: kein Math.random, kein Date.now, kein new Date —
        Determinismus (AGENTS.md, „Determinismus").
  C  F  src/{kern,modell,sim,cli,daten,spiel}/**: kein document./window. — diese Schichten
        laufen headless in Node.
  D  W  src/**: console.log( (console.warn/error sind erlaubt).
  E  W  src/**: Dateien über 1600 Zeilen (God-Module wachsen sonst unbemerkt weiter).
  F  W  src/**: TODO, FIXME, XXX als Marker (Platzhaltercodes wie E-XXXX-XXX zählen nicht).
  G  F  jede .js unter src/ steht genau einmal in src/module.json. Zwei Formen werden gelesen:
        eine Dateiliste oder „schichten" mit „ordner" (dann deckt der Ordner alle seine .js ab).
        Fehlt das Manifest, wird die Regel mit klarer Meldung übersprungen (der Integrator legt es an).

Maskierung: Für A–D wird zuerst ein einfacher JS-Zustandsautomat über Kommentare, Zeichenketten,
Template-Literale und Regex-Literale gelegt; deren Inhalte werden durch Leerzeichen ersetzt,
Zeilenumbrüche bleiben stehen. Dadurch gibt es keine Fehltreffer in Kommentaren oder Texten, und
die gemeldete Zeile stimmt weiterhin. Regel F liest absichtlich den ROHEN Text — TODO-Marker
stehen meist in Kommentaren.

Bewusste, eng gefasste Ausnahmen (im Ist-Zustand nötig, hier dokumentiert):
  E1  src/kern/basis.js darf `window.__LABOR_SPEICHER__` lesen. Die Rust-Hülle setzt den
      Spielstand per Initialisierungsskript vor allen Seitenskripten; der Frühstart liest ihn
      dort (Architektur, Spielstand/Migration).
  E2  src/kern/basis.js darf `window.localStorage` lesen. Das ist der Browser-Rückfall, wenn
      die Tauri-Hülle fehlt; im Ist-Zustand steht der Zugriff im Frühstart. Das Werkzeug
      erlaubt das Mitglied dateiweit in basis.js und prüft nicht die Funktion — jede andere
      Datei und jedes andere window.-Mitglied bleibt ein Fehler.
  Keine Ausnahme gibt es für `document.` in den Headless-Schichten.

Grenze des Werkzeugs: Der Maskierer ist ein Zustandsautomat, kein vollständiger JS-Parser.
Regex-Literale werden anhand des vorangehenden Zeichens/Worts erkannt; `</script`-Sonderfälle
in HTML-Zeichenketten sind für diese Regeln ohne Bedeutung. Gemeldet wird Quelltext, nie
Laufzeitverhalten — dafür sind tests/ und tools/rauch.py zuständig.
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

HIER = Path(__file__).resolve().parent.parent
SRC = HIER / "src"

# ---------------------------------------------------------------- Regeln

NETZ_APIS = (
    ("fetch(", re.compile(r"\bfetch\s*\(")),
    ("XMLHttpRequest", re.compile(r"\bXMLHttpRequest\b")),
    ("WebSocket", re.compile(r"\bWebSocket\b")),
    ("EventSource", re.compile(r"\bEventSource\b")),
    ("navigator.sendBeacon", re.compile(r"\bnavigator\s*\.\s*sendBeacon\b")),
)

DETERMINISMUS = (
    ("Math.random", re.compile(r"\bMath\s*\.\s*random\b")),
    ("Date.now", re.compile(r"\bDate\s*\.\s*now\b")),
    ("new Date", re.compile(r"\bnew\s+Date\b")),
)

DOM_SCHICHTEN = ("kern", "modell", "sim", "cli", "daten", "spiel")
DOM_VERBOTEN = re.compile(r"\b(document|window)\s*\.\s*([A-Za-z_$][\w$]*)")

# E1/E2: nur in dieser Datei, nur diese beiden Mitglieder.
DOM_AUSNAHMEN = {
    "kern/basis.js": {"window": {"__LABOR_SPEICHER__", "localStorage"}},
}

CONSOLE_LOG = re.compile(r"\bconsole\s*\.\s*log\s*\(")
MARKER = re.compile(r"(?<![\w-])(TODO|FIXME|XXX)(?![\w-])")
ZEILEN_BUDGET = 1600

REGEX_START = set("([{,;:=!&|?+-*%~^<>")
REGEX_WOERTER = {
    "return",
    "typeof",
    "case",
    "delete",
    "void",
    "throw",
    "in",
    "of",
    "yield",
    "await",
    "instanceof",
    "do",
    "else",
}


def regex_erlaubt(text: str, i: int, vorzeichen: str) -> bool:
    """Steht das `/` an Position i für ein Regex-Literal (statt für eine Division)?"""
    if not vorzeichen or vorzeichen in REGEX_START:
        return True
    j = i - 1
    while j >= 0 and text[j].isspace():
        j -= 1
    k = j
    while k >= 0 and (text[k].isalnum() or text[k] in "_$"):
        k -= 1
    return text[k + 1 : j + 1] in REGEX_WOERTER


def maskiere(text: str) -> str:
    """Ersetzt Kommentare, Zeichenketten, Templates und Regex-Inhalte durch Leerzeichen.

    Die Länge bleibt gleich und Zeilenumbrüche bleiben stehen, damit Datei:Zeile stimmt.
    """
    aus = list(text)
    i, n = 0, len(text)
    zustand = "code"
    zeichen = ""
    vorzeichen = ""
    in_klasse = False

    def leer(pos: int) -> None:
        if text[pos] not in "\r\n":
            aus[pos] = " "

    while i < n:
        c = text[i]
        naechstes = text[i + 1] if i + 1 < n else ""

        if zustand == "code":
            if c == "/" and naechstes == "/":
                leer(i)
                leer(i + 1)
                zustand = "zeile"
                i += 2
            elif c == "/" and naechstes == "*":
                leer(i)
                leer(i + 1)
                zustand = "block"
                i += 2
            elif c in "\"'`":
                leer(i)
                zeichen = c
                zustand = "text"
                i += 1
            elif c == "/" and regex_erlaubt(text, i, vorzeichen):
                leer(i)
                zustand = "regex"
                in_klasse = False
                i += 1
            else:
                if not c.isspace():
                    vorzeichen = c
                i += 1

        elif zustand == "zeile":
            if c in "\r\n":
                zustand = "code"
                i += 1
            else:
                leer(i)
                i += 1

        elif zustand == "block":
            if c == "*" and naechstes == "/":
                leer(i)
                leer(i + 1)
                zustand = "code"
                i += 2
            else:
                leer(i)
                i += 1

        elif zustand == "text":
            if c == "\\":
                leer(i)
                if i + 1 < n:
                    leer(i + 1)
                    i += 2
                else:
                    i += 1
            elif c == zeichen:
                leer(i)
                vorzeichen = zeichen
                zustand = "code"
                i += 1
            else:
                leer(i)
                i += 1

        else:  # regex
            if c == "\\":
                leer(i)
                if i + 1 < n:
                    leer(i + 1)
                    i += 2
                else:
                    i += 1
            elif c == "[":
                in_klasse = True
                leer(i)
                i += 1
            elif c == "]":
                in_klasse = False
                leer(i)
                i += 1
            elif c == "/" and not in_klasse:
                leer(i)
                vorzeichen = "/"
                zustand = "code"
                i += 1
            elif c in "\r\n":
                # Ungültiges Regex-Literal: lieber erholen als die ganze Datei maskieren.
                zustand = "code"
                i += 1
            else:
                leer(i)
                i += 1

    return "".join(aus)


# ---------------------------------------------------------------- Manifest


def manifest_abdeckung(daten):
    """Liest die Modulquelle. Rückgabe: {"dateien", "ordner"} oder None bei unbekannter Form.

    Zwei Formen sind zulässig:
      * Dateiliste  — ["kern/basis.js", …] oder Einträge {"datei": "…"}.
      * Schichten   — {"schichten": [{"ordner": "kern", "kopf": [...], …}]}; jede Schicht
                      deckt alle *.js in ihrem Ordner ab (so legt es der Integrator an).
    "kopf"/"schluss" sind nur Reihenfolgeangaben, keine vollständige Dateiliste.
    """
    dateien: list[str] = []
    ordner: list[str] = []

    def sammle_pfade(x) -> None:
        if isinstance(x, str):
            dateien.append(x)
        elif isinstance(x, list):
            for y in x:
                sammle_pfade(y)
        elif isinstance(x, dict):
            for schluessel in ("datei", "pfad", "file", "path"):
                wert = x.get(schluessel)
                if isinstance(wert, str):
                    dateien.append(wert)
                    return
            for schluessel in (
                "module",
                "modules",
                "dateien",
                "files",
                "eintraege",
                "quellen",
            ):
                if schluessel in x:
                    sammle_pfade(x[schluessel])
                    return

    def sammle_schichten(schichten) -> None:
        for schicht in schichten:
            if not isinstance(schicht, dict):
                continue
            o = schicht.get("ordner")
            if isinstance(o, str) and o.strip() and not o.strip().startswith("@"):
                ordner.append(normalisiere(o).rstrip("/"))
            for schluessel in ("module", "modules", "dateien", "files"):
                if schluessel in schicht:
                    sammle_pfade(schicht[schluessel])

    if isinstance(daten, list):
        sammle_pfade(daten)
        return {"dateien": dateien, "ordner": ordner} if dateien else None
    if isinstance(daten, dict):
        if isinstance(daten.get("schichten"), list):
            sammle_schichten(daten["schichten"])
            return (
                {"dateien": dateien, "ordner": ordner} if (dateien or ordner) else None
            )
        for schluessel in (
            "module",
            "modules",
            "dateien",
            "files",
            "eintraege",
            "quellen",
        ):
            if schluessel in daten:
                sammle_pfade(daten[schluessel])
                return {"dateien": dateien, "ordner": ordner} if dateien else None
        # Einzelner Eintrag {"datei": "kern/basis.js", "headless": true}
        sammle_pfade(daten)
        return {"dateien": dateien, "ordner": ordner} if dateien else None
    return None


def normalisiere(eintrag: str) -> str:
    pfad = eintrag.strip().replace("\\", "/")
    while pfad.startswith("./"):
        pfad = pfad[2:]
    if pfad.startswith("src/"):
        pfad = pfad[4:]
    return pfad


# ---------------------------------------------------------------- Prüflauf


def main() -> int:
    if "--hilfe" in sys.argv or "-h" in sys.argv:
        print(__doc__)
        return 0

    dateien = sorted(p for p in SRC.rglob("*.js") if p.is_file())
    if not dateien:
        print(f"ROT: keine .js-Dateien unter {SRC}")
        return 1

    fehler: list[tuple[str, str, str, int, str]] = []
    warnungen: list[tuple[str, str, str, int, str]] = []

    def fehler_melden(regel: str, rel: str, zeile: int, text: str) -> None:
        fehler.append(("FEHLER", regel, rel, zeile, text))

    def warnung_melden(regel: str, rel: str, zeile: int, text: str) -> None:
        warnungen.append(("WARNUNG", regel, rel, zeile, text))

    ausnahmen: list[str] = []
    manifest_hinweis = ""

    # Manifest vorab lesen, damit Regel G unten nur meldet und nicht selbst bricht.
    manifest_datei = SRC / "module.json"
    manifest = None
    if manifest_datei.exists():
        try:
            rohdaten = json.loads(manifest_datei.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as e:
            fehler_melden("G Manifest", "src/module.json", 1, f"nicht lesbar: {e}")
            manifest_hinweis = (
                "Manifest vorhanden, aber nicht lesbar — Regel G konnte nicht prüfen."
            )
        else:
            manifest = manifest_abdeckung(rohdaten)
            if manifest is None:
                manifest_hinweis = (
                    "src/module.json hat eine unbekannte Form — Regel G übersprungen. "
                    'Erwartet: Dateiliste oder "schichten" mit "ordner".'
                )
    else:
        manifest_hinweis = "src/module.json fehlt — Regel G übersprungen (Manifest legt der Integrator an)."

    for pfad in dateien:
        rel = pfad.relative_to(SRC).as_posix()
        try:
            roh = pfad.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError) as e:
            fehler_melden("A–F Lesen", rel, 1, f"nicht lesbar: {e}")
            continue
        maskiert = maskiere(roh)
        zeilenzahl = len(roh.splitlines())

        # A — Netzwerk-APIs in ganz src/
        for name, muster in NETZ_APIS:
            for treffer in muster.finditer(maskiert):
                zeile = maskiert.count("\n", 0, treffer.start()) + 1
                fehler_melden(
                    "A Netzwerk-API",
                    rel,
                    zeile,
                    f"{name} ist in src/ verboten (offline)",
                )

        # B — Determinismus in sim/ und cli/
        if rel.startswith(("sim/", "cli/")):
            for name, muster in DETERMINISMUS:
                for treffer in muster.finditer(maskiert):
                    zeile = maskiert.count("\n", 0, treffer.start()) + 1
                    fehler_melden(
                        "B Determinismus",
                        rel,
                        zeile,
                        f"{name} ist in {rel.split('/')[0]}/ verboten",
                    )

        # C — kein DOM in den Headless-Schichten
        if rel.split("/")[0] in DOM_SCHICHTEN:
            for treffer in DOM_VERBOTEN.finditer(maskiert):
                objekt, mitglied = treffer.group(1), treffer.group(2)
                erlaubt = DOM_AUSNAHMEN.get(rel, {}).get(objekt, set())
                if mitglied in erlaubt:
                    zeile = maskiert.count("\n", 0, treffer.start()) + 1
                    ausnahmen.append(f"{rel}:{zeile} {objekt}.{mitglied}")
                    continue
                zeile = maskiert.count("\n", 0, treffer.start()) + 1
                fehler_melden(
                    "C DOM-Zugriff",
                    rel,
                    zeile,
                    f"{objekt}.{mitglied} in einer Headless-Schicht",
                )

        # D — console.log als Warnung
        for treffer in CONSOLE_LOG.finditer(maskiert):
            zeile = maskiert.count("\n", 0, treffer.start()) + 1
            warnung_melden(
                "D console.log", rel, zeile, "console.log( — console.warn/error nutzen"
            )

        # E — Dateigröße
        if zeilenzahl > ZEILEN_BUDGET:
            warnung_melden(
                "E Dateigröße",
                rel,
                zeilenzahl,
                f"{zeilenzahl} Zeilen (Budget {ZEILEN_BUDGET})",
            )

        # F — Marker im ROHEN Text (TODO steht meist in Kommentaren)
        for treffer in MARKER.finditer(roh):
            zeile = roh.count("\n", 0, treffer.start()) + 1
            warnung_melden("F Marker", rel, zeile, f"{treffer.group(1)} im Quelltext")

    # G — jede .js genau einmal im Manifest
    if manifest is not None:
        vorhanden = {p.relative_to(SRC).as_posix() for p in dateien}
        explizit = {
            normalisiere(e)
            for e in manifest["dateien"]
            if e.strip() and not e.strip().startswith("@")
        }
        ordner = manifest["ordner"]

        abgedeckt = set(explizit)
        for o in ordner:
            praefix = o + "/"
            abgedeckt |= {rel for rel in vorhanden if rel.startswith(praefix)}
        for rel in sorted(vorhanden - abgedeckt):
            fehler_melden("G Manifest", rel, 1, "Datei steht nicht in src/module.json")

        for name, zahl in Counter(ordner).items():
            if zahl > 1:
                fehler_melden(
                    "G Manifest",
                    "src/module.json",
                    1,
                    f'Schicht "{name}" steht {zahl}-mal im Manifest',
                )
        for name, zahl in Counter(normalisiere(e) for e in manifest["dateien"]).items():
            if zahl > 1 and name:
                fehler_melden(
                    "G Manifest",
                    "src/module.json",
                    1,
                    f'Datei "{name}" steht {zahl}-mal im Manifest',
                )

        fehlend = sorted(explizit - vorhanden)
        if fehlend:
            warnung_melden(
                "G Manifest",
                "src/module.json",
                1,
                f"{len(fehlend)} Eintrag/Einträge ohne Datei: {', '.join(fehlend[:3])}"
                + (" …" if len(fehlend) > 3 else ""),
            )

    # ------------------------------------------------------------ Ausgabe
    for eintrag in fehler + warnungen:
        art, regel, rel, zeile, text = eintrag
        print(f"{art:7} [{regel}] {rel}:{zeile}  {text}")

    if ausnahmen:
        print("\nAUSNAHMEN (bewusst, siehe Kopf dieser Datei):")
        for a in ausnahmen:
            print(f"  {a}")

    print("\nZusammenfassung")
    print(f"  Fehler:            {len(fehler)}")
    print(f"  Warnungen:         {len(warnungen)}")
    print(f"  Geprüfte Dateien:  {len(dateien)}")
    print(f"  Ausnahmen:         {len(ausnahmen)}")
    if manifest_hinweis:
        print(f"  Hinweis:           {manifest_hinweis}")

    if fehler:
        print(f"\nROT: {len(fehler)} Fehler — die Merge-Queue ist blockiert.")
        return 1
    print("\nGRUEN: keine Fehler in src/ (Warnungen blockieren nicht).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
