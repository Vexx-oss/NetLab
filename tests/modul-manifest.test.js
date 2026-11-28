"use strict";
/* MODUL-MANIFEST (4.0, W0): src/module.json ist die EINZIGE Modulquelle.
   Dieser Test prüft das Manifest GEGEN DAS DATEISYSTEM – keine Suche im Quelltext:
   jede Schicht deckt ihren Ordner vollständig ab, jede .js aus src/ steht genau einmal,
   kopf-/schluss-Dateien existieren, der Lernmotor ist da, und der Testlauf hat genau die
   headless-Schichten in Manifest-Reihenfolge geladen. Er ist falsch zu bekommen: eine neue
   .js ohne Eintrag, ein Tippfehler in kopf, oder ein headless-Flag, das tests/run.js nicht
   befolgt, macht ihn rot.
   Allein lauffähig:  node tests/modul-manifest.test.js */
(function () {
  /* Im Browser (web/tests.html) gibt es kein Dateisystem und kein require: nichts registrieren. */
  if (typeof require !== "function") return;
  const fs = require("fs"), path = require("path"), vm = require("vm");
  const allein = typeof gruppe === "undefined" && typeof document === "undefined";
  if (allein) {
    const code = [fs.readFileSync(path.join(__dirname, "harness.js"), "utf8"),
                  fs.readFileSync(__filename, "utf8"), "testsAusfuehren();"];
    const ctx = vm.createContext({console, setTimeout, clearTimeout, Date, Math, JSON, Intl, require, __dirname, __filename, ALLEIN_LAUF: true});
    let ergebnisse;
    try { ergebnisse = vm.runInContext(code.join("\n;\n"), ctx, {filename: "modul-manifest.test.js"}); }
    catch (e) { console.error("LADEFEHLER:", (e && e.stack) || e); process.exit(2); }
    const rot = ergebnisse.filter(e => !e.ok);
    for (const e of ergebnisse) console.log((e.ok ? "✓ " : "✗ ") + e.name + (e.ok ? "" : "\n    " + String(e.fehler).replace(/\n/g, "\n    ")));
    console.log(`\n${ergebnisse.length - rot.length}/${ergebnisse.length} grün`);
    process.exit(rot.length ? 1 : 0);
  }
  /* Browser: kein Dateisystem – oben bereits ausgestiegen. */
  gruppe("Modul-Manifest", () => {
    const WURZEL = path.join(__dirname, ".."), SRC = path.join(WURZEL, "src");
    const manifest = () => JSON.parse(fs.readFileSync(path.join(SRC, "module.json"), "utf8"));
    const alle_schichten = () => { const m = manifest(); return Array.isArray(m.schichten) ? m.schichten : []; };

    /* Manifest-Reihenfolge einer Schicht: kopf -> uebrige alphabetisch -> schluss. */
    function reihe(s) {
      const d = path.join(SRC, s.ordner);
      const alle = fs.readdirSync(d).filter(n => n.endsWith(".js")).sort();
      return [...s.kopf, ...alle.filter(n => !s.kopf.includes(n) && !s.schluss.includes(n)), ...s.schluss];
    }

    pruefe("Fassung 1, jede Schicht vollständig deklariert", () => {
      const m = manifest();
      erwarte.gleich(m.fassung, 1, "Manifest-Fassung");
      erwarte.wahr(Array.isArray(m.schichten), "\"schichten\" ist eine Liste");
      erwarte.wahr((m.schichten || []).length >= 8, "Schichten: " + (m.schichten || []).length + " (Soll >= 8)");
      for (const s of m.schichten || []) {
        erwarte.wahr(typeof s.ordner === "string" && s.ordner.length > 0, "ordner fehlt");
        erwarte.wahr(Array.isArray(s.kopf) && Array.isArray(s.schluss), "kopf/schluss sind Listen in " + s.ordner);
        erwarte.wahr(typeof s.headless === "boolean", "headless ist ein Wahrheitswert in " + s.ordner);
        for (const n of s.kopf || []) erwarte.wahr(n.endsWith(".js"), "kopf-Datei ohne .js in " + s.ordner + ": " + n);
        for (const n of s.schluss || []) erwarte.wahr(n.endsWith(".js"), "schluss-Datei ohne .js in " + s.ordner + ": " + n);
      }
      const ordner = (m.schichten || []).map(s => s.ordner);
      const doppelt = ordner.filter((o, i) => ordner.indexOf(o) !== i);
      erwarte.gleich(doppelt, [], "doppelte Schichtordner");
    });

    pruefe("jede Schicht deckt ihren Ordner genau ab (kopf, Alphabet, schluss)", () => {
      for (const s of alle_schichten()) {
        if (s.ordner === "@lernmotor") continue;
        const d = path.join(SRC, s.ordner);
        erwarte.wahr(fs.existsSync(d) && fs.statSync(d).isDirectory(), "Schichtordner fehlt: src/" + s.ordner);
        if (!fs.existsSync(d)) continue;
        const alle = fs.readdirSync(d).filter(n => n.endsWith(".js")).sort();
        const liste = reihe(s);
        erwarte.gleich(liste.slice().sort(), alle, "Dateien in src/" + s.ordner + " gegen Manifest");
        erwarte.gleich(liste.length, new Set(liste).size, "keine Datei doppelt in src/" + s.ordner);
      }
    });

    pruefe("jede .js in src/ ist genau einmal gelistet, keine außerhalb der Schichtordner", () => {
      const schichten = alle_schichten();
      const ordner = new Set(schichten.map(s => s.ordner).filter(o => o !== "@lernmotor"));
      const vorhanden = [];
      (function suche(d) {
        for (const e of fs.readdirSync(d, {withFileTypes: true})) {
          const p = path.join(d, e.name);
          if (e.isDirectory()) suche(p);
          else if (e.name.endsWith(".js")) vorhanden.push(path.relative(SRC, p).split(path.sep).join("/"));
        }
      })(SRC);
      const ausserhalb = vorhanden.filter(rel => {
        const teile = rel.split("/");
        return teile.length !== 2 || !ordner.has(teile[0]);
      }).sort();
      erwarte.gleich(ausserhalb, [], "JS-Dateien außerhalb src/<schicht>/<datei>.js");
      const drinnen = vorhanden.filter(rel => {
        const teile = rel.split("/");
        return teile.length === 2 && ordner.has(teile[0]);
      }).sort();
      const gelistet = [];
      for (const s of schichten) {
        if (s.ordner === "@lernmotor") continue;
        const d = path.join(SRC, s.ordner);
        if (!fs.existsSync(d)) continue;
        for (const n of fs.readdirSync(d).filter(x => x.endsWith(".js"))) gelistet.push(s.ordner + "/" + n);
      }
      erwarte.gleich(gelistet.slice().sort(), drinnen, "gelistete Dateien gegen Dateisystem");
      erwarte.gleich(gelistet.length, new Set(gelistet).size, "eine Datei ist mehrfach gelistet");
    });

    pruefe("Lernmotor: genau eine Schicht, Datei vorhanden", () => {
      const lm = alle_schichten().filter(s => s.ordner === "@lernmotor");
      erwarte.gleich(lm.length, 1, "@lernmotor-Schichten");
      const da = [path.join(WURZEL, "fremd", "lernmotor.js"),
                  path.resolve(WURZEL, "..", "FISI-Spielhalle", "src", "lernmotor.js")].some(f => fs.existsSync(f));
      erwarte.wahr(da, "Lernmotor fehlt (fremd/lernmotor.js und Quelle daneben)");
    });

    pruefe("Testlauf lädt genau die headless-Schichten in Manifest-Reihenfolge", () => {
      /* Allein geladen (node tests/modul-manifest.test.js) gibt es keinen Testlauf – nichts zu lesen.
         Im normalen Lauf setzt tests/run.js LABOR_MODULE; fehlt es, ist das rot. */
      if (typeof ALLEIN_LAUF !== "undefined") return;
      const soll = [];
      for (const s of alle_schichten()) {
        if (!s.headless) continue;
        if (s.ordner === "@lernmotor") { soll.push("@lernmotor"); continue; }
        for (const n of reihe(s)) soll.push(s.ordner + "/" + n);
      }
      const ist = typeof LABOR_MODULE === "undefined" ? null : LABOR_MODULE;
      erwarte.gleich(ist, soll, "von tests/run.js geladene Module");
    });
  });
})();
