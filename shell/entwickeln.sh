#!/usr/bin/env bash
# Entwicklungsrunde auf Linux: den PC-Bau in Sekunden statt Minuten sehen.
#
# Pendant zu shell/entwickeln.ps1 (Windows). Dieselbe Begründung, dieselbe Reihenfolge:
#   * `python bauen.py` erzeugt web/ — die Hülle lädt web/. Ohne das zeigt das Fenster
#     den alten Stand. (Steht auch in docs/Bauen.md.)
#   * Die Hülle wird nur im Debug-Profil gebaut (Sekunden je Runde). Die Auslieferung
#     bleibt unverändert Release: `cargo build --release --features custom-protocol`
#     bzw. `cargo tauri build`.
# Gemessen in dieser Sitzung (13.12.2026): cargo check der Hülle 53,0 s nach dem
# Abhängigkeitszug auf Tauri 2.13.1; ein voller Release-Bau wurde NICHT gefahren.
#
# Aufruf:
#   shell/entwickeln.sh              # bauen (Debug) und starten
#   shell/entwickeln.sh --nur-bauen  # nur bauen
#   shell/entwickeln.sh --ohne-spiel # web/ nicht neu bauen (schnell, nimmt den alten Stand)
#
# Es wird NUR der hier selbst gestartete Prozess beendet — nie ein Prozess nach Namen
# (AGENTS.md, Regel 1). Die Einzelinstanz-Sperre der Hülle verhindert einen zweiten
# Start, solange eine andere Fassung läuft; dann endet der Start mit Exitcode 0, und
# das ist kein Fehler dieses Skripts.

set -euo pipefail

NUR_BAUEN=0
OHNE_SPIEL=0
for arg in "$@"; do
  case "$arg" in
    --nur-bauen) NUR_BAUEN=1 ;;
    --ohne-spiel) OHNE_SPIEL=1 ;;
    -h|--hilfe)
      sed -n '2,21p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo 'FEHLER: unbekannte Option „'"$arg"'“.' >&2
      echo "  Erlaubt: --nur-bauen, --ohne-spiel, --hilfe" >&2
      exit 2
      ;;
  esac
done

HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJEKT="$(cd "$HIER/.." && pwd)"
HUELLE="$HIER/src-tauri"
BIN="$HUELLE/target/debug/netzwerk-labor"

fehlt() {
  # Ein fehlendes Werkzeug ist ein Abbruchgrund mit klarem Namen, keine kryptische
  # Meldung mitten im Bau.
  if ! command -v "$1" >/dev/null 2>&1; then
    echo 'FEHLER: „'"$1"'“ ist nicht im PATH. '"$2" >&2
    exit 1
  fi
}

fehlt python3 "Ohne Python kein bauen.py. Installieren: omarchy pkg add python"
fehlt cargo "Ohne Rust kein Hüllen-Bau. Installieren: omarchy pkg add rust"

if [ ! -f "$HUELLE/Cargo.toml" ]; then
  echo "FEHLER: $HUELLE/Cargo.toml fehlt — falscher Ordner?" >&2
  exit 1
fi

if [ "$OHNE_SPIEL" -eq 0 ]; then
  echo "1) Web-Fassung bauen (python3 bauen.py)"
  # Im Projektordner bauen: bauen.py schreibt web/ relativ zu sich selbst, ruft aber
  # auch Werkzeuge mit relativen Pfaden auf.
  ( cd "$PROJEKT" && python3 bauen.py )
  if [ ! -f "$PROJEKT/web/index.html" ]; then
    echo "FEHLER: bauen.py hat web/index.html nicht erzeugt." >&2
    exit 1
  fi
else
  echo "1) Web-Fassung übersprungen (--ohne-spiel) — die Hülle nimmt den vorhandenen Stand."
  if [ ! -f "$PROJEKT/web/index.html" ]; then
    echo "FEHLER: web/index.html fehlt. Einmal ohne --ohne-spiel bauen." >&2
    exit 1
  fi
fi

echo "2) Hülle im Debug-Profil bauen (cargo build --profile dev)"
start=$(date +%s)
( cd "$HUELLE" && cargo build --profile dev )
dauer=$(( $(date +%s) - start ))
echo "   Dauer: ${dauer} s"

if [ ! -x "$BIN" ]; then
  echo "FEHLER: nicht gefunden oder nicht ausführbar: $BIN" >&2
  echo "  Erwartet wird das Debug-Binary aus Schritt 2." >&2
  exit 1
fi

if [ "$NUR_BAUEN" -eq 1 ]; then
  echo "Fertig. Ausführbar: $BIN"
  exit 0
fi

echo "3) Starten (nur diese PID wird am Ende beendet)"
# Im Vordergrund starten: das Skript endet, wenn das Fenster geschlossen wird. So gibt
# es keine PID-Verwaltung und keinen Prozess, der nach einem Abbruch weiterläuft.
set +e
"$BIN"
code=$?
set -e
echo "   Beendet mit Exitcode $code."
exit "$code"
