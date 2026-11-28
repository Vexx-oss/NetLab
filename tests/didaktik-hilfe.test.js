"use strict";
/* DIDAKTIK L2: Hilfe Sprosse 4–6 erst nach einem eigenen Versuch – und Sprossen 1–3 entwerten
   Wochenziel und Detektiv-Abzeichen nicht mehr.

   Belegter Befund (Fleet – 4.0, Review Lernwirkung § 1/§ 2): Wer sofort „Bereich zeigen“ oder
   „Lösung vorführen“ zog, übersprang das eigene Eingrenzen. Umgekehrt zählte jede kostenlose
   Sprosse 1–3 im Wochenziel als „mit Hilfe“ (`woche.js:9-10`, `abnahme.js:117`) und nahm damit
   genau die erwünschte Checkliste aus der Wertung.

   Geprüft wird:
     · die reine Regel `Spiel.hilfeErlaubt` (Verdacht ODER Häkchen in der Leiter),
     · die ECHTE Oberfläche: der Hilfeleiter-Knopf ist bei Stufe 3 ohne Versuch gesperrt und
       öffnet sich nach einem Häkchen,
     · der Eintrag in `st.erledigt`: 0 bei Hilfe 1–3, die echte Stufe ab 4,
     · das Wochenziel „ohne Hilfe“ zählt die Sprossen 1–3 als ohne Hilfe,
     · der Fehlerdex (Adress-Detektiv) wertet sie weiterhin als „verstanden“. */
gruppe("Didaktik: Hilfe erst nach eigenem Versuch (L2)", () => {
  function kapsel(fn){
    const alt = {st: Spiel._st, einst: Spiel._einst, lz: Spiel._lz, trocken: Spiel._trocken};
    try {
      Spiel._trocken = true; Spiel._lz = {};
      Spiel._st = Spiel.leererStand(); Spiel._st.stufe = 99;
      Spiel._einst = Object.assign({}, Spiel.EINST_STANDARD);
      return fn();
    } finally {
      Spiel._st = alt.st; Spiel._einst = alt.einst; Spiel._lz = alt.lz; Spiel._trocken = alt.trocken;
      if (jetzt && typeof jetzt.frei === "function") jetzt.frei();
    }
  }

  pruefe("Sprossen 1–3 sind immer frei, 4–6 erst nach Verdacht oder Leiter-Häkchen", () => {
    const inst = {iid: "l2-1", hilfen: [], leiter: {}};
    erwarte.gleich([1, 2, 3].map(s => Spiel.hilfeErlaubt(inst, s)), [true, true, true], "Sprossen 1–3 frei");
    erwarte.gleich([4, 5, 6].map(s => Spiel.hilfeErlaubt(inst, s)), [false, false, false], "ohne Versuch gesperrt");
    erwarte.falsch(Spiel.eigenerVersuch(inst), "kein eigener Versuch");
    inst.leiter = {link: true};
    erwarte.wahr(Spiel.eigenerVersuch(inst), "ein Häkchen in der Leiter zählt");
    erwarte.gleich([4, 5, 6].map(s => Spiel.hilfeErlaubt(inst, s)), [true, true, true], "danach offen");
    const mitVerdacht = {iid: "l2-2", verdacht: {schicht: 3, ursache: "gateway-fehlt", geraet: "pc1"}};
    erwarte.wahr(Spiel.eigenerVersuch(mitVerdacht), "ein abgegebener Verdacht zählt");
    erwarte.wahr(Spiel.hilfeErlaubt(mitVerdacht, 6), "auch die Lösung ist dann erlaubt");
    erwarte.falsch(Spiel.eigenerVersuch(null), "null wirft nicht und zählt nicht");
    erwarte.falsch(Spiel.eigenerVersuch({verdacht: {}, leiter: {link: false}}), "leere Einträge zählen nicht");
  });

  pruefe("Ergebnis: Hilfe 1–3 steht als 0 in st.erledigt, ab 4 mit der echten Stufe", () => kapsel(() => {
    const bauen = hilfeStufe => {
      const inst = Spiel.instanzErstellen({ticketId: "salon-01", quelle: "postfach"});
      const def = Spiel.defVon(inst);
      Spiel._einst.wahl = def.stufe || "E";
      Spiel.oeffnen(inst.iid);
      Spiel.loesung(inst.netz, def.loesung);
      Spiel.arbeitszieleErfuellen(inst);
      inst.hilfeStufe = hilfeStufe;
      inst.hilfen = Array.from({length: hilfeStufe}, (_, i) => ({stufe: i + 1, frei: i >= 3, t: 1}));
      const ab = Spiel.abnahme(inst);
      const erg = Spiel.abschliessen(inst, ab);
      return {erg, eintrag: Spiel.st.erledigt[Spiel.st.erledigt.length - 1]};
    };
    const leicht = bauen(3);
    erwarte.wahr(leicht.erg.bestanden, "der Auftrag ist bestanden");
    erwarte.gleich(leicht.eintrag.hilfe, 0, "Sprossen 1–3: kein Hilfe-Eintrag im Wochenziel");
    const bezahlt = bauen(4);
    erwarte.gleich(bezahlt.eintrag.hilfe, 4, "ab Sprosse 4 zählt die echte Stufe");
  }));

  pruefe("Wochenziel „ohne Hilfe“ zählt die Sprossen 1–3 als ohne Hilfe", () => kapsel(() => {
    const w = Spiel.hub.wochenstart(heute());
    Spiel.st.wochenziel = {woche: w, id: "ohneHilfe", erreicht: false};
    Spiel.st.erledigt.push({id: "a", tag: heute(), hilfe: 0, quelle: "postfach", form: "stoerung"});
    Spiel.st.erledigt.push({id: "b", tag: heute(), hilfe: 4, quelle: "postfach", form: "stoerung"});
    erwarte.gleich(Spiel.woche.stand().ist, 1, "nur der Auftrag ohne bezahlte Hilfe zählt");
  }));

  pruefe("Fehlerdex: Sprossen 1–3 lassen die Fehlerart „verstanden“ (Adress-Detektiv)", () => kapsel(() => {
    const inst = {hilfeStufe: 2};
    const def = {injektoren: ["ip-tippfehler"], skills: ["lab.ip"]};
    Spiel.dex.erfassen(inst, def);
    const e = Spiel.dex.daten()["ip-tippfehler"];
    erwarte.wahr(!!e && !!e.verstanden, "mit Hilfe 2 gilt die Fehlerart als verstanden");
    erwarte.gleich(Spiel.DEX_HILFE_GRENZE, 4, "die Grenze bleibt 4");
  }));

  pruefe("Oberfläche: bei Stufe 3 ist der nächste Schritt gesperrt, nach einem Häkchen offen", () => {
    if (typeof require !== "function") return;
    const welt = l2Welt();
    try {
      const inst = Spiel.instanzErstellen({ticketId: "salon-01", quelle: "postfach"});
      Spiel._st.postfach.push(inst);
      inst.hilfeStufe = 3;
      inst.hilfen = [{stufe: 1, t: 1}, {stufe: 2, t: 1}, {stufe: 3, t: 1}];
      erwarte.falsch(Spiel.eigenerVersuch(inst), "der Auftrag hat noch keinen eigenen Versuch");
      welt.oeffnen(inst.iid);
      welt.UI.spiel._S.hilfeOffen = true;
      welt.UI.labor.auftragNeu();
      const panel = welt.document.querySelector(".sp-hilfe");
      erwarte.wahr(!!panel, "die Hilfeleiter steht in der Auftragszeile");
      const fuss = welt.document.querySelector(".sp-hilfe-fuss");
      const knoepfe = fuss ? fuss.querySelectorAll("button") : [];
      const naechster = knoepfe.find(b => /Bereich zeigen/.test(b.textContent || ""));
      erwarte.wahr(!!naechster, "der Knopf „Bereich zeigen“ ist da");
      erwarte.wahr(naechster.getAttribute("disabled") !== null, "ohne eigenen Versuch ist er gesperrt");
      erwarte.enthaelt(welt.document.querySelector(".sp-hilfe-sperre")?.textContent || "", "ersten eigenen Versuch", "der Grund steht dabei");
      /* Eigenen Versuch setzen: ein Häkchen in der Fehlerleiter, dann neu zeichnen. */
      inst.leiter = {link: true};
      welt.UI.labor.auftragNeu();
      const fuss2 = welt.document.querySelector(".sp-hilfe-fuss");
      const neu = (fuss2 ? fuss2.querySelectorAll("button") : []).find(b => /Bereich zeigen/.test(b.textContent || ""));
      erwarte.wahr(!!neu && neu.getAttribute("disabled") === null, "nach dem Häkchen ist der Knopf bedienbar");
    } finally { welt.abmelden(); }
  });
});

/* ================= Kleiner DOM-Prüfstand für die Oberfläche ================= */
function l2Knoten(tag){
  const el = {
    tag, nodeType: 1, kinder: [], attrs: {}, _text: "", hidden: false, dataset: {}, parentNode: null,
    style: {setProperty(){}, removeProperty(){}, getPropertyValue(){ return ""; }},
    append(...k){ for (const x of k) if (x != null && x !== false) { if (x && typeof x === "object") x.parentNode = el; el.kinder.push(x); } },
    replaceChildren(...k){ el.kinder = []; el.append(...k); },
    remove(){ if (el.parentNode) el.parentNode.kinder = el.parentNode.kinder.filter(x => x !== el); },
    setAttribute(k, v){ el.attrs[k] = String(v); if (k === "hidden") el.hidden = true; },
    getAttribute(k){ return el.attrs[k] === undefined ? null : el.attrs[k]; },
    hasAttribute(k){ return k in el.attrs; },
    removeAttribute(k){ delete el.attrs[k]; },
    addEventListener(art, fn){ (el._an ||= {})[art] ||= []; el._an[art].push(fn); },
    removeEventListener(){},
    focus(){ el.document.activeElement = el; },
    get isConnected(){ let p = el; while (p.parentNode) p = p.parentNode; return !!p.__imBaum; },
    querySelector(sel){ return l2Finde(el, sel)[0] || null; },
    querySelectorAll(sel){ return l2Finde(el, sel); },
    get className(){ return el.attrs.class || ""; },
    set className(v){ el.attrs.class = String(v); },
    get classList(){ return {
      add(...k){ const l = l2Klassen(el); for (const x of k) if (!l.includes(x)) l.push(x); el.attrs.class = l.join(" "); },
      remove(...k){ el.attrs.class = l2Klassen(el).filter(x => !k.includes(x)).join(" "); },
      contains: k => l2Klassen(el).includes(k),
      toggle(k, an){ const drin = l2Klassen(el).includes(k), soll = an === undefined ? !drin : !!an; if (soll) el.classList.add(k); else el.classList.remove(k); return soll; },
    }; },
    set textContent(v){ el._text = String(v); el.kinder = []; },
    get textContent(){ return el.kinder.length ? el.kinder.map(l2Text).join("") : el._text; },
    get children(){ return el.kinder.filter(k => k && k.tag); },
    get lastElementChild(){ return el.children[el.children.length - 1] || null; },
  };
  return el;
}
function l2Klassen(el){ return String((el && el.attrs && el.attrs.class) || "").split(/\s+/).filter(Boolean); }
function l2Text(k){ return k == null ? "" : typeof k === "string" ? k : String(k.textContent == null ? "" : k.textContent); }
function l2Finde(el, sel){
  const treffer = [], teile = String(sel).split(",").map(s => s.trim()).filter(Boolean);
  const lauf = k => { for (const x of (k.kinder || [])) if (x && x.tag) { if (teile.some(s => l2Passt(x, s))) treffer.push(x); lauf(x); } };
  lauf(el);
  return treffer;
}
function l2Passt(el, sel){
  if (/^[a-z][a-z0-9]*$/i.test(sel)) return el.tag === sel;
  return String(sel).split(/(?=[.#\[])/).filter(Boolean).every(t => {
    if (t[0] === ".") return l2Klassen(el).includes(t.slice(1));
    if (t[0] === "#") return el.attrs.id === t.slice(1);
    if (t[0] === "[") { const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(t); if (!m) return false; return m[2] === undefined ? m[1] in el.attrs : String(el.attrs[m[1]]) === m[2]; }
    return el.tag === t;
  });
}
function l2Welt(){
  if (typeof require !== "function") return null;
  const vm = require("vm"), fs = require("fs"), path = require("path");
  const koerper = l2Knoten("body"); koerper.__imBaum = true;
  const dokument = {
    readyState: "complete", body: koerper, documentElement: l2Knoten("html"), activeElement: null,
    createElement: tag => l2Knoten(tag), createElementNS: (ns, tag) => l2Knoten(tag),
    createTextNode: t => ({nodeType: 3, textContent: String(t)}),
    addEventListener(){}, removeEventListener(){},
    querySelector: sel => l2Finde(koerper, sel)[0] || null,
    querySelectorAll: sel => l2Finde(koerper, sel),
  };
  koerper.document = dokument;
  const zellen = [], haken = [];
  const BusLeih = {an(n, f){ const w = Bus.an(n, f); haken.push(w); return w; }, aus: (n, f) => Bus.aus(n, f), senden: (n, d) => Bus.senden(n, d)};
  const labor = {netz: null, zeile: l2Knoten("div"), aufbau: null, werkzeug(){}, auffrischen(){}, hervorheben(){},
    laden(netz, o){ labor.netz = netz; labor.aufbau = o || null; labor.zeile = l2Knoten("div"); koerper.append(labor.zeile); if (labor.aufbau?.auftrag) labor.aufbau.auftrag(labor.zeile); },
    auftragNeu(){ if (labor.aufbau?.auftrag) { labor.zeile.replaceChildren(); labor.aufbau.auftrag(labor.zeile); } }};
  const bereich = {
    document: dokument, console: {log(){}, error(){}, warn(){}, info(){}, debug(){}}, LABOR_VERSION: "test",
    innerWidth: 1366, innerHeight: 768, Spiel, DATEN, Bus: BusLeih, store, L, eur, zahlDe, heute, datumDe, jetzt, plusTage,
    Plattform: {name: "browser", abzeichen(){}, an(){}, kann: () => ({ja: false}), fenster: {zeigen(){}}},
    setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, clearInterval(){},
    requestAnimationFrame: fn => { try { fn(0); } catch (e) {} return 0; },
    performance: {now: () => 0},
  };
  vm.createContext(bereich);
  const lies = rel => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
  vm.runInContext(lies("src/ui/dom.js"), bereich, {filename: "src/ui/dom.js"});
  const UI = vm.runInContext("UI", bereich);
  UI.app = {aktuell: "labor", status(){}, aktualisieren(){}, registrieren(){}, einstellungAbschnitt(){}, dialogOeffnen(){}, dialogZu(){}, ansicht(){}};
  UI.symbol = () => l2Knoten("span");
  UI.labor = labor;
  UI.ebenen = {fuerSkills: () => null}; UI.blatt = {zeichnen(){}}; UI.wiki = {oeffnen(){}};
  UI.bewegung = () => "aus"; UI.klang = {spielen(){}}; UI.ereignisse = {vormerken(){}};
  UI.toast = () => {}; UI.toast.zu = () => {};
  UI.sandbox = null;
  vm.runInContext(lies("src/ui/spiel.js"), bereich, {filename: "src/ui/spiel.js"});
  const oeffnen = iid => { bereich.__iid = iid; vm.runInContext("UI.spiel.oeffnen(globalThis.__iid)", bereich); };
  return {UI, document: dokument, oeffnen, abmelden(){ for (const w of haken.splice(0)) { try { w(); } catch (e) {} } }};
}
