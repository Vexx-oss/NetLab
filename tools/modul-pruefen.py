"""Prueft das Modul-Manifest src/module.json gegen Dateisystem und Bau.

Das Manifest ist die EINZIGE Modulquelle (bauen.py, tests/run.js, tools/sim-stand.js,
tools/texte-messen.js, tools/stand.py lesen es). Dieses Werkzeug haelt es ehrlich:

  (a) jede Datei src/**/*.js ist genau einmal gelistet,
  (b) jede gelistete Datei existiert,
  (c) keine .js-Datei liegt ausserhalb der Schichtordner (src/<schicht>/<datei>.js),
  (d) `python bauen.py --liste` stimmt in Reihenfolge und headless-Flags mit dem Manifest ueberein,
  (e) alle kopf-/schluss-Dateien existieren (und sind .js).

Aufruf:  python tools/modul-pruefen.py
Exit:    0 = gruen, 1 = Befund (jeder Befund wird benannt). Schreibt nichts.
"""

import json
import subprocess
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent.parent
SRC = HIER / "src"
MODULE_JSON = SRC / "module.json"
LERNMOTOR_KOPIE = HIER / "fremd" / "lernmotor.js"
LERNMOTOR_QUELLE = HIER.parent / "FISI-Spielhalle" / "src" / "lernmotor.js"


class Befunde:
    def __init__(self):
        self.liste = []

    def add(self, text):
        self.liste.append(text)

    def __bool__(self):
        return bool(self.liste)


def lade_manifest(befunde):
    """Manifest lesen und die Form pruefen. Gibt (fassung, schichten)."""
    if not MODULE_JSON.is_file():
        befunde.add(
            f"{MODULE_JSON.relative_to(HIER)} fehlt — sie ist die einzige Modulquelle."
        )
        return None, []
    try:
        daten = json.loads(MODULE_JSON.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        befunde.add(f"{MODULE_JSON.relative_to(HIER)} ist kein gueltiges JSON: {e}")
        return None, []
    fassung = daten.get("fassung")
    if fassung != 1:
        befunde.add(f"Manifest-Fassung ist {fassung!r}, erwartet 1.")
    schichten = daten.get("schichten")
    if not isinstance(schichten, list) or not schichten:
        befunde.add('Manifest enthaelt keine Liste "schichten".')
        return fassung, []

    sauber, gesehen = [], set()
    for i, s in enumerate(schichten):
        wo = f"Schicht #{i + 1}"
        if not isinstance(s, dict):
            befunde.add(f"{wo}: Eintrag ist kein Objekt.")
            continue
        ordner = s.get("ordner")
        if not isinstance(ordner, str) or not ordner.strip():
            befunde.add(f'{wo}: "ordner" fehlt oder ist leer.')
            continue
        wo = f"Schicht {ordner!r}"
        if ordner in gesehen:
            befunde.add(f"{wo}: doppelt im Manifest.")
        gesehen.add(ordner)
        kopf, schluss, headless = (
            s.get("kopf", []),
            s.get("schluss", []),
            s.get("headless"),
        )
        if not isinstance(kopf, list) or not all(isinstance(n, str) for n in kopf):
            befunde.add(f'{wo}: "kopf" ist keine Liste von Dateinamen.')
            kopf = []
        if not isinstance(schluss, list) or not all(
            isinstance(n, str) for n in schluss
        ):
            befunde.add(f'{wo}: "schluss" ist keine Liste von Dateinamen.')
            schluss = []
        if not isinstance(headless, bool):
            befunde.add(f'{wo}: "headless" ist kein Wahrheitswert (bool).')
            headless = False
        sauber.append(
            {"ordner": ordner, "kopf": kopf, "schluss": schluss, "headless": headless}
        )
    return fassung, sauber


def reihenfolge(kopf, schluss, alle):
    """kopf -> uebrige alphabetisch -> schluss, wie bauen.py. `alle` ist der Ordnerinhalt sortiert."""
    return (
        [n for n in kopf if n in alle]
        + [n for n in alle if n not in kopf and n not in schluss]
        + [n for n in schluss if n in alle]
    )


def erwartete_liste(schichten):
    """Ladereihenfolge laut Manifest, als [{"datei", "headless"}] wie bauen.py --liste."""
    liste = []
    for s in schichten:
        if s["ordner"] == "@lernmotor":
            liste.append({"datei": "@lernmotor", "headless": s["headless"]})
            continue
        d = SRC / s["ordner"]
        if not d.is_dir():
            continue
        alle = sorted(p.name for p in d.glob("*.js"))
        liste += [
            {"datei": f"{s['ordner']}/{n}", "headless": s["headless"]}
            for n in reihenfolge(s["kopf"], s["schluss"], alle)
        ]
    return liste


def pruefe_dateien(schichten, befunde):
    """(a), (b), (c), (e): Dateisystem gegen Manifest."""
    schichtordner = {s["ordner"] for s in schichten if s["ordner"] != "@lernmotor"}
    gelistet = []

    for s in schichten:
        ordner = s["ordner"]
        if ordner == "@lernmotor":
            if not (LERNMOTOR_KOPIE.is_file() or LERNMOTOR_QUELLE.is_file()):
                befunde.add(
                    "Lernmotor fehlt: weder fremd/lernmotor.js noch die Quelle daneben."
                )
            continue
        d = SRC / ordner
        if not d.is_dir():
            befunde.add(f"Schichtordner fehlt: src/{ordner}/")
            continue
        alle = sorted(p.name for p in d.glob("*.js"))

        # (e) kopf/schluss existieren, sind .js und stehen nicht doppelt
        for art in ("kopf", "schluss"):
            for n in s[art]:
                if not n.endswith(".js"):
                    befunde.add(f"src/{ordner}/{art}: {n!r} ist keine .js-Datei.")
                if not (d / n).is_file():
                    befunde.add(f"src/{ordner}/{art}: Datei {n!r} existiert nicht.")
        for n in sorted({n for n in s["kopf"] if n in s["schluss"]}):
            befunde.add(f"src/{ordner}: {n!r} steht in kopf UND schluss.")
        for n in s["kopf"] + s["schluss"]:
            if (s["kopf"] + s["schluss"]).count(n) > 1 and not (
                n in s["kopf"] and n in s["schluss"]
            ):
                befunde.add(f"src/{ordner}: {n!r} ist mehrfach gelistet.")

        # (a)/(b) genau einmal: kopf + uebrige + schluss == Ordnerinhalt
        reihe = reihenfolge(s["kopf"], s["schluss"], alle)
        if sorted(reihe) != alle:
            fehlt = [n for n in alle if n not in reihe]
            extra = [n for n in reihe if n not in alle]
            if fehlt:
                befunde.add(f"src/{ordner}: nicht gelistet: {', '.join(fehlt)}")
            if extra:
                befunde.add(
                    f"src/{ordner}: gelistet, aber nicht vorhanden: {', '.join(extra)}"
                )
        gelistet += [f"{ordner}/{n}" for n in reihe]

    # (c) keine .js ausserhalb src/<schicht>/<datei>.js
    vorhanden = sorted(
        p.relative_to(SRC).as_posix() for p in SRC.rglob("*.js") if p.is_file()
    )
    for rel in vorhanden:
        teile = rel.split("/")
        if len(teile) != 2 or teile[0] not in schichtordner:
            befunde.add(
                f"src/{rel}: .js-Datei ausserhalb der Schichtordner (erwartet src/<schicht>/<datei>.js)."
            )

    if sorted(gelistet) != vorhanden:
        for rel in vorhanden:
            if rel not in gelistet:
                befunde.add(
                    f"src/{rel}: existiert, ist aber in keiner Schicht gelistet."
                )
        for rel in gelistet:
            if rel not in vorhanden:
                befunde.add(f"src/{rel}: gelistet, existiert aber nicht.")
    for rel in sorted({r for r in gelistet if gelistet.count(r) > 1}):
        befunde.add(f"src/{rel}: mehrfach gelistet.")

    return gelistet


def pruefe_bau(schichten, befunde):
    """(d): `python bauen.py --liste` muss dem Manifest entsprechen."""
    soll = erwartete_liste(schichten)
    try:
        r = subprocess.run(
            [sys.executable, "bauen.py", "--liste"],
            cwd=str(HIER),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=120,
        )
    except OSError as e:
        befunde.add(f"python bauen.py --liste liess sich nicht starten: {e}")
        return
    if r.returncode != 0:
        befunde.add(
            f"python bauen.py --liste ist gescheitert (Exit {r.returncode}): {(r.stderr or '').strip()[-800:]}"
        )
        return
    try:
        ist = json.loads(r.stdout)
    except json.JSONDecodeError as e:
        befunde.add(f"python bauen.py --liste lieferte kein JSON: {e}")
        return
    if ist == soll:
        return

    befunde.add("python bauen.py --liste weicht vom Manifest ab.")
    ist_dateien, soll_dateien = (
        [e.get("datei") for e in ist],
        [e.get("datei") for e in soll],
    )
    if ist_dateien != soll_dateien:
        for i, (a, b) in enumerate(zip(ist_dateien, soll_dateien)):
            if a != b:
                befunde.add(
                    f"  erste Abweichung an Stelle {i + 1}: Bau {a!r}, Manifest {b!r}"
                )
                break
        else:
            wer = "Bau" if len(ist) < len(soll) else "Manifest"
            befunde.add(
                f"  die kuerzere Liste ({wer}) endet nach {min(len(ist), len(soll))} Eintraegen vorzeitig."
            )
        if len(ist) != len(soll):
            befunde.add(
                f"  Anzahl: Bau {len(ist)} Module, Manifest {len(soll)} Module."
            )
    for a, b in zip(ist, soll):
        if a.get("datei") == b.get("datei") and bool(a.get("headless")) != bool(
            b.get("headless")
        ):
            befunde.add(
                f"  headless-Flag fuer {a.get('datei')}: Bau {a.get('headless')}, Manifest {b.get('headless')}"
            )


def main():
    for strom in (sys.stdout, sys.stderr):
        try:
            strom.reconfigure(encoding="utf-8")
        except Exception:  # noqa: BLE001
            pass

    befunde = Befunde()
    fassung, schichten = lade_manifest(befunde)
    if schichten:
        gelistet = pruefe_dateien(schichten, befunde)
        pruefe_bau(schichten, befunde)
        gesamt = len(erwartete_liste(schichten))
        kopf = sum(len(s["kopf"]) for s in schichten)
        schluss = sum(len(s["schluss"]) for s in schichten)
        headless = sum(1 for s in schichten if s["headless"])
        print(
            f"Manifest: Fassung {fassung}, {len(schichten)} Schichten, {gesamt} Module "
            f"({len(gelistet)} Dateien in src/ + Lernmotor), {headless} headless-Schichten, "
            f"{kopf} kopf, {schluss} schluss"
        )

    if befunde:
        print(f"ROT: {len(befunde.liste)} Befund(e)")
        for b in befunde.liste:
            print("  - " + b)
        return 1
    print(
        "GRUEN: jede src/**/*.js ist genau einmal gelistet, alle gelisteten existieren, "
        "keine .js ausserhalb der Schichtordner, bauen.py --liste stimmt mit dem Manifest."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
