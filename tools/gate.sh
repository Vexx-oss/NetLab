#!/bin/sh
# Merge-Queue-Gate für das Netzwerk-Labor: eine Reihenfolge, ein Abbruchpunkt.
#
#   sh tools/gate.sh             alle Schritte
#   sh tools/gate.sh --schnell   ohne Schritt 6 (Testlauf) — für schnelle Zwischenprüfungen
#
# Regeln dieses Skripts:
#   * `set -eu`, kein `set -x` (keine Spur von Zugangsdaten/Pfaden im CI-Protokoll).
#   * Jeder Schritt wird mit Nummer und Name ausgegeben.
#   * Der erste Fehler bricht ab; die Meldung nennt Nummer, Name und Exit-Code.
#   * Fehlende optionale Werkzeuge (modul-pruefen.py) sind ein HINWEIS, kein Fehler —
#     solange der Integrator sie noch nicht angelegt hat. Vorhandene Werkzeuge müssen grün sein.
#
# Die Reihenfolge ist absichtlich „billig vor teuer": Statik, Manifest und Bau zuerst, der volle
# Testlauf danach, die Zahlenquelle (stand.py) zuletzt. So kostet ein Tippfehler Sekunden statt
# Minuten. Schritt 10 ist der plattformunabhängige Browser-Smoke (Chromium/Chrome).

set -eu

cd "$(dirname "$0")/.."

SCHNELL=0
for argument in "$@"; do
  case "$argument" in
    --schnell) SCHNELL=1 ;;
    -h|--hilfe|--help)
      sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "FEHLER: unbekanntes Argument: $argument" >&2
      echo "Aufruf: sh tools/gate.sh [--schnell]" >&2
      exit 2
      ;;
  esac
done

# Python heißt auf Linux meist python3, in der Doku aber python. $PYTHON hat Vorrang.
if [ -n "${PYTHON:-}" ]; then
  PY="$PYTHON"
elif command -v python >/dev/null 2>&1; then
  PY=python
elif command -v python3 >/dev/null 2>&1; then
  PY=python3
else
  echo "FEHLER: kein Python gefunden (python/python3)." >&2
  exit 1
fi

schritt() {
  nr=$1
  name=$2
  shift 2
  echo ""
  echo "== Schritt $nr: $name =="
  if "$@"; then
    echo "-- Schritt $nr grün: $name"
  else
    code=$?
    echo "" >&2
    echo "ABBRUCH: Schritt $nr ($name) ist fehlgeschlagen (Exit $code)." >&2
    exit "$code"
  fi
}

echo "Merge-Queue-Gate — $(date '+%Y-%m-%d %H:%M:%S')"
echo "Python: $PY"

schritt 1 "Statische Gates (src/)" "$PY" tools/statik.py

echo ""
echo "== Schritt 2: Modul-Manifest =="
if [ -f tools/modul-pruefen.py ]; then
  if "$PY" tools/modul-pruefen.py; then
    echo "-- Schritt 2 grün: Modul-Manifest"
  else
    code=$?
    echo "" >&2
    echo "ABBRUCH: Schritt 2 (Modul-Manifest) ist fehlgeschlagen (Exit $code)." >&2
    exit "$code"
  fi
else
  echo "HINWEIS: tools/modul-pruefen.py fehlt — Schritt 2 übersprungen (legt der Integrator an)."
fi

schritt 3 "Bauen (Browser-Fassung)" "$PY" bauen.py
schritt 4 "Einzeldatei bauen (docs/index.html)" "$PY" tools/einfach.py
schritt 5 "Einzeldatei bauen (Wurzel)" "$PY" tools/einfach.py --ziel Netzwerk-Labor.html

if [ "$SCHNELL" -eq 1 ]; then
  echo ""
  echo "== Schritt 6: Tests (übersprungen: --schnell) =="
else
  schritt 6 "Tests (headless)" sh tools/test.sh
fi

schritt 7 "Simulation gegen den Referenzstand" node tools/sim-stand.js
schritt 8 "Klassen im JS gegen CSS" "$PY" tools/klassen.py
schritt 9 "Regelwerk (Minimalismus)" "$PY" tools/ethos.py
schritt 10 "Stand prüfen (eine Zahlenquelle)" "$PY" tools/stand.py --pruefen

echo ""
echo "== Schritt 11: Einzeldatei prüfen =="
if "$PY" tools/einfach.py --help 2>&1 | grep -q -- "--pruefen"; then
  if "$PY" tools/einfach.py --pruefen; then
    echo "-- Schritt 11 grün: Einzeldatei prüfen"
  else
    code=$?
    echo "" >&2
    echo "ABBRUCH: Schritt 11 (Einzeldatei prüfen) ist fehlgeschlagen (Exit $code)." >&2
    exit "$code"
  fi
else
  echo "HINWEIS: tools/einfach.py hat kein --pruefen — Schritt 11 übersprungen."
fi

schritt 12 "Browser-Smoke (Chromium/Chrome headless)" "$PY" tools/browser-linux.py

echo ""
echo "GATE GRÜN: alle Schritte bestanden."
