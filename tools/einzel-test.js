#!/usr/bin/env node
"use strict";
/* Einzelne Testdatei ohne den vollen Lauf ausführen:  node tools/einzel-test.js tests/foo.test.js
   Lädt dieselben headless-Schichten wie tests/run.js (Quelle: src/module.json), dann
   tests/harness.js und genau die genannte Testdatei. Gedacht für die Merge-Queue und Squads:
   ein Fehler in einer Datei kostet Sekunden statt Minuten. Kein npm, keine Abhängigkeiten.
   Der volle Lauf bleibt `sh tools/test.sh`. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const W = path.resolve(__dirname, ".."), SRC = path.join(W, "src");
const datei = process.argv[2];
if (!datei) {
  console.error("Aufruf: node tools/einzel-test.js tests/name.test.js");
  process.exit(2);
}
const testPfad = path.isAbsolute(datei) ? datei : path.join(W, datei);
if (!fs.existsSync(testPfad)) { console.error("Testdatei fehlt: " + testPfad); process.exit(2); }

const man = JSON.parse(fs.readFileSync(path.join(SRC, "module.json"), "utf8"));
const ctx = vm.createContext({console, setTimeout, clearTimeout, Date, Math, JSON, Intl, require,
  __dirname: path.dirname(testPfad), __filename: testPfad});
const code = ['"use strict"; const LABOR_VERSION = "einzeltest";'];
const LM = fs.existsSync(path.join(W, "..", "FISI-Spielhalle", "src", "lernmotor.js"))
  ? path.join(W, "..", "FISI-Spielhalle", "src", "lernmotor.js")
  : path.join(W, "fremd", "lernmotor.js");
for (const s of man.schichten) {
  if (!s.headless) continue;
  if (s.ordner === "@lernmotor") {
    let t = fs.readFileSync(LM, "utf8");
    if (LM.includes("fremd")) t = t.replace(/^\/\*\s*=+[\s\S]*?=+\s*\*\/\s*/, "");
    code.push(t);
    continue;
  }
  const d = path.join(SRC, s.ordner);
  const alle = fs.readdirSync(d).filter(n => n.endsWith(".js")).sort();
  const reihe = [...(s.kopf || []), ...alle.filter(n => !(s.kopf || []).includes(n) && !(s.schluss || []).includes(n)), ...(s.schluss || [])];
  for (const n of reihe) code.push(fs.readFileSync(path.join(d, n), "utf8"));
}
code.push(fs.readFileSync(path.join(W, "tests", "harness.js"), "utf8"));
code.push(fs.readFileSync(testPfad, "utf8"));
code.push("testsAusfuehren();");
let r;
try { r = vm.runInContext(code.join("\n;\n"), ctx, {filename: path.basename(testPfad)}); }
catch (e) { console.error("LADEFEHLER:", (e && e.stack) || e); process.exit(2); }
const rot = r.filter(x => !x.ok);
for (const x of rot) console.log("ROT:", x.name, "\n", x.fehler);
console.log(`${r.length - rot.length}/${r.length} grün, ${r.filter(x => x.uebersprungen).length} übersprungen`);
process.exit(rot.length ? 1 : 0);
