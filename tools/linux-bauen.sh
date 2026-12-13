#!/bin/bash
# Linux-Fassung des Netzwerk-Labors nativ bauen (Konzept § 9.5: jedes System baut nativ).
#
#   sh tools/linux-bauen.sh              # web/ frisch bauen, dann Hülle bauen
#   sh tools/linux-bauen.sh --ohne-spiel  # nur die Hülle bauen (nutzt vorhandenes web/)
#
# Voraussetzungen (Arch): base-devel rust webkit2gtk-4.1 gtk3 libayatana-appindicator
#   librsvg openssl; optional `cargo install tauri-cli --version "^2" --locked` für deb/AppImage.
# Auf Debian/Ubuntu heißen die Pakete: build-essential pkg-config libwebkit2gtk-4.1-dev
#   libgtk-3-dev librsvg2-dev libayatana-appindicator3-dev libssl-dev file.
#
# Ergebnis: Programm/linux/netzwerk-labor (Binary), dazu *.deb und – wenn möglich – *.AppImage.
set -euo pipefail

QUELLE="$(cd "$(dirname "$0")/.." && pwd)"
OHNE_SPIEL=0
for argument in "$@"; do
  case "$argument" in
    --ohne-spiel) OHNE_SPIEL=1 ;;
    -h|--hilfe|--help) sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "FEHLER: unbekanntes Argument: $argument" >&2; exit 2 ;;
  esac
done

# Rust aus rustup, falls nicht im PATH (Login-Shells laden es, Skripte nicht).
if ! command -v cargo >/dev/null 2>&1; then
  for kandidat in "${CARGO_HOME:-$HOME/.cargo}/env" "$HOME/.cargo/env"; do
    if [ -f "$kandidat" ]; then
      # shellcheck source=/dev/null
      . "$kandidat"
      break
    fi
  done
fi
command -v cargo >/dev/null 2>&1 || { echo "FEHLER: cargo nicht gefunden (rustup installieren)." >&2; exit 1; }

if [ "$OHNE_SPIEL" -eq 0 ]; then
  if command -v python3 >/dev/null 2>&1; then
    python3 "$QUELLE/bauen.py"
  else
    echo "HINWEIS: kein python3 — vorhandenes web/ wird benutzt." >&2
  fi
fi

ARBEIT="${TMPDIR:-/tmp}/netlab-linux-bau"
export CARGO_TARGET_DIR="$ARBEIT/target"
rm -rf "$ARBEIT"
mkdir -p "$ARBEIT"
cp -r "$QUELLE/shell" "$QUELLE/web" "$ARBEIT/"
rm -rf "$ARBEIT/shell/src-tauri/gen" "$ARBEIT/shell/src-tauri/target"
rm -rf "$CARGO_TARGET_DIR/release/bundle"   # alte Pakete früherer Fassungen nicht mitkopieren

cd "$ARBEIT/shell/src-tauri"
if command -v cargo-tauri >/dev/null 2>&1; then
  cargo tauri build --bundles deb,appimage || cargo tauri build --bundles deb || cargo tauri build --no-bundle
else
  echo "HINWEIS: tauri-cli fehlt — nur das Binary (kein deb/AppImage)." >&2
  cargo build --release --features custom-protocol
fi

AUS="$QUELLE/Programm/linux"
mkdir -p "$AUS"
cp "$CARGO_TARGET_DIR/release/netzwerk-labor" "$AUS/"
cp "$CARGO_TARGET_DIR"/release/bundle/deb/*.deb "$AUS/" 2>/dev/null || true
cp "$CARGO_TARGET_DIR"/release/bundle/appimage/*.AppImage "$AUS/" 2>/dev/null || true
( cd "$AUS" && tar czf netzwerk-labor-linux-x86_64.tar.gz netzwerk-labor )
ls -la "$AUS"
