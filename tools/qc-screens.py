#!/usr/bin/env python3
"""QC-Screenshots: die Oberfläche in mehreren Breiten öffnen, jeden Dock-Eintrag anzeigen,
Bildschirmfotos ablegen und Layout-Messwerte sammeln.

Warum: Ein grüner Test sagt nichts über abgeschnittene Texte, unterschiedlich hohe Kacheln,
verschwundene Bedienelemente oder Überlauf. Dieses Werkzeug macht die Oberfläche sichtbar und
messbar – die Bewertung macht ein QC-Agent an den Bildern und an `qc.json`.

Aufruf:
  python tools/qc-screens.py [--datei PFAD] [--out ORDNER] [--breiten 1440,1366,960,720]
  python tools/qc-screens.py --nativ-app   # nur Hinweis: native App separat mit grim

Ablauf: Chromium headless mit CDP auf einem eigenen Port, `UI.app.ansicht(name)` je Dock-Ziel,
Screenshot je Ansicht×Breite, danach Messung (Überlauf, abgeschnittene Texte, Kachelhöhen).
Kein npm, kein Playwright; `tools/cdp.py` liefert den WebSocket-Client.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

HIER = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HIER / "tools"))
import cdp  # noqa: E402

KANDIDATEN = ["chromium", "chromium-browser", "google-chrome-stable", "google-chrome"]
ZIELE = [
    "heute",
    "postfach",
    "labor",
    "subnetz",
    "training",
    "kunden",
    "wiki",
    "lernstand",
    "lehrplan",
    "pruefung40",
    "projekt",
    "shop",
]
PORT = 9400 + (os.getpid() % 300)
cdp.PORT = PORT


def browser() -> str:
    for name in KANDIDATEN:
        p = shutil.which(name)
        if p:
            return p
    raise SystemExit("FEHLER: kein Chromium/Chrome im PATH.")


def starte(seite: Path) -> subprocess.Popen:
    profil = Path(f"/tmp/opencode/qc-profil-{os.getpid()}")
    if profil.exists():
        shutil.rmtree(profil)
    profil.mkdir(parents=True, exist_ok=True)
    log = open("/tmp/opencode/qc-browser.log", "wb")
    p = subprocess.Popen(
        [
            browser(),
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            f"--remote-debugging-port={PORT}",
            f"--user-data-dir={profil}",
            "--window-size=1440,950",
            "--hide-scrollbars",
            seite.as_uri(),
        ],
        stdout=log,
        stderr=log,
        start_new_session=True,
    )
    for _ in range(60):
        try:
            with urllib.request.urlopen(
                f"http://127.0.0.1:{PORT}/json", timeout=1
            ) as r:
                if json.loads(r.read()):
                    return p
        except Exception:
            time.sleep(0.25)
    p.terminate()
    raise SystemExit("FEHLER: Chromium meldet sich nicht auf dem CDP-Port.")


def js(ws, ausdruck: str):
    a = ausdruck.strip()
    anweisung = a.startswith("return") or a.startswith("try")
    rumpf = a if anweisung else "return " + a
    r = ws.rufen(
        "Runtime.evaluate",
        {
            "expression": f"(async () => {{ {rumpf} }})()",
            "awaitPromise": True,
            "returnByValue": True,
        },
    )
    if "exceptionDetails" in r:
        raise SystemExit(
            "JS-Fehler: " + json.dumps(r["exceptionDetails"], ensure_ascii=False)[:600]
        )
    return r.get("result", {}).get("value")


def messung(ws):
    return js(
        ws,
        r"""
    (() => {
      const sichtbar = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
        return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && r.bottom > 0 && r.top < innerHeight; };
      const kurz = el => (el.className && typeof el.className === "string" ? el.className.split(/\s+/).slice(0,3).join(".") : el.tagName.toLowerCase());
      const trunc = [];
      for (const el of document.querySelectorAll("body *")) {
        if (!sichtbar(el) || !el.textContent || el.children.length > 0) continue;
        const s = getComputedStyle(el);
        const schneidet = /hidden|clip/.test(s.overflow + s.overflowX + s.overflowY) || s.webkitLineClamp !== "none";
        if (!schneidet) continue;
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
          const t = el.textContent.trim().replace(/\s+/g, " ").slice(0, 80);
          if (t) trunc.push({klasse: kurz(el), text: t, w: el.clientWidth, sw: el.scrollWidth, h: el.clientHeight, sh: el.scrollHeight});
        }
      }
      const kacheln = [];
      for (const raster of document.querySelectorAll(".bn-raster, .lern-raster")) {
        const kinder = [...raster.children].filter(sichtbar);
        const zeilen = new Map();
        for (const k of kinder) { const top = Math.round(k.getBoundingClientRect().top / 4) * 4; (zeilen.get(top) || zeilen.set(top, []).get(top)).push(k); }
        for (const [top, liste] of zeilen) if (liste.length > 1) {
          const hs = liste.map(k => Math.round(k.getBoundingClientRect().height));
          kacheln.push({top, hoehen: hs, spanne: Math.max(...hs) - Math.min(...hs)});
        }
      }
      return {
        viewport: innerWidth + "x" + innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        horizontal: document.documentElement.scrollWidth > innerWidth + 2,
        trunc: trunc.slice(0, 40),
        kacheln: kacheln.filter(x => x.spanne > 8),
        dock: [...document.querySelectorAll("[data-ansicht]")].map(e => e.getAttribute("data-ansicht")),
        fuss: (() => { const e = document.querySelector(".fuss-ebene"); return e ? e.outerHTML.slice(0, 600) : null; })(),
        ebene: (() => { const e = document.querySelector(".lb-ansicht"); const p = e && e.closest(".lb-gruppe");
          const r = p && p.getBoundingClientRect();
          return e ? {sichtbar: e.getClientRects().length > 0, text: e.textContent.trim(),
            hidden: p ? !!p.hidden : null, display: p ? getComputedStyle(p).display : null,
            rect: r ? [r.x, r.y, r.width, r.height] : null, menue: p ? p.dataset.menue : null} : null; })(),
        ebenenAlle: (() => [...document.querySelectorAll(".lb-ansicht")].map(e => { const r = e.getBoundingClientRect(); const p = e.closest(".lb-gruppe");
          return {rect: [r.x, r.y, r.width, r.height], hidden: p ? !!p.hidden : null, display: p ? getComputedStyle(p).display : null, text: e.textContent.trim()}; }))(),
      };
    })()
    """,
    )


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--datei", default=str(HIER / "web" / "index.html"))
    ap.add_argument("--out", default=str(HIER / "Nachweise" / "qc"))
    ap.add_argument("--breiten", default="1440,1366,960,720")
    args = ap.parse_args()
    seite = Path(args.datei)
    if not seite.is_file():
        raise SystemExit(f"FEHLER: {seite} fehlt — vorher `python bauen.py`.")
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    breiten = [int(x) for x in args.breiten.split(",") if x.strip()]
    p = starte(seite)
    ws = cdp.WS(cdp.seite())
    ws.rufen("Page.enable")
    ws.rufen("Runtime.enable")
    # App-Bereitschaft abwarten
    for _ in range(80):
        try:
            if js(
                ws,
                "return !!(window.UI && UI.app && document.querySelector('[data-ansicht]'))",
            ):
                break
        except Exception:
            pass
        time.sleep(0.25)
    ergebnis = {"datei": str(seite), "ansichten": {}}
    for b in breiten:
        ws.rufen(
            "Emulation.setDeviceMetricsOverride",
            {"width": b, "height": 950, "deviceScaleFactor": 1, "mobile": False},
        )
        time.sleep(0.5)
        for ziel in ZIELE:
            # Onboarding/Willkommen schließen, damit die Ansicht selbst beurteilt wird.
            js(
                ws,
                """try {
              const b = [...document.querySelectorAll("button")].find(x => /Überspringen|Los geht|Weiter/.test(x.textContent || ""));
              if (b) b.click();
              return true;
            } catch (e) { return false; }""",
            )
            time.sleep(0.2)
            ok = js(
                ws,
                f"try {{ UI.app.ansicht({json.dumps(ziel)}); return true; }} catch (e) {{ return false; }}",
            )
            if not ok:
                continue
            time.sleep(0.2)
            js(ws, """try {
              const b = [...document.querySelectorAll("button")].find(x => /Überspringen|Los geht/.test(x.textContent || ""));
              if (b) b.click();
              return true;
            } catch (e) { return false; }""")
            time.sleep(0.5)
            pfad = out / f"{ziel}-{b}.png"
            r = ws.rufen("Page.captureScreenshot", {"format": "png"})
            import base64

            pfad.write_bytes(base64.b64decode(r["data"]))
            m = messung(ws)
            ergebnis["ansichten"][f"{ziel}-{b}"] = m
            if ziel == "labor":
                # Simulation öffnen: ein echter Ping öffnet den Flugschreiber/Dock.
                try:
                    js(ws, "return (async () => { try { if (UI.labor && UI.labor.ping) await UI.labor.ping('kasse', 'drucker'); return true; } catch (e) { return String(e); } })()")
                    time.sleep(0.4)
                    js(ws, """try { const b = [...document.querySelectorAll("button")].find(x => /Ja, klappt|Ja, passt/.test(x.textContent || "")); if (b) b.click(); return true; } catch (e) { return false; }""")
                except Exception as e:
                    print("Simulation:", e)
                time.sleep(1.2)
                pfad2 = out / f"labor-sim-{b}.png"
                r2 = ws.rufen("Page.captureScreenshot", {"format": "png"})
                pfad2.write_bytes(base64.b64decode(r2["data"]))
                print(f"{pfad2}  (Simulation)")
            print(
                f"{pfad}  {'ÜBERLAUF' if m['horizontal'] else 'ok'}  trunc={len(m['trunc'])}  kacheln={len(m['kacheln'])}"
            )
    (out / "qc.json").write_text(
        json.dumps(ergebnis, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    print(f"\nQC-Daten: {out / 'qc.json'}")
    # Browser sauber schließen; danach nur die selbst gestartete Gruppe beenden.
    try:
        ws.rufen("Browser.close")
    except Exception:
        pass
    try:
        os.killpg(os.getpgid(p.pid), 15)
    except Exception:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
