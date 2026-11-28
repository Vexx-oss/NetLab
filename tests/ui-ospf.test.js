"use strict";
/* UI: OSPF im Inspektor und auf der Routen-Ebene (Architektur § 29, Fleet 4.0 W1b)
   BEFUND: OSPF war nur über die Konsole erreichbar (show ip route / show ip ospf neighbor).
   JETZT: Der Routing-Reiter zeigt die gelernten OSPF-Routen mit Typ (O / O IA / O*E2), Metrik und
   Next Hop in derselben Tabelle wie die statischen Routen und darunter die OSPF-Nachbarn; die
   Ebenen-Ansicht „Routen“ schreibt OSPF-Zeilen wie statische (Präfix + „via“) in die Karte.

   BAUART: echtes src/ui/inspektor.js und src/ui/ebenen.js in einem eigenen vm-Bereich mit
   DOM-Ersatz; die Simulation läuft headless. Geprüft werden Daten und die gerenderten Abschnitte –
   keine DOM-Knoten werden mit erwarte.gleich verglichen (nur Text und Zählungen). */
const UO_LADEN = (() => {
  try { return typeof require === "function" && typeof document === "undefined" && typeof Sim === "object" && !!Sim.ospf; }
  catch (e) { return false; }
})();
const UO_ZUSATZ = UO_LADEN ? "" : " (kein require im Testbereich – nur unter node tests/run.js)";

/* ================= DOM-Ersatz (nur was Inspektor und Karten brauchen) ================= */
function uoKnoten(tag){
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
    addEventListener(art, fn){ (el.listeners[art] ||= []).push(fn); },
    removeEventListener(){},
    querySelector(sel){ return uoFinde(el, sel)[0] || null; },
    querySelectorAll(sel){ return uoFinde(el, sel); },
    focus(){}, blur(){}, scrollIntoView(){}, select(){}, setSelectionRange(){},
    getClientRects(){ return [{width: 300, height: 20}]; },
    getBoundingClientRect(){ return {width: 300, height: 20, left: 0, top: 0}; },
    get className(){ return el.attrs.class || ""; },
    set className(v){ el.attrs.class = String(v); },
    get classList(){
      return {
        add(...k){ const l = uoKlassen(el); for (const x of k) if (!l.includes(x)) l.push(x); el.attrs.class = l.join(" "); },
        remove(...k){ el.attrs.class = uoKlassen(el).filter(x => !k.includes(x)).join(" "); },
        contains: x => uoKlassen(el).includes(x),
        toggle(x, an){ const drin = uoKlassen(el).includes(x), soll = an === undefined ? !drin : !!an; if (soll) el.classList.add(x); else el.classList.remove(x); return soll; },
      };
    },
    set innerHTML(v){ el._text = String(v); el.kinder = []; },
    get innerHTML(){ return el._text; },
    set textContent(v){ el._text = String(v); el.kinder = []; },
    get textContent(){ return el.kinder.length ? el.kinder.map(uoText).join("") : el._text; },
    get children(){ return el.kinder.filter(k => k && k.nodeType === 1); },
    get isConnected(){ let p = el; while (p.parentNode) p = p.parentNode; return !!p.__imBaum; },
  };
  return el;
}
function uoText(k){ return k == null ? "" : typeof k === "string" ? k : String(k.textContent == null ? "" : k.textContent); }
function uoKlassen(el){ return String(el.attrs && el.attrs.class || "").split(/\s+/).filter(Boolean); }
function uoPasst(el, sel){
  const s = String(sel).trim();
  if (/^[a-z][a-z0-9]*$/i.test(s)) return el.tag === s;
  const teile = s.match(/\.[\w-]+/g) || [];
  return teile.length > 0 && teile.every(t => uoKlassen(el).includes(t.slice(1)));
}
function uoFinde(el, sel){
  const t = [];
  for (const teil of String(sel).split(",")) {
    const s = teil.trim(); if (!s) continue;
    const lauf = k => { for (const x of k.kinder || []) if (x && x.tag) { if (uoPasst(x, s)) t.push(x); lauf(x); } };
    lauf(el);
  }
  return t;
}
function uoWelt(){
  const fs = require("fs"), path = require("path"), vm = require("vm");
  const dok = {
    body: uoKnoten("body"), documentElement: uoKnoten("html"), activeElement: null,
    createElement: t => uoKnoten(t), createElementNS: (ns, t) => uoKnoten(t),
    createTextNode: t => ({nodeType: 3, textContent: String(t)}),
    querySelector(){ return null; }, querySelectorAll(){ return []; }, addEventListener(){}, removeEventListener(){},
  };
  const fehler = [];
  const bereich = {
    console: {log(){}, warn(){}, error(...a){ fehler.push(a.map(x => x && x.message ? x.message : String(x)).join(" ")); }},
    document: dok, setTimeout: () => 0, clearTimeout(){}, requestAnimationFrame: () => 0,
    Math, JSON, Intl, Date,
    Sim, Modell, IP, esc,
    Bus: {an(){ return () => {}; }, aus(){}, senden(){}},
    store: {get: () => ({}), set(){}},
    UI: undefined,
  };
  vm.createContext(bereich);
  const lies = f => fs.readFileSync(path.join(__dirname, "..", "src", "ui", f), "utf8");
  vm.runInContext(lies("dom.js"), bereich, {filename: "ui/dom.js"});
  vm.runInContext(lies("ebenen.js"), bereich, {filename: "ui/ebenen.js"});
  vm.runInContext(lies("inspektor.js"), bereich, {filename: "ui/inspektor.js"});
  const UI = vm.runInContext("UI", bereich);
  UI.symbol = () => uoKnoten("span");
  UI.geraeteArt = g => ({titel: g === "router" ? "Router" : g});
  UI.geraetebild = () => null;
  UI.toast = () => {};
  return {UI, dok, fehler, bereich, knoten: uoKnoten};
}

/* ================= Prüfnetze ================= */
/* Zwei Router, je ein LAN, dazwischen eine /30-Strecke – wie tests/ospf.test.js (a). */
function uoNetzOspf(){
  const n = Modell.neu();
  Modell.geraet(n, "router", {id: "r1", name: "R1"});
  Modell.geraet(n, "router", {id: "r2", name: "R2"});
  Modell.geraet(n, "pc", {id: "pc1", name: "PC1"});
  Modell.geraet(n, "pc", {id: "pc2", name: "PC2"});
  Modell.verbinden(n, {geraet: "r1", port: "Gi0/1"}, {geraet: "r2", port: "Gi0/1"});
  Modell.verbinden(n, {geraet: "pc1"}, {geraet: "r1", port: "Gi0/0"});
  Modell.verbinden(n, {geraet: "pc2"}, {geraet: "r2", port: "Gi0/0"});
  const rIf = (id, port, ip, maske) => {
    Modell.setzen(n, id, `if.${port}.ip`, ip);
    Modell.setzen(n, id, `if.${port}.maske`, maske);
    Modell.setzen(n, id, `if.${port}.shutdown`, false);
  };
  rIf("r1", "Gi0/0", "10.0.1.1", "255.255.255.0");
  rIf("r1", "Gi0/1", "10.0.12.1", "255.255.255.252");
  rIf("r2", "Gi0/0", "10.0.2.1", "255.255.255.0");
  rIf("r2", "Gi0/1", "10.0.12.2", "255.255.255.252");
  const host = (id, ip) => {
    for (const [f, w] of Object.entries({ip, maske: "255.255.255.0", gw: ip.replace(/\d+$/, "1")})) Modell.setzen(n, id, "if.eth0." + f, w);
  };
  host("pc1", "10.0.1.10"); host("pc2", "10.0.2.10");
  const ospf = (netze, routerId) => ({prozess: 1, routerId, netze, passive: [], defaultOriginate: false});
  Modell.setzen(n, "r1", "ospf", ospf([
    {netz: "10.0.1.0", wc: "0.0.0.255", area: 0},
    {netz: "10.0.12.0", wc: "0.0.0.3", area: 0}], "1.1.1.1"));
  Modell.setzen(n, "r2", "ospf", ospf([
    {netz: "10.0.2.0", wc: "0.0.0.255", area: 0},
    {netz: "10.0.12.0", wc: "0.0.0.3", area: 0}], "2.2.2.2"));
  /* Eine statische Route, die neben der OSPF-Route stehen bleiben muss (gleiche Tabelle). */
  Modell.setzen(n, "r1", "routen", [{netz: "192.0.2.0", maske: "255.255.255.0", nh: "10.0.12.2", aus: null, ad: 1}]);
  return n;
}
/* Router ohne OSPF: nur ein LAN und eine statische Route. */
function uoNetzOhneOspf(){
  const n = Modell.neu();
  Modell.geraet(n, "router", {id: "r1", name: "R1"});
  Modell.geraet(n, "pc", {id: "pc1", name: "PC1"});
  Modell.verbinden(n, {geraet: "pc1"}, {geraet: "r1", port: "Gi0/0"});
  Modell.setzen(n, "r1", "if.Gi0/0.ip", "10.9.0.1");
  Modell.setzen(n, "r1", "if.Gi0/0.maske", "255.255.255.0");
  Modell.setzen(n, "r1", "if.Gi0/0.shutdown", false);
  Modell.setzen(n, "r1", "routen", [{netz: "192.0.2.0", maske: "255.255.255.0", nh: "10.9.0.9", aus: null, ad: 1}]);
  return n;
}

const UO_FAELLE = ["1 · OSPF-Routen stehen mit Typ, Metrik und Next Hop in der Routingtabelle",
                   "2 · OSPF-Nachbarn stehen im Routing-Reiter (Router-ID, Zustand, Schnittstelle)",
                   "3 · Ohne OSPF-Konfiguration: keine OSPF-Zeilen, keine Nachbarn, kein Fehler",
                   "4 · Ebenen-Ansicht „Routen“ zeichnet OSPF-Zeilen wie statische (via Next Hop)",
                   "5 · Der gerenderte Routing-Reiter zeigt die OSPF-Nachbarn (Wirkung, nicht nur Daten)"];

gruppe("UI: OSPF im Inspektor und auf der Routen-Ebene" + UO_ZUSATZ, () => {
  if (!UO_LADEN) { pruefe("OSPF-UI: nur unter node tests/run.js prüfbar", () => { erwarte.wahr(false, "require fehlt"); }); return; }

  pruefe(UO_FAELLE[0], () => {
    const w = uoWelt();
    const n = uoNetzOspf();
    const p = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 5});
    erwarte.wahr(p.ok, p.text);
    const d = w.UI.inspektor._intern.routingDaten(n.geraete.r1, n);
    erwarte.gleich(d.ospf, true, "OSPF ist konfiguriert");
    const o = d.zeilen.find(x => x.typ === "O" && x.ziel === "10.0.2.0/24");
    erwarte.wahr(!!o, "O-Route 10.0.2.0/24 fehlt: " + JSON.stringify(d.zeilen));
    erwarte.gleich(o.nh, "10.0.12.2", "Next Hop der OSPF-Route");
    erwarte.gleich(o.metrik, 2, "Metrik der OSPF-Route");
    const s = d.zeilen.find(x => x.typ === "S" && x.ziel === "192.0.2.0/24");
    erwarte.wahr(!!s, "statische Route ist aus der Tabelle verschwunden: " + JSON.stringify(d.zeilen));
    erwarte.gleich(s.nh, "10.0.12.2", "statische Route behält ihren Next Hop");
    erwarte.gleich(d.zeilen.filter(x => /10\.0\.2\.0\/24/.test(x.ziel)).length, 1, "OSPF-Ziel steht genau einmal in der Tabelle");
    erwarte.gleich(w.fehler, [], "keine Fehler beim Aufbereiten");
  });

  pruefe(UO_FAELLE[1], () => {
    const w = uoWelt();
    const n = uoNetzOspf();
    const p = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 5});
    erwarte.wahr(p.ok, p.text);
    const d = w.UI.inspektor._intern.routingDaten(n.geraete.r1, n);
    erwarte.gleich(d.nachbarn.length, 1, "genau ein OSPF-Nachbar");
    const nb = d.nachbarn[0];
    erwarte.gleich(nb.routerId, "2.2.2.2");
    erwarte.passt(nb.zustand, /^FULL/, "Nachbar ist FULL (mit DR-Rolle)");
    erwarte.gleich(nb.ifc, "Gi0/1", "Schnittstelle des Nachbarn");
  });

  pruefe(UO_FAELLE[2], () => {
    const w = uoWelt();
    const n = uoNetzOhneOspf();
    const d = w.UI.inspektor._intern.routingDaten(n.geraete.r1, n);
    erwarte.gleich(d.ospf, false, "ohne router ospf ist OSPF aus");
    erwarte.gleich(d.nachbarn, [], "keine Nachbarn ohne OSPF");
    erwarte.gleich(d.zeilen.filter(x => String(x.typ).startsWith("O")), [], "keine OSPF-Zeilen ohne OSPF");
    const s = d.zeilen.find(x => x.typ === "S" && x.ziel === "192.0.2.0/24");
    erwarte.wahr(!!s, "die statische Route bleibt sichtbar: " + JSON.stringify(d.zeilen));
    erwarte.gleich(w.fehler, [], "ohne OSPF entsteht kein Fehler");
  });

  pruefe(UO_FAELLE[3], () => {
    const w = uoWelt();
    const n = uoNetzOspf();
    const p = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 5});
    erwarte.wahr(p.ok, p.text);
    const zeilen = w.UI.ebenen.routenZeilen(n, n.geraete.r1);
    const o = zeilen.find(z => z.startsWith("O 10.0.2.0/24"));
    erwarte.wahr(!!o, "OSPF-Zeile fehlt in der Routenkarte: " + JSON.stringify(zeilen));
    erwarte.enthaelt(o, "via 10.0.12.2", "OSPF-Zeile nennt den Next Hop wie eine statische Route");
    const st = zeilen.find(z => z.startsWith("S 192.0.2.0/24"));
    erwarte.wahr(!!st, "statische Zeile fehlt: " + JSON.stringify(zeilen));
    /* Die Karte selbst nimmt die Zeilen auf (Zeichnung wird nicht gebrochen). */
    const schicht = uoKnoten("g");
    const karten = w.UI.ebenen.zeichneKarten(schicht, n, id => ({x: 100, y: 100}), "routen");
    const k = karten.get("r1");
    erwarte.wahr(!!k, "Routen-Karte für R1 fehlt");
    erwarte.enthaelt(k.textContent, "O 10.0.2.0/24", "die Karte zeigt die OSPF-Route");
    /* Ohne OSPF keine O-Zeilen in der Karte. */
    const n2 = uoNetzOhneOspf();
    const z2 = w.UI.ebenen.routenZeilen(n2, n2.geraete.r1);
    erwarte.gleich(z2.filter(z => z.startsWith("O ")), [], "ohne OSPF keine O-Zeilen");
    erwarte.gleich(w.fehler, [], "die Karte zeichnet ohne Fehler");
  });

  pruefe(UO_FAELLE[4], () => {
    const w = uoWelt();
    const n = uoNetzOspf();
    const p = Sim.ping(n, "pc1", "10.0.2.10", {anzahl: 5});
    erwarte.wahr(p.ok, p.text);
    const c = w.knoten("div"); c.__imBaum = true;
    w.UI.inspektor.zeigen(c, n, "r1", null);
    w.UI.inspektor.reiter(c, "routing");
    const titel = uoFinde(c, ".in-abschnitt").map(x => uoText(uoFinde(x, "h4")[0]));
    erwarte.wahr(titel.includes("Routingtabelle (wirksam)"), "Routingtabelle fehlt: " + JSON.stringify(titel));
    erwarte.wahr(titel.includes("OSPF-Nachbarn"), "OSPF-Nachbarn fehlen: " + JSON.stringify(titel));
    erwarte.enthaelt(uoText(c), "2.2.2.2", "Nachbar-Router-ID steht im Reiter");
    erwarte.enthaelt(uoText(c), "FULL", "Nachbar-Zustand steht im Reiter");
    erwarte.enthaelt(uoText(c), "OSPF im eigenen Gebiet", "die Legende erklärt O");
    /* Ohne OSPF: der Reiter bleibt ruhig – keine OSPF-Sektion, keine OSPF-Zeile. */
    const w2 = uoWelt();
    const n2 = uoNetzOhneOspf();
    const c2 = w2.knoten("div"); c2.__imBaum = true;
    w2.UI.inspektor.zeigen(c2, n2, "r1", null);
    w2.UI.inspektor.reiter(c2, "routing");
    const titel2 = uoFinde(c2, ".in-abschnitt").map(x => uoText(uoFinde(x, "h4")[0]));
    erwarte.falsch(titel2.some(t => t.includes("OSPF")), "ohne OSPF entsteht eine OSPF-Sektion: " + JSON.stringify(titel2));
    /* Keine OSPF-Route im Reiter: die Zeilen tragen nur C/S/S* (die Legende erklärt die Codes). */
    const codes = uoFinde(c2, ".in-tabelle").flatMap(t => t.kinder).filter(x => x && x.tag === "tbody").flatMap(b => b.kinder)
      .filter(r => r && r.tag === "tr").map(r => uoText(uoFinde(r, "td")[0]));
    erwarte.falsch(codes.some(x => /^O/.test(x)), "ohne OSPF steht eine OSPF-Route in der Tabelle: " + JSON.stringify(codes));
    erwarte.gleich(w2.fehler, [], "ohne OSPF rendert der Reiter fehlerfrei");
  });
});
