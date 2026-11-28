"use strict";
/* A11Y: Ergebnis-, Hub- und Übergabe-Dialog sind bedienbar und halten den Hintergrund an.

   Belegter Befund (Fleet – 4.0, A11y-Audit): Die Overlays in `spiel.js`, `hub.js` und `uebergabe.js`
   hatten nur einen Escape-Hörer. Es gab keinen Startfokus, keine Fokusfalle, keine Fokus-Rückgabe
   und kein `inert` für den Hintergrund; Tastatur und Screenreader konnten hinter den Dialog wandern.

   Geprüft wird der gemeinsame Baustein `UI.app.dialogRahmen` (app.js) am echten DOM-Ersatz:
     1. `inert` liegt während des Dialogs auf dem Hintergrund (#app) und fällt beim Schließen.
     2. Der Startfokus sitzt im Dialog.
     3. Tab und Shift+Tab bleiben im Kasten (Fokusfalle).
     4. Escape schließt (auch wenn das Ereignis am Dokument ankommt).
     5. Der Fokus kehrt zum Auslöser zurück.
   Danach wird für die drei Aufrufer gemessen, dass sie diesen Baustein wirklich benutzen
   (spiel.js, hub.js und uebergabe.js – Quelle und echter Aufruf von Hub/Übergabe). */
gruppe("A11y: Dialoge mit Fokusfalle, Esc, Fokus-Rückgabe und inert", () => {
  const KANN_LADEN = (() => { try { return typeof require === "function" && typeof document === "undefined"; } catch (e) { return false; } })();
  const ZUSATZ = KANN_LADEN ? "" : " (kein require im Testbereich – nur unter node tests/run.js)";

  pruefe("Startfokus, Fokusfalle, Esc, Fokus-Rückgabe und inert am gemeinsamen Rahmen" + ZUSATZ, () => {
    if (!KANN_LADEN) return;
    const w = a11yWelt();
    try {
      const app = w.document.createElement("div"); app.setAttribute("id", "app"); w.document.body.append(app);
      const ausloeser = w.document.createElement("button"); ausloeser.textContent = "Auslöser";
      w.document.body.append(ausloeser);
      ausloeser.focus();
      erwarte.wahr(w.document.activeElement === ausloeser, "vor dem Öffnen liegt der Fokus auf dem Auslöser");

      const inhalt = w.document.createElement("div"); inhalt.className = "dialog-inhalt";
      const b1 = w.document.createElement("button"); b1.textContent = "Erster";
      const b2 = w.document.createElement("button"); b2.textContent = "Letzter";
      inhalt.append(b1, b2);
      const e = w.UI.app.dialogRahmen(inhalt, {huelleKlasse: "dialog-huelle", kastenKlasse: "dialog", titel: "Testdialog", start: () => b1});
      w.fluss();
      erwarte.wahr(!!w.document.querySelector(".dialog-huelle"), "die Hülle steht im Dokument");
      erwarte.wahr(app.hasAttribute("inert"), "der Hintergrund (#app) ist inert");
      erwarte.wahr(w.document.activeElement === b1, "Startfokus liegt im Dialog");

      /* Fokusfalle: vom letzten Element vorwärts zum ersten, vom ersten rückwärts zum letzten. */
      b2.focus();
      w.taste(e.huelle, "Tab", {shiftKey: false});
      erwarte.wahr(w.document.activeElement === b1, "Tab am Ende springt zum Anfang");
      w.taste(e.huelle, "Tab", {shiftKey: true});
      erwarte.wahr(w.document.activeElement === b2, "Shift+Tab am Anfang springt ans Ende");

      /* Escape am Dokument (so schicken es Hub/Übergabe und echte Browser bei Fokus außerhalb). */
      w.taste(w.document, "Escape");
      w.fluss();
      erwarte.gleich(w.document.querySelector(".dialog-huelle"), null, "Escape schließt den Dialog");
      erwarte.falsch(app.hasAttribute("inert"), "der Hintergrund ist wieder bedienbar");
      erwarte.wahr(w.document.activeElement === ausloeser, "der Fokus kehrt zum Auslöser zurück");
      erwarte.gleich(app.attrs["aria-hidden"], undefined, "kein aria-hidden als Ersatz für inert");
    } finally { w.abmelden(); }
  });

  pruefe("Ein zweiter Dialog („Meine Ergebnisse“) legt sich darüber, ohne den ersten zu schließen" + ZUSATZ, () => {
    if (!KANN_LADEN) return;
    const w = a11yWelt();
    try {
      const app = w.document.createElement("div"); app.setAttribute("id", "app"); w.document.body.append(app);
      const eins = w.document.createElement("button"); eins.textContent = "Eins";
      const zwei = w.document.createElement("button"); zwei.textContent = "Zwei";
      const unten = w.UI.app.dialogRahmen(eins, {huelleKlasse: "sp-overlay", kastenKlasse: "sp-karte", titel: "Ergebnis"});
      w.fluss();
      const oben = w.UI.app.dialogRahmen(zwei, {huelleKlasse: "sp-overlay", kastenKlasse: "sp-karte", titel: "Meine Ergebnisse"});
      w.fluss();
      erwarte.gleich(w.document.querySelectorAll(".sp-overlay").length, 2, "beide Flächen stehen");
      erwarte.wahr(unten.huelle.hasAttribute("inert"), "die untere Fläche ist inert");
      erwarte.wahr(w.document.activeElement === zwei, "der Startfokus liegt in der oberen Fläche");
      w.taste(w.document, "Escape"); w.fluss();
      erwarte.gleich(w.document.querySelectorAll(".sp-overlay").length, 1, "Esc schließt nur die obere Fläche");
      erwarte.falsch(unten.huelle.hasAttribute("inert"), "die untere Fläche ist wieder bedienbar");
      erwarte.wahr(w.document.activeElement === eins, "der Fokus kehrt in die untere Fläche zurück");
      unten.zu(); w.fluss();
      erwarte.gleich(w.document.querySelectorAll(".sp-overlay").length, 0, "auch die untere schließt");
      erwarte.falsch(app.hasAttribute("inert"), "zuletzt ist der Hintergrund frei");
    } finally { w.abmelden(); }
  });

  pruefe("Abnahme-/Ergebnis-Overlay und Hub/Übergabe benutzen den gemeinsamen Baustein" + ZUSATZ, () => {
    if (!KANN_LADEN) return;
    const fs = require("fs"), path = require("path");
    const lies = rel => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
    for (const datei of ["src/ui/spiel.js", "src/ui/hub.js", "src/ui/uebergabe.js"])
      erwarte.passt(lies(datei), /dialogRahmen/, datei + " nutzt UI.app.dialogRahmen");
    /* Und die beiden echten Aufrufer: ein Overlay aus hub.js und eines aus uebergabe.js. */
    const w = a11yWelt();
    try {
      const app = w.document.createElement("div"); app.setAttribute("id", "app"); w.document.body.append(app);
      w.UI.hub.raetselErgebnis("2026-11-28");
      w.fluss();
      const hubOverlay = w.document.querySelector(".sp-overlay");
      erwarte.wahr(!!hubOverlay, "hub.js öffnet ein Overlay");
      erwarte.wahr(app.hasAttribute("inert"), "auch beim Hub-Overlay ist der Hintergrund inert");
      w.taste(w.document, "Escape"); w.fluss();
      erwarte.gleich(w.document.querySelector(".sp-overlay"), null, "Escape schließt das Hub-Overlay");

      w.UI.uebergabe.zeigen();
      w.fluss();
      const uzOverlay = w.document.querySelector(".sp-overlay");
      erwarte.wahr(!!uzOverlay, "uebergabe.js öffnet ein Overlay");
      erwarte.wahr(app.hasAttribute("inert"), "auch bei der Übergabe ist der Hintergrund inert");
      w.taste(w.document, "Escape"); w.fluss();
      erwarte.gleich(w.document.querySelector(".sp-overlay"), null, "Escape schließt die Übergabe");
      erwarte.falsch(app.hasAttribute("inert"), "der Hintergrund ist wieder frei");
    } finally { w.abmelden(); }
  });
});

/* ---------- Schriftgröße „Groß“ (A11y, Einstellungen) ----------
   Belegter Befund: Die Oberfläche kannte keine Schriftgrößen-Einstellung. Wer 16 px nicht lesen
   kann, war auf Browser-Zoom angewiesen – der das 320-px-Leistenfenster und feste Maße bricht.
   Geprüft wird der echte Weg: Einstellung öffnen, „Groß“ wählen, `data-schrift` und die CSS-Skala.
   Das Layout selbst (kein Umbruch) ist hier NICHT Pixel für Pixel gemessen – nur die Regel und der
   Zustand; ein Browserlauf bleibt dafür nötig. */
gruppe("A11y: Schriftgröße „Groß“ in den Einstellungen", () => {
  const KANN_LADEN = (() => { try { return typeof require === "function" && typeof document === "undefined"; } catch (e) { return false; } })();
  const ZUSATZ = KANN_LADEN ? "" : " (kein require im Testbereich – nur unter node tests/run.js)";

  pruefe("„Groß“ setzt data-schrift und die 18-px-Skala; „Normal“ nimmt es zurück" + ZUSATZ, () => {
    if (!KANN_LADEN) return;
    const w = a11yWelt();
    try {
      const alt = store.get("einst", {});
      store.set("einst", Object.assign({}, alt, {schrift: "normal"}));
      w.UI.app.themaAnwenden();
      erwarte.gleich(w.document.documentElement.dataset.schrift, undefined, "Standard ist normal");
      w.UI.app.einstellungen();
      w.fluss();
      const dialog = w.document.querySelector(".dialog");
      erwarte.wahr(!!dialog, "die Einstellungen öffnen");
      erwarte.enthaelt(dialog.textContent, "Schriftgröße", "der Abschnitt ist da");
      const gross = a11yFinde(dialog, "button").find(b => String(b.textContent).trim() === "Groß");
      erwarte.wahr(!!gross, "die Wahl „Groß“ steht da");
      gross.click();
      erwarte.gleich(w.document.documentElement.dataset.schrift, "gross", "die Einstellung wirkt sofort");
      erwarte.gleich((store.get("einst", {}) || {}).schrift, "gross", "sie wird gespeichert");
      const css = require("fs").readFileSync(require("path").join(__dirname, "..", "src", "stil", "basis.css"), "utf8");
      erwarte.passt(css, /:root\[data-schrift="gross"\]\{[^}]*--fs-4:18px/, "die Grundschrift steht auf 18 px");
      erwarte.passt(css, /prefers-reduced-motion: reduce/, "die zentrale Bewegungsregel bleibt erhalten");
      const normal = a11yFinde(dialog, "button").find(b => String(b.textContent).trim() === "Normal");
      normal.click();
      erwarte.gleich(w.document.documentElement.dataset.schrift, undefined, "„Normal“ nimmt die Vergrößerung zurück");
      store.set("einst", alt);
    } finally { w.abmelden(); }
  });
});

/* ---------- Hilfeleiste: 44 px, 14 px Fließtext, Fokusführung ----------
   Belegter Befund: Die Terminal-Hilfe war auf 12,5 px Fließtext und 24 px hohe Knöpfe gesetzt –
   für Tastatur und Finger zu klein. Geprüft werden die echten Regeln in src/stil/hilfe.css. */
gruppe("A11y: Hilfeleiste groß genug und fokussierbar", () => {
  const KANN_LADEN = (() => { try { return typeof require === "function" && typeof document === "undefined"; } catch (e) { return false; } })();
  const ZUSATZ = KANN_LADEN ? "" : " (kein require im Testbereich – nur unter node tests/run.js)";

  pruefe("Fließtext ≥ 14 px, Knöpfe ≥ 44 px, Fokusring mit Scroll-Führung" + ZUSATZ, () => {
    if (!KANN_LADEN) return;
    const fs = require("fs"), path = require("path");
    const css = fs.readFileSync(path.join(__dirname, "..", "src", "stil", "hilfe.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    erwarte.passt(css, /\.hl-streifen\{[^}]*font-size:var\(--fs-3\)/, "der Streifen erbt 14 px (fs-3), nicht 12,5 px");
    for (const sel of [".hl-sprosse-knopf", ".hl-knopf", ".hl-lauf", ".hl-klappe"]) {
      const m = new RegExp("\\" + sel.replace(".", ".") + "\\{[^}]*min-height:44px").exec(css);
      erwarte.wahr(!!m, sel + " hat 44 px Trefferfläche");
    }
    erwarte.passt(css, /\.hl-streifen :focus-visible\{[^}]*scroll-margin-block/, "der Fokus wird in den sichtbaren Bereich gescrollt");
    const ui = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "hilfe.js"), "utf8");
    erwarte.falsch(/tabindex\s*:\s*["']-1["']/.test(ui), "keine tabindex=-1-Sackgasse in der Hilfeleiste");
  });
});

/* ================= DOM-Ersatz mit Fokus und Dokument-Ereignissen ================= */
function a11yKnoten(tag){
  const el = {
    tag, nodeType: 1, kinder: [], attrs: {}, _text: "", hidden: false, dataset: {}, parentNode: null,
    style: {setProperty(){}, removeProperty(){}, getPropertyValue(){ return ""; }},
    append(...k){ for (const x of k) if (x != null && x !== false) { if (x && typeof x === "object") x.parentNode = el; el.kinder.push(x); } },
    replaceChildren(...k){ el.kinder = []; el.append(...k); },
    remove(){ if (el.parentNode) el.parentNode.kinder = el.parentNode.kinder.filter(x => x !== el); },
    setAttribute(k, v){ el.attrs[k] = String(v); },
    getAttribute(k){ return el.attrs[k] === undefined ? null : el.attrs[k]; },
    hasAttribute(k){ return k in el.attrs; },
    removeAttribute(k){ delete el.attrs[k]; },
    addEventListener(art, fn){ (el._an ||= {})[art] ||= []; el._an[art].push(fn); },
    removeEventListener(art, fn){ if (el._an && el._an[art]) el._an[art] = el._an[art].filter(f => f !== fn); },
    focus(){ if (el.document) el.document.activeElement = el; },
    click(){ for (const fn of ((el._an && el._an.click) || []).slice()) fn({currentTarget: el, target: el, preventDefault(){}, stopPropagation(){}}); },
    contains(x){ let p = x; while (p) { if (p === el) return true; p = p.parentNode; } return false; },
    get isConnected(){ let p = el; while (p.parentNode) p = p.parentNode; return !!p.__imBaum; },
    querySelector(sel){ return a11yFinde(el, sel)[0] || null; },
    querySelectorAll(sel){ return a11yFinde(el, sel); },
    get className(){ return el.attrs.class || ""; },
    set className(v){ el.attrs.class = String(v); },
    get classList(){ return {
      add(...k){ const l = a11yKlassen(el); for (const x of k) if (!l.includes(x)) l.push(x); el.attrs.class = l.join(" "); },
      remove(...k){ el.attrs.class = a11yKlassen(el).filter(x => !k.includes(x)).join(" "); },
      contains: k => a11yKlassen(el).includes(k),
      toggle(k, an){ const drin = a11yKlassen(el).includes(k), soll = an === undefined ? !drin : !!an; if (soll) el.classList.add(k); else el.classList.remove(k); return soll; },
    }; },
    set textContent(v){ el._text = String(v); el.kinder = []; },
    get textContent(){ return el.kinder.length ? el.kinder.map(a11yText).join("") : el._text; },
    get children(){ return el.kinder.filter(k => k && k.tag); },
    get lastElementChild(){ return el.children[el.children.length - 1] || null; },
  };
  return el;
}
function a11yKlassen(el){ return String((el && el.attrs && el.attrs.class) || "").split(/\s+/).filter(Boolean); }
function a11yText(k){ return k == null ? "" : typeof k === "string" ? k : String(k.textContent == null ? "" : k.textContent); }
function a11yFinde(el, sel){
  const treffer = [], teile = String(sel).split(",").map(s => s.trim()).filter(Boolean);
  const lauf = k => { for (const x of (k.kinder || [])) if (x && x.tag) { if (teile.some(s => a11yPasst(x, s))) treffer.push(x); lauf(x); } };
  lauf(el);
  return treffer;
}
function a11yPasst(el, sel){
  if (/^[a-z][a-z0-9]*$/i.test(sel)) return el.tag === sel;
  return String(sel).split(/(?=[.#\[])/).filter(Boolean).every(t => {
    if (t[0] === ".") return a11yKlassen(el).includes(t.slice(1));
    if (t[0] === "#") return el.attrs.id === t.slice(1);
    if (t[0] === "[") { const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(t); if (!m) return false; return m[2] === undefined ? m[1] in el.attrs : String(el.attrs[m[1]]) === m[2]; }
    return el.tag === t;
  });
}
function a11yWelt(){
  if (typeof require !== "function") return null;
  const vm = require("vm"), fs = require("fs"), path = require("path");
  const koerper = a11yKnoten("body"); koerper.__imBaum = true;
  const dokument = {
    readyState: "complete", body: koerper, documentElement: a11yKnoten("html"), activeElement: null,
    createElement: tag => { const el = a11yKnoten(tag); el.document = dokument; return el; },
    createElementNS: (ns, tag) => { const el = a11yKnoten(tag); el.document = dokument; return el; },
    createTextNode: t => ({nodeType: 3, textContent: String(t)}),
    addEventListener(art, fn, capture){ (dokument._an ||= {})[art] ||= []; dokument._an[art].push({fn, capture: !!capture}); },
    removeEventListener(art, fn, capture){ if (dokument._an && dokument._an[art]) dokument._an[art] = dokument._an[art].filter(h => h.fn !== fn || h.capture !== !!capture); },
    querySelector: sel => a11yFinde(koerper, sel)[0] || null,
    querySelectorAll: sel => a11yFinde(koerper, sel),
  };
  koerper.document = dokument;
  const haken = [];
  const BusLeih = {an(n, f){ const w = Bus.an(n, f); haken.push(w); return w; }, aus: (n, f) => Bus.aus(n, f), senden: (n, d) => Bus.senden(n, d)};
  const bereich = {
    document: dokument, console: {log(){}, error(){}, warn(){}, info(){}, debug(){}}, LABOR_VERSION: "test",
    innerWidth: 1366, innerHeight: 768, Spiel: {
      st: {stufe: 1, euro: 0, ruf: 0, erledigt: [], kunden: {}},
      uebergabeLetzte: () => null,
      raetsel: {teilen: () => "Tagesrätsel #1\nTestzeile"},
    },
    DATEN, Bus: BusLeih, store, L, eur: x => String(x), zahlDe: x => String(x), heute: () => "2026-11-28", datumDe: x => String(x), jetzt: () => 0,
    Modell: {portStatus: () => ({status: "oben"}), IOS: {}},
    Plattform: {name: "browser", abzeichen(){}, an(){}, kann: () => ({ja: false}), fenster: {zeigen(){}, groesse(){ return Promise.resolve(); }, modus(){ return Promise.resolve(); }}},
    setTimeout: fn => { try { fn(); } catch (e) {} return 0; }, clearTimeout(){},
    setInterval: () => 0, clearInterval(){},
    requestAnimationFrame: fn => { try { fn(0); } catch (e) {} return 0; },
    performance: {now: () => 0},
    matchMedia: () => ({matches: false, addEventListener(){}, removeEventListener(){}}),
  };
  vm.createContext(bereich);
  const lies = rel => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
  vm.runInContext(lies("src/ui/dom.js"), bereich, {filename: "src/ui/dom.js"});
  const UI = vm.runInContext("UI", bereich);
  UI.symbol = () => { const s = a11yKnoten("span"); s.document = dokument; return s; };
  vm.runInContext(lies("src/ui/app.js"), bereich, {filename: "src/ui/app.js"});
  vm.runInContext(lies("src/ui/hub.js"), bereich, {filename: "src/ui/hub.js"});
  vm.runInContext(lies("src/ui/uebergabe.js"), bereich, {filename: "src/ui/uebergabe.js"});
  const taste = (ziel, key, extra = {}) => {
    const ev = Object.assign({key, shiftKey: false, ctrlKey: false, metaKey: false, preventDefault(){}, stopPropagation(){}}, extra);
    if (ziel && ziel !== dokument && ziel._an && ziel._an.keydown) for (const fn of ziel._an.keydown.slice()) fn(ev);
    if (ziel === dokument && dokument._an && dokument._an.keydown) for (const h of dokument._an.keydown.slice()) h.fn(ev);
    return ev;
  };
  /* „Fluss“: die gestubbten Zeitgeber/Rahmen liefen synchron; hier bleibt nur der Name lesbar. */
  const fluss = () => {};
  return {UI, document: dokument, taste, fluss, abmelden(){ for (const w of haken.splice(0)) { try { w(); } catch (e) {} } }};
}
