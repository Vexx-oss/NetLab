"use strict";
/* UI: Lehrplan-Ansicht (Fassung 4.0, Architektur § 32)
   GEPRÜFT: die Auswertung über Spiel.lehrplan (Lernfelder, Jahr, AP1/AP2), die Anmeldung der
   Ansicht im Dock (UI.app.registrieren über den Start-Haken) und dass UI.app.ansicht("lehrplan")
   ohne Fehler rendert – samt Filter „Jahr“ und „AP“ (Knopf-Klick, echte Ansicht).

   BAUART: dom.js, bento.js, lehrplan.js und app.js laufen in einem eigenen vm-Bereich mit
   DOM-Ersatz (Bauart von tests/fenster-kopf.test.js). Geprüft werden Text und Zählungen,
   keine DOM-Knoten per erwarte.gleich. */
const UL_LADEN = (() => {
  try { return typeof require === "function" && typeof document === "undefined" && typeof Spiel === "object" && !!Spiel.lehrplan; }
  catch (e) { return false; }
})();
const UL_ZUSATZ = UL_LADEN ? "" : " (kein require im Testbereich – nur unter node tests/run.js)";

/* ================= DOM-Ersatz ================= */
function ulKnoten(tag){
  const el = {
    nodeType: 1, tag, kinder: [], attrs: {}, dataset: {}, listeners: {}, _text: "", hidden: false, value: "",
    parentNode: null, __imBaum: false,
    style: {setProperty(){}, removeProperty(){}, getPropertyValue(){ return ""; }},
    append(...k){ for (const x of k) if (x != null && x !== false) { if (typeof x === "object") x.parentNode = el; el.kinder.push(x); } },
    replaceChildren(...k){ el.kinder = []; el.append(...k); },
    remove(){ if (el.parentNode) el.parentNode.kinder = el.parentNode.kinder.filter(x => x !== el); },
    contains(x){ let p = x; while (p) { if (p === el) return true; p = p.parentNode; } return false; },
    setAttribute(k, v){ el.attrs[k] = String(v); if (k.startsWith("data-")) el.dataset[k.slice(5).replace(/-(\w)/g, (x, c) => c.toUpperCase())] = String(v); },
    getAttribute(k){ return el.attrs[k] === undefined ? null : el.attrs[k]; },
    removeAttribute(k){ delete el.attrs[k]; if (k === "hidden") el.hidden = false; },
    addEventListener(art, fn){ (el.listeners[art] ||= []).push(fn); },
    removeEventListener(){},
    click(){ for (const fn of (el.listeners.click || []).slice()) fn({currentTarget: el, target: el, preventDefault(){}, stopPropagation(){}}); },
    focus(){}, blur(){}, scrollIntoView(){}, select(){}, setSelectionRange(){},
    querySelector(sel){ return ulFinde(el, sel)[0] || null; },
    querySelectorAll(sel){ return ulFinde(el, sel); },
    getClientRects(){ return [{width: 300, height: 20}]; },
    getBoundingClientRect(){ return {width: 300, height: 20, left: 0, top: 0}; },
    get className(){ return el.attrs.class || ""; },
    set className(v){ el.attrs.class = String(v); },
    get classList(){
      return {
        add(...k){ const l = ulKlassen(el); for (const x of k) if (!l.includes(x)) l.push(x); el.attrs.class = l.join(" "); },
        remove(...k){ el.attrs.class = ulKlassen(el).filter(x => !k.includes(x)).join(" "); },
        contains: x => ulKlassen(el).includes(x),
        toggle(x, an){ const drin = ulKlassen(el).includes(x), soll = an === undefined ? !drin : !!an; if (soll) el.classList.add(x); else el.classList.remove(x); return soll; },
      };
    },
    set innerHTML(v){ el._text = String(v); el.kinder = []; },
    get innerHTML(){ return el._text; },
    set textContent(v){ el._text = String(v); el.kinder = []; },
    get textContent(){ return el.kinder.length ? el.kinder.map(ulText).join("") : el._text; },
    get children(){ return el.kinder.filter(k => k && k.nodeType === 1); },
    get isConnected(){ let p = el; while (p.parentNode) p = p.parentNode; return !!p.__imBaum; },
  };
  return el;
}
function ulText(k){ return k == null ? "" : typeof k === "string" ? k : String(k.textContent == null ? "" : k.textContent); }
function ulKlassen(el){ return String(el.attrs && el.attrs.class || "").split(/\s+/).filter(Boolean); }
function ulPasst(el, sel){
  const s = String(sel).trim();
  if (/^[a-z][a-z0-9]*$/i.test(s)) return el.tag === s;
  const teile = s.match(/\.[\w-]+|\[[^\]]+\]/g) || [];
  return teile.length > 0 && teile.every(t => {
    if (t.startsWith(".")) return ulKlassen(el).includes(t.slice(1));
    const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(t);
    if (!m) return false;
    const wert = el.attrs[m[1]];
    return m[2] === undefined ? wert !== undefined : String(wert) === m[2];
  });
}
function ulFinde(el, sel){
  const t = [];
  for (const teil of String(sel).split(",")) {
    const s = teil.trim(); if (!s) continue;
    const lauf = k => { for (const x of k.kinder || []) if (x && x.tag) { if (ulPasst(x, s)) t.push(x); lauf(x); } };
    lauf(el);
  }
  return t;
}
function ulWelt(){
  const fs = require("fs"), path = require("path"), vm = require("vm");
  const body = ulKnoten("body"); body.__imBaum = true;
  const fest = ulKnoten("div"); fest.__imBaum = true; body.append(fest);
  const dok = {
    body, documentElement: ulKnoten("html"), activeElement: null, listeners: {},
    createElement: t => ulKnoten(t), createElementNS: (ns, t) => ulKnoten(t),
    createTextNode: t => ({nodeType: 3, textContent: String(t)}),
    getElementById: id => id === "app" ? fest : null,
    querySelector: sel => ulFinde(body, sel)[0] || null,
    querySelectorAll: sel => ulFinde(body, sel),
    addEventListener(art, fn){ (dok.listeners[art] ||= []).push(fn); },
    removeEventListener(){},
  };
  const fehler = [];
  const bereich = {
    console: {log(){}, warn(){}, error(...a){ fehler.push(a.map(x => x && x.message ? x.message : String(x)).join(" ")); }},
    document: dok, matchMedia: () => ({matches: false, addEventListener(){}, removeEventListener(){}}),
    requestAnimationFrame: () => 0, performance: {now: () => 0},
    setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, clearInterval(){},
    Math, JSON, Intl, Date, Spiel, DATEN, store,
    Bus: {an(){ return () => {}; }, aus(){}, senden(){}},
    eur: x => String(x), zahlDe: x => String(x),
    Plattform: {name: "browser", kann: () => ({ja: false, grund: "Test"}), fenster: {modus: () => Promise.resolve()}},
    UI: undefined,
  };
  vm.createContext(bereich);
  const lies = f => fs.readFileSync(path.join(__dirname, "..", "src", "ui", f), "utf8");
  vm.runInContext(lies("dom.js"), bereich, {filename: "ui/dom.js"});
  vm.runInContext("UI.symbol = (n, g) => sv('svg', {class: 'sym-' + (n || 'x'), width: g || 16});" +
    "UI.toast = () => {}; UI.menue = {zu(){}}; UI.palette = {schliessen(){}};" +
    "UI.leiste = {aufgebaut: false, aufbauen(){}, abbauen(){}};" +
    "UI.labor = {zeigen: c => c.append(h('div', {class: 'labor-ersatz'})), laden(){}, wieder(){}};" +
    "UI.spiel = {oeffnen(){}};", bereich, {filename: "attrappen"});
  vm.runInContext(lies("bento.js"), bereich, {filename: "ui/bento.js"});
  vm.runInContext(lies("lehrplan.js"), bereich, {filename: "ui/lehrplan.js"});
  vm.runInContext(lies("app.js"), bereich, {filename: "ui/app.js"});
  const UI = vm.runInContext("UI", bereich);
  /* Start-Haken wie in start.js ausführen: die Ansicht meldet sich beim Dock an. */
  for (const fn of UI.startHaken || []) { try { fn(); } catch (e) { fehler.push(String(e && e.message || e)); } }
  return {UI, dok, fest, body, fehler, bereich};
}
function ulAnsicht(w){
  const gefunden = ulFinde(w.body, ".ansicht").filter(x => x.attrs["data-ansicht"] === "lehrplan");
  return gefunden[0] || null;
}
function ulKarten(c){ return c ? ulFinde(c, ".lp-lf").length : -1; }
function ulKnopf(c, text){
  return ulFinde(c, "button").find(b => ulText(b).trim() === text) || null;
}
/* Erwartung direkt aus den Daten – dieselbe Regel wie die Ansicht (x.skill.ap || "AP1"). */
function ulMitAp(ap){
  return DATEN.lehrplan.lernfelder.filter(f => f.skills.some(id => {
    const s = DATEN.skills.find(x => x.id === id);
    return (s && s.ap || "AP1") === ap;
  })).length;
}
function ulMitJahr(jahr){
  return DATEN.lehrplan.lernfelder.filter(f => f.jahr === jahr && f.skills.length).length;
}
function ulLeerJahr(jahr){
  return DATEN.lehrplan.lernfelder.filter(f => f.jahr === jahr && !f.skills.length).map(f => f.id);
}
function ulGefuellt(){ return DATEN.lehrplan.lernfelder.filter(f => f.skills.length).length; }
function ulLeer(){ return DATEN.lehrplan.lernfelder.filter(f => !f.skills.length).map(f => f.id); }

const UL_FAELLE = ["1 · Spiel.lehrplan: 12 Lernfelder, Jahre 1–3, AP1/AP2 aus DATEN.skills",
                   "2 · Auswertung: Stand zählt geübte/sichere Fertigkeiten je Lernfeld",
                   "3 · Registrierung: „lehrplan“ steht im Dock (kein Platzhalter)",
                   "4 · UI.app.ansicht(„lehrplan“) rendert ohne Fehler (Karten + eine Lücke)",
                   "5 · Filter „Jahr“: die Ansicht zeigt genau die Lernfelder dieses Jahres",
                   "6 · Filter „AP“: die Ansicht zeigt nur Lernfelder mit Fertigkeiten dieser Prüfung"];

gruppe("UI: Lehrplan-Ansicht (4.0 § 32)" + UL_ZUSATZ, () => {
  if (!UL_LADEN) { pruefe("Lehrplan-UI: nur unter node tests/run.js prüfbar", () => { erwarte.wahr(false, "require fehlt"); }); return; }

  pruefe(UL_FAELLE[0], () => {
    const s = Spiel.lehrplan.stand({regionen: []});
    erwarte.gleich(s.lernfelder.length, 12, "zwölf Lernfelder");
    erwarte.gleich(s.lernfelder.map(f => f.id), DATEN.lehrplan.lernfelder.map(f => f.id), "Reihenfolge LF1–LF12");
    erwarte.gleich([...new Set(s.lernfelder.map(f => f.jahr))].sort(), [1, 2, 3], "Jahre 1–3 kommen vor");
    erwarte.gleich(s.summe, DATEN.skills.length, "alle Fertigkeiten sind zugeordnet");
    const ap = Spiel.lehrplan.apStand({regionen: []});
    erwarte.gleich(ap.AP1.gesamt + ap.AP2.gesamt, DATEN.skills.length, "AP1 + AP2 deckt alle Fertigkeiten");
    for (const x of [ap.AP1, ap.AP2]) erwarte.gleich(x.geuebt, 0, "ohne Übung ist nichts geübt");
    /* Die Filterdaten der Ansicht: jede Kombination ist aus den Rohdaten ableitbar. */
    erwarte.wahr([1, 2, 3].every(j => ulMitJahr(j) > 0), "jedes Jahr hat Lernfelder");
    erwarte.wahr(ulMitAp("AP1") > 0 && ulMitAp("AP2") > 0, "beide Prüfungen haben Lernfelder");
  });

  pruefe(UL_FAELLE[1], () => {
    const skills = DATEN.skills;
    const felder = skills.map((s, i) => ({id: s.id, zustand: i < 6 ? "sicher" : "nebel", box: i < 6 ? 3 : 0}));
    const s = Spiel.lehrplan.stand({regionen: [{felder}]});
    erwarte.gleich(s.geuebt, 6, "sechs geübte Fertigkeiten");
    erwarte.gleich(s.lernfelder.reduce((n, f) => n + f.sicher, 0), 6, "sechs sichere Fertigkeiten");
    erwarte.gleich(s.lernfelder.reduce((n, f) => n + f.gemeistert, 0), 0, "Box 3 ist sicher, nicht gemeistert");
    erwarte.gleich(s.leer, DATEN.lehrplan.lernfelder.filter(f => !f.skills.length).map(f => f.id), "leere Lernfelder bleiben benannt");
    const offen = Spiel.lehrplan.empfehlung({regionen: [{felder}]});
    erwarte.wahr(offen && !offen.leer && offen.anteil < 1, "Empfehlung ist ein offenes Lernfeld");
  });

  pruefe(UL_FAELLE[2], () => {
    const w = ulWelt();
    const liste = w.UI.app.liste();
    const eintrag = liste.find(a => a.name === "lehrplan");
    erwarte.wahr(!!eintrag, "lehrplan fehlt in der Ansichtenliste: " + JSON.stringify(liste.map(a => a.name)));
    erwarte.gleich(eintrag.titel, "Lehrplan");
    erwarte.gleich(eintrag.platzhalter, false, "kein Platzhalter");
    w.UI.app.modusSetzen("voll");
    const dock = ulFinde(w.dok.body, ".dock")[0];
    erwarte.wahr(!!dock, "das Dock fehlt");
    const knopf = ulFinde(dock, ".dock-knopf").find(b => b.attrs["data-ansicht"] === "lehrplan");
    erwarte.wahr(!!knopf, "kein Dock-Knopf für den Lehrplan");
    erwarte.enthaelt(ulText(knopf), "Lehrplan", "der Dock-Knopf ist beschriftet");
    erwarte.gleich(w.fehler, [], "die Registrierung wirft keinen Fehler");
  });

  pruefe(UL_FAELLE[3], () => {
    const w = ulWelt();
    w.UI.app.modusSetzen("voll");
    w.UI.app.ansicht("lehrplan");
    erwarte.gleich(w.UI.app.aktuell, "lehrplan", "die Ansicht ist aktiv");
    const c = ulAnsicht(w);
    erwarte.wahr(!!c, "die Lehrplan-Ansicht ist nicht im DOM");
    erwarte.gleich(ulKarten(c), ulGefuellt(), "jedes Lernfeld mit Laborfertigkeit ist eine Karte");
    erwarte.gleich(ulFinde(c, ".lp-raster").length, 1, "ein Raster");
    const luecke = ulFinde(c, ".lp-luecke");
    erwarte.gleich(luecke.length, 1, "die Lernfelder ohne Laborfertigkeit stehen als eine Lücke");
    for (const id of ulLeer()) erwarte.enthaelt(ulText(luecke[0]), id, "Leerfeld " + id + " ist in der Lücke benannt");
    erwarte.gleich(ulFinde(c, ".lp-filter").length, 1, "ein Filter");
    erwarte.enthaelt(ulText(c), "Lernfelder LF1–12", "die Überschrift steht");
    erwarte.gleich(w.fehler, [], "das Rendern wirft keinen Fehler");
  });

  pruefe(UL_FAELLE[4], () => {
    const w = ulWelt();
    w.UI.app.modusSetzen("voll");
    w.UI.app.ansicht("lehrplan");
    let c = ulAnsicht(w);
    for (const j of [1, 2, 3]) {
      ulKnopf(c, "Jahr " + j).click();
      c = ulAnsicht(w);
      erwarte.gleich(ulKarten(c), ulMitJahr(j), "Jahr " + j + ": falsche Kartenzahl");
      const lueckeJ = ulFinde(c, ".lp-luecke");
      erwarte.gleich(ulLeerJahr(j).filter(id => !ulText(lueckeJ[0] || {}).includes(id)), [], "Jahr " + j + ": Leerfelder fehlen in der Lücke");
      /* Die gewählte Jahreszahl ist als gedrückt markiert (aria-pressed). */
      const an = ulKnopf(c, "Jahr " + j);
      erwarte.gleich(an.attrs["aria-pressed"], "true", "Jahr " + j + " ist nicht als aktiv markiert");
    }
    ulKnopf(c, "Alle Jahre").click();
    c = ulAnsicht(w);
    erwarte.gleich(ulKarten(c), ulGefuellt(), "„Alle Jahre“ stellt alle Karten wieder her");
    erwarte.gleich(w.fehler, [], "der Jahresfilter wirft keinen Fehler");
  });

  pruefe(UL_FAELLE[5], () => {
    const w = ulWelt();
    w.UI.app.modusSetzen("voll");
    w.UI.app.ansicht("lehrplan");
    let c = ulAnsicht(w);
    for (const ap of ["AP1", "AP2"]) {
      ulKnopf(c, ap).click();
      c = ulAnsicht(w);
      erwarte.gleich(ulKarten(c), ulMitAp(ap), ap + ": falsche Kartenzahl");
      /* Jede sichtbare Karte trägt nur Chips dieser Prüfung (Titel: „Name · Stufe“). */
      const chips = ulFinde(c, ".lp-chip").map(x => x.attrs.title || "").filter(Boolean);
      const andere = chips.filter(t => {
        const s = DATEN.skills.find(x => t.startsWith(x.name + " · "));
        return !s || (s.ap || "AP1") !== ap;
      });
      erwarte.gleich(andere, [], ap + ": fremde Prüfungs-Chips sichtbar");
    }
    ulKnopf(c, "Alle AP").click();
    c = ulAnsicht(w);
    erwarte.gleich(ulKarten(c), ulGefuellt(), "„Alle AP“ stellt alle Karten wieder her");
    erwarte.gleich(w.fehler, [], "der AP-Filter wirft keinen Fehler");
  });
});
