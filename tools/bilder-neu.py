#!/usr/bin/env python3
"""Aktuelle Doku-Bilder der Oberfläche aufnehmen (Fassung 4.1.1) — Chromium headless, CDP, ohne Playwright.

Warum ein eigenes Aufnahmewerkzeug: `tools/bilder.py` verkleinert und benennt nur; die Quell-PNGs
der 3.1.0-Runde liegen nicht mehr unter `Nachweise/`. Dieses Werkzeug erzeugt sie neu — aus genau
der Datei, die ausgeliefert wird (`docs/index.html`, Einzeldatei mit eingebetteten Schriften).

Ablauf je Lauf:
  1. Chromium aus dem PATH (chromium, chromium-browser, google-chrome-stable, google-chrome),
     headless, 1440 × 950, frisches Profil unter /tmp/opencode/ (Ausnahme A5 im AGENTS.md).
  2. `docs/` über einen lokalen HTTP-Server (127.0.0.1) laden — nicht `file://`, damit localStorage
     wie im Betrieb funktioniert. Die Datei selbst bleibt `docs/index.html`.
  3. Deterministischer Spielstand statt Zufall: `Spiel.neu()`, Postfach leeren, dann die beiden
     ersten Salon-Tickets mit FESTEN Seeds anlegen (salon-01 → 11, salon-02 → 12, dieselben Seeds
     wie `vSeed` in src/daten/tickets-1-2.js). Damit sind Geräte, Adressen und Kabel in jedem Lauf
     identisch. Theme hell, Bewegung aus, Einführung als gesehen markiert, Erststart-Karte aus.
     Die Dauer im Ergebnisbild wird für die Aufnahme auf 5:00 gesetzt — sonst hinge sie an der
     Skriptlaufzeit und zwei Läufe wären nicht byte-gleich.
  4. Die 11 Ansichten ansteuern (echte Klicks, wo die App einen Dialog öffnet), Toasts entfernen,
     zwei Frames + feste Wartezeit abwarten, PNG nach `Nachweise/4.1.1/sicht/doku/<name>.png`.
  5. `aufnahme.json` mit Browser-Kennung, Fenstergröße, SHA256 je Bild und den Abweichungen schreiben.

Kein Zufall, keine Uhrzeit im Bild. Das Datum „Kunde seit“ im Postfach-Leser ist Inhalt des
Spielstands (Tag der Kundenanlage), keine Aufnahmezeit — es steht so in der App.

Aufruf:
  python3 tools/bilder-neu.py            alle 11 Bilder neu aufnehmen
  python3 tools/bilder-neu.py --nur topologie,einstieg   (die übrigen Ansichten laufen mit, werden aber nicht geschrieben)
  python3 tools/bilder-neu.py --sichtbar (Fenster statt headless, zum Zuschauen)

Danach: `python3 tools/bilder.py` (JPGs + HERKUNFT.md) und `python3 tools/bilder.py --pruefen`.
"""

import argparse
import base64
import hashlib
import json
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
HIER = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HIER / "tools"))
import cdp  # noqa: E402  (kleiner WebSocket-Client, nur Standardbibliothek)

ZIEL = HIER / "Nachweise" / "4.1.1" / "sicht" / "doku"
BREITE, HOEHE = 1440, 950
KANDIDATEN = ("chromium", "chromium-browser", "google-chrome-stable", "google-chrome")

# Helfer im Programm: Overlays schließen, warten, Ansicht wechseln. Bewusst dieselbe Bauart wie
# tools/rauch.py (dort ist die Messhygiene belegt) — hier nur, was für ruhige Bilder nötig ist.
HELFER = r"""
window.__bild = {
  warte: ms => new Promise(r => setTimeout(r, ms)),
  /* Toasts weg — was ein Nutzer wegklickt, bevor er ein Bild „macht". */
  ruhe(){
    document.querySelectorAll('.toast').forEach(o => o.remove());
  },
  ansicht(n){ UI.app.ansicht(n); },
  /* Mitte des ersten sichtbaren Treffers — Koordinaten für echte Mausereignisse. */
  mitte(sel){
    const sichtbar = el => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return false;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") return false;
      for (let e = el; e && e !== document.body; e = e.parentElement) if (+getComputedStyle(e).opacity === 0) return false;
      return true;
    };
    const el = [...document.querySelectorAll(sel)].find(sichtbar);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  },
  /* Zwei Frames + feste Zeit: stabile Darstellung, identisch in zwei Läufen. */
  async fertig(){ await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); await this.warte(500); return true; },
};
"""

# (Name, Zieldatei) — Reihenfolge = Aufnahmereihenfolge. Die Namen entsprechen tools/bilder.py.
BILDER = [
    ("einstieg", "einstieg.png"),
    ("topologie", "topologie.png"),
    ("auftragsbogen", "auftragsbogen.png"),
    ("konsole", "konsole.png"),
    ("hilfe", "hilfe.png"),
    ("simulation", "simulation.png"),
    ("postfach", "postfach.png"),
    ("kompetenzkarte", "kompetenzkarte.png"),
    ("klassenraum", "klassenraum.png"),
    ("subnetting", "subnetting.png"),
    ("ergebnis", "ergebnis.png"),
]


class Leise(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class LeiserServer(ThreadingHTTPServer):
    """Kein Traceback-Rauschen, wenn der Browser beim Neuladen eine Verbindung abbricht."""

    def handle_error(self, request, client_address):
        pass


def freier_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def browser_finden():
    for name in KANDIDATEN:
        pfad = shutil.which(name)
        if pfad:
            return Path(pfad)
    return None


def browser_version(browser):
    """Kennung für den Nachweis (z. B. „Chromium 158.0.8127.107 Omarchy")."""
    try:
        r = subprocess.run([str(browser), "--version"], capture_output=True, text=True, timeout=20)
        return (r.stdout or r.stderr).strip() or None
    except Exception:  # noqa: BLE001
        return None


def seite_auf(port):
    for _ in range(80):
        try:
            with urllib.request.urlopen(
                f"http://127.0.0.1:{port}/json", timeout=2
            ) as r:
                for z in json.loads(r.read()):
                    if z.get("type") == "page" and "webSocketDebuggerUrl" in z:
                        return z["webSocketDebuggerUrl"]
        except Exception:
            pass
        time.sleep(0.25)
    raise SystemExit("Chromium meldet sich nicht auf dem Fernsteuerungs-Port")


class Seite:
    """Eine CDP-Sitzung mit JS-Auswertung, echter Maus und Bildschirmfoto."""

    def __init__(self, ws_url):
        self.ws = cdp.WS(ws_url)
        self.ws.fehler = []
        self.ws.rufen("Runtime.enable")
        self.ws.rufen("Page.enable")

    def js(self, ausdruck):
        r = self.ws.rufen(
            "Runtime.evaluate",
            {
                "expression": f"(async () => {{ return {ausdruck} }})()",
                "awaitPromise": True,
                "returnByValue": True,
            },
        )
        if "exceptionDetails" in r:
            d = r["exceptionDetails"]
            raise RuntimeError(
                (d.get("exception", {}).get("description") or d.get("text") or "?")[
                    :400
                ]
            )
        return r.get("result", {}).get("value")

    def groesse(self, b, h):
        self.ws.rufen(
            "Emulation.setDeviceMetricsOverride",
            {"width": b, "height": h, "deviceScaleFactor": 1, "mobile": False},
        )
        time.sleep(0.3)

    def maus(self, typ, x, y, knoepfe=0, anzahl=0):
        self.ws.rufen(
            "Input.dispatchMouseEvent",
            {
                "type": typ,
                "x": x,
                "y": y,
                "button": "left" if typ != "mouseMoved" or knoepfe else "none",
                "buttons": knoepfe,
                "clickCount": anzahl,
                "pointerType": "mouse",
            },
        )

    def klick(self, x, y):
        self.maus("mouseMoved", x, y)
        self.maus("mousePressed", x, y, 1, 1)
        self.maus("mouseReleased", x, y, 0, 1)

    def ziehen(self, a, b, schritte=14):
        """Kabel wie mit der Hand: hinfahren, drücken, in Schritten zum Ziel, loslassen."""
        self.maus("mouseMoved", *a)
        time.sleep(0.12)
        self.maus("mousePressed", *a, 1, 1)
        for i in range(1, schritte + 1):
            self.maus(
                "mouseMoved",
                a[0] + (b[0] - a[0]) * i / schritte,
                a[1] + (b[1] - a[1]) * i / schritte,
                1,
            )
            time.sleep(0.02)
        time.sleep(0.05)
        self.maus("mouseReleased", *b, 0, 1)

    def neu_laden(self, url):
        self.ws.rufen("Page.navigate", {"url": url})
        for _ in range(80):
            time.sleep(0.25)
            try:
                if self.js(
                    "typeof Spiel !== 'undefined' && !!Spiel._st && typeof UI !== 'undefined' && !!UI.app"
                ):
                    break
            except RuntimeError:
                pass
        time.sleep(0.6)
        self.js(HELFER.strip().rstrip(";") + ", true")

    def foto(self, pfad):
        r = self.ws.rufen("Page.captureScreenshot", {"format": "png"})
        pfad.parent.mkdir(parents=True, exist_ok=True)
        pfad.write_bytes(base64.b64decode(r["data"]))
        return pfad


# Deterministischer Spielstand: Theme hell, keine Bewegung, Einführung gesehen; danach Postfach
# mit zwei festen Seeds. Die Seeds sind die `vSeed` der Tickets (salon-01: 11, salon-02: 12) —
# damit entsteht dasselbe Netz wie im festen Ticket, nur ohne Zeit-Zufall in `Spiel.neuerSeed`.
ZUSTAND_JS = r"""(() => {
  const e = store.get('einst', {}) || {};
  e.thema = 'hell'; e.bewegung = 'aus';
  e.tour = Object.assign({}, e.tour || {}, {gesehen: true});
  e.vorhersage = false;
  store.set('einst', e); store.sofort();
  Spiel.neu();
  const st = Spiel.st;
  st.postfach = []; st.angebot = []; st.aktiv = null;
  st.einstieg.fertig = true; st.stufe = 1;
  const a = Spiel.instanzErstellen({ticketId: 'salon-01', seed: 11, quelle: 'postfach'});
  Spiel.instanzErstellen({ticketId: 'salon-02', seed: 12, quelle: 'postfach'});
  UI.app.themaAnwenden();
  UI.app.status({euro: 0, ruf: 0, stufe: 1, offen: 2});
  UI.app.ansicht('heute');
  return {postfach: Spiel.postfach().map(i => i.ticketId + ':' + i.seed), aktiv: st.aktiv,
          stufe: st.stufe, thema: document.documentElement.dataset.theme,
          tour: !!document.querySelector('.onb-huelle'), mappe: !!(UI.spiel._S && UI.spiel._S.mappe.offen)};
})()"""


def aufnehmen(s, name):
    """Eine Ansicht ansteuern, auf Ruhe warten und als PNG ablegen. Gibt eine Notiz zurück."""
    notiz = ""
    if name == "einstieg":
        # Heute-Karte, Auftrag noch NICHT geöffnet -> „Annehmen“ wie beim ersten Start.
        s.js("__bild.ansicht('heute')")
    elif name == "topologie":
        # Erster Auftrag öffnen (echter Klick), Auftragsbogen einmal schließen -> freie Fläche.
        s.js(
            "(async () => { document.querySelector('.hb-annehmen').click(); await __bild.warte(900); return true; })()"
        )
        s.js(
            "(async () => {"
            " const b = [...document.querySelectorAll('.am-mappe button')].find(x => /Los geht/.test(x.textContent));"
            " if (b) b.click();"
            " try { UI.spiel.mappeZu(); } catch (e) {}"
            " await __bild.warte(600); return true; })()"
        )
        s.js("__bild.ansicht('labor')")
    elif name == "auftragsbogen":
        s.js(
            "(async () => { document.querySelector('.am-lesen').click(); await __bild.warte(500); return true; })()"
        )
    elif name == "konsole":
        s.js(
            "(async () => {"
            " const r = Object.values(UI.labor.netz.geraete).find(g => g.typ === 'router');"
            " UI.terminal.oeffnen(r.id); await __bild.warte(900); return true; })()"
        )
    elif name == "hilfe":
        # Über das ⋯-Menü, wie ein Nutzer; dann zwei Sprossen weiter bis „Nächste Diagnose“ (Stufe 2).
        s.js(
            "(async () => { document.querySelector('.am-mehr').click(); await __bild.warte(300);"
            " const e = [...document.querySelectorAll('button')].find(x => /Hilfeleiter/.test(x.textContent));"
            " if (!e) throw new Error('Menüeintrag „Hilfeleiter“ fehlt'); e.click(); await __bild.warte(500); return true; })()"
        )
        for _ in range(2):
            s.js(
                "(async () => {"
                " const k = document.querySelector('.sp-hilfe .sp-hilfe-fuss button.knopf.primaer');"
                " if (!k) throw new Error('Hauptknopf der Hilfeleiter fehlt'); k.click(); await __bild.warte(500); return true; })()"
            )
        stufe = s.js("(() => UI.spiel.inst.hilfeStufe)()")
        notiz = f"Hilfeleiter auf Sprosse {stufe}"
    elif name == "simulation":
        # Erster Ping im Störungsnetz (Kabel der Kasse fehlt) -> Flugschreiber mit Grund.
        s.js("Spiel.einstSetzen('vorhersage', false)")
        r = s.js(
            "(() => { const p = UI.labor.ping('kasse', 'drucker');"
            " return p ? {antworten: (p.antworten || []).filter(a => a.ok).length, ereignisse: (p.trace && p.trace.ereignisse || []).length} : null; })()"
        )
        if not r or not r.get("ereignisse"):
            raise RuntimeError("Ping lieferte keine Aufzeichnung")
        notiz = f"Ping Kasse → Drucker: {r['antworten']} Antworten, {r['ereignisse']} Ereignisse"
        s.js(
            "(async () => { await __bild.warte(700); document.querySelectorAll('.toast').forEach(o => o.remove()); return true; })()"
        )
    elif name == "postfach":
        s.js("__bild.ansicht('postfach')")
        s.js(
            "(async () => {"
            " const k = [...document.querySelectorAll('.sp-mail')].find(x => /Kasse ohne Netz/.test(x.textContent));"
            " if (k) { k.click(); await __bild.warte(400); } return true; })()"
        )
    elif name == "kompetenzkarte":
        s.js("__bild.ansicht('lernstand')")
    elif name == "klassenraum":
        s.js("__bild.ansicht('klassenraum')")
    elif name == "subnetting":
        s.js("__bild.ansicht('subnetz')")
    elif name == "ergebnis":
        # Kabel Kasse → Switch mit echten Mausereignissen, dann die Abnahme klicken.
        s.js(
            "(async () => {"
            " [...document.querySelectorAll('.lb-overlay-zu')].forEach(z => z.click());"
            " try { UI.spiel.mappeZu(); } catch (e) {}"
            " if (!UI.spiel.inst) { const b = document.querySelector('.hb-annehmen'); if (b) b.click(); await __bild.warte(900); }"
            " UI.app.ansicht('labor'); await __bild.warte(600);"
            " try { UI.spiel.mappeZu(); } catch (e) {}"
            " UI.labor.werkzeug('kabel'); await __bild.warte(300); return true; })()"
        )
        lage = s.js("""(() => {
          const sw = Object.values(UI.labor.netz.geraete).find(g => g.typ === 'switch');
          return {swId: sw && sw.id,
                  kasse: __bild.mitte('.lb-svg g.ger[data-id="kasse"] .ger-treffer'),
                  sw: sw && __bild.mitte(`.lb-svg g.ger[data-id="${sw.id}"] .ger-treffer`)};
        })()""")
        if not lage or not lage.get("kasse") or not lage.get("sw"):
            raise RuntimeError("Kasse/Switch nicht auf der Fläche gefunden")
        s.ziehen(lage["kasse"], lage["sw"])
        time.sleep(0.7)
        kabel = s.js(
            f"(() => UI.labor.netz.kabel.some(k => [k.a.geraet, k.b.geraet].sort().join() === ['kasse', {json.dumps(lage['swId'])}].sort().join()))()"
        )
        if not kabel:
            raise RuntimeError("Kabel Kasse → Switch wurde nicht gelegt")
        pkt = s.js(
            "(() => { const e = document.querySelector('.sp-abnahme');"
            " if (!e) return null; const r = e.getBoundingClientRect();"
            " return [r.left + r.width / 2, r.top + r.height / 2]; })()"
        )
        if not pkt:
            raise RuntimeError("Abnahme-Knopf nicht sichtbar")
        # Dauer im Ergebnisbild festnageln: 5:00 statt der zufälligen Skriptlaufzeit. Die Abnahme
        # addiert danach nur noch die Zeit seit der letzten Arbeit — die setzen wir auf jetzt.
        s.js(
            "(() => { const i = UI.spiel.inst; i.zeitMs = 300000;"
            " const lz = Spiel.laufzeit(i); lz.letzteArbeit = jetzt(); return true; })()"
        )
        s.klick(*pkt)
        s.js(
            "(async () => { for (let i = 0; i < 80 && !document.querySelector('.sp-ergebnis'); i++) await __bild.warte(100); return true; })()"
        )
        erg = s.js(
            "(() => { const e = document.querySelector('.sp-ergebnis');"
            " return e ? {bestanden: !e.classList.contains('nicht'), text: e.innerText.replace(/\\s+/g, ' ').slice(0, 80)} : null; })()"
        )
        if not erg:
            raise RuntimeError("Ergebnis-Fenster erschien nicht")
        if not erg.get("bestanden"):
            raise RuntimeError(f"Abnahme nicht bestanden: {erg.get('text')}")
        notiz = "Abnahme bestanden: " + erg["text"]
    else:
        raise SystemExit(f"Unbekanntes Bild: {name}")

    # Ruhe: Toasts weg, zwei Frames + feste Zeit; danach das Bild.
    s.js(
        "(async () => { __bild.ruhe(); await __bild.fertig(); __bild.ruhe(); return true; })()"
    )
    return notiz


def aufraeumen(s, name):
    """Nach dem Bild die eigens geöffnete Fläche schließen — der nächste Schritt startet sauber."""
    if name == "auftragsbogen":
        s.js("(() => { try { UI.spiel.mappeZu(); } catch (e) {} return true; })()")
    elif name == "konsole":
        s.js(
            "(() => { const z = document.querySelector('.lb-terminal-overlay .lb-overlay-zu'); if (z) z.click(); return true; })()"
        )
    elif name == "hilfe":
        s.js(
            "(() => { const b = [...document.querySelectorAll('.sp-hilfe button')].find(x => x.textContent.trim() === 'Schließen'); if (b) b.click(); return true; })()"
        )
    elif name == "simulation":
        s.js(
            "(() => { const z = document.querySelector('.lb-sim-overlay .lb-overlay-zu'); if (z) z.click(); return true; })()"
        )
    time.sleep(0.3)


def main():
    ap = argparse.ArgumentParser(description="Doku-Bilder der Fassung 4.1.1 aufnehmen")
    ap.add_argument("--nur", help="nur diese Bilder schreiben (Komma-getrennt); die übrigen Ansichten werden trotzdem durchlaufen, damit der Zustand gleich bleibt")
    ap.add_argument(
        "--sichtbar", action="store_true", help="mit Fenster statt headless"
    )
    ap.add_argument("--browser", help="Pfad zu Chromium/Chrome")
    a = ap.parse_args()

    if not (HIER / "docs" / "index.html").is_file():
        raise SystemExit(
            "docs/index.html fehlt — zuerst python3 bauen.py und python3 tools/einfach.py"
        )

    auswahl = BILDER
    if a.nur:
        wollen = {x.strip() for x in a.nur.split(",") if x.strip()}
        auswahl = [b for b in BILDER if b[0] in wollen]
        unbekannt = wollen - {b[0] for b in BILDER}
        if unbekannt:
            raise SystemExit("Unbekannte Bilder: " + ", ".join(sorted(unbekannt)))

    browser = Path(a.browser) if a.browser else browser_finden()
    if not browser or not browser.exists():
        raise SystemExit(
            "Kein Chromium/Chrome gefunden (gesucht: " + ", ".join(KANDIDATEN) + ")"
        )

    ZIEL.mkdir(parents=True, exist_ok=True)
    port = freier_port()
    server = LeiserServer(
        ("127.0.0.1", port), partial(Leise, directory=str(HIER / "docs"))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    profil = Path(tempfile.mkdtemp(prefix="netlab-bilder-"))
    browser_prozess = None
    daten = {
        "werkzeug": "tools/bilder-neu.py",
        "quelle": "docs/index.html",
        "breite": BREITE,
        "hoehe": HOEHE,
        "browser": str(browser),
        "browser_version": browser_version(browser),
        "bilder": [],
        "abweichungen": [],
    }
    try:
        dport = freier_port()
        argumente = [
            str(browser),
            f"--remote-debugging-port={dport}",
            f"--user-data-dir={profil}",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-extensions",
            "--hide-scrollbars",
            "--force-device-scale-factor=1",
        ]
        if not a.sichtbar:
            argumente.insert(1, "--headless=new")
            argumente.append("--no-sandbox")
        argumente.append("about:blank")
        browser_prozess = subprocess.Popen(
            argumente, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        s = Seite(seite_auf(dport))
        s.groesse(BREITE, HOEHE)

        # 1. Theme/Einführung vor dem Neuladen setzen, damit keine Tour aufblitzt.
        s.neu_laden(f"http://127.0.0.1:{port}/index.html")
        s.js("""(() => { const e = store.get('einst', {}) || {};
                  e.thema = 'hell'; e.bewegung = 'aus';
                  e.tour = Object.assign({}, e.tour || {}, {gesehen: true});
                  store.set('einst', e); store.sofort(); return true; })()""")
        s.neu_laden(f"http://127.0.0.1:{port}/index.html")

        # 2. Deterministischer Spielstand mit festen Seeds.
        zustand = s.js(ZUSTAND_JS)
        daten["zustand"] = zustand
        if zustand.get("tour") or zustand.get("thema") != "light":
            raise SystemExit(f"Vorbereitung nicht sauber: {zustand}")
        print(f"Browser: {browser}")
        print(
            f"Quelle:  docs/index.html · {BREITE}×{HOEHE} · Theme hell · Seeds {zustand['postfach']}"
        )

        # 3. Die Ansichten aufnehmen.
        schreiben = {b[0] for b in auswahl}
        for name, datei in BILDER:
            try:
                notiz = aufnehmen(s, name)
                pfad = ZIEL / datei
                if name in schreiben:
                    s.foto(pfad)
                aufraeumen(s, name)
                if name not in schreiben:
                    continue
                sha = hashlib.sha256(pfad.read_bytes()).hexdigest()
                groesse = pfad.stat().st_size
                daten["bilder"].append(
                    {
                        "name": name,
                        "datei": str(pfad.relative_to(HIER)),
                        "bytes": groesse,
                        "sha256": sha,
                        "notiz": notiz,
                    }
                )
                print(
                    f"  ok    {name:<14} {pfad.relative_to(HIER)}  {groesse:>8,} B  {sha[:16]}…"
                    + (f"  ({notiz})" if notiz else "")
                )
            except Exception as e:  # noqa: BLE001
                daten["abweichungen"].append(f"{name}: {e}")
                print(f"  ROT   {name:<14} {e}")
                # Weiter mit der nächsten Ansicht — der Lauf endet rot, die übrigen Bilder entstehen.

        js_fehler = [f for f in s.ws.fehler if "Tauri" not in f and "__TAURI" not in f]
        if js_fehler:
            daten["js_fehler"] = js_fehler
        daten["gemessen"] = not daten["abweichungen"] and not js_fehler
        manifest = ZIEL / ("aufnahme.json" if not a.nur else "aufnahme-teil.json")
        manifest.write_text(
            json.dumps(daten, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
            newline="\n",
        )
        print(
            f"\n{len(daten['bilder'])}/{len(auswahl)} Bilder -> {ZIEL.relative_to(HIER)}"
        )
        if js_fehler:
            print("  JS-Fehler: " + "; ".join(js_fehler[:5]))
        if daten["abweichungen"]:
            print("ROT: " + " · ".join(daten["abweichungen"]))
            return 1
        print("GRUEN: alle Bilder aufgenommen.")
        return 0
    finally:
        if browser_prozess:
            browser_prozess.terminate()
            try:
                browser_prozess.wait(5)
            except Exception:  # noqa: BLE001
                browser_prozess.kill()
        server.shutdown()
        shutil.rmtree(profil, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
