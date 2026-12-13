"use strict";
/* Headless-Testlauf:  wsl -d Ubuntu -- node tests/run.js [filter]
   Lädt alle headless-fähigen Module (Reihenfolge wie bauen.py) in einen gemeinsamen vm-Kontext,
   dann tests/harness.js und alle tests/*.test.js. Kein npm, nur Node-Bordmittel. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const WURZEL = path.resolve(__dirname, ".."), SRC = path.join(WURZEL, "src");

/* Der Lernmotor wird mit Netzwerk-Labor und FISI-Spielhalle geteilt. Liegt die Spielhalle
   daneben, hat sie Vorrang; sonst greift die Kopie im Repositorium (fremd/lernmotor.js).
   Ohne diesen Rückfall wäre der Testlauf in einem frischen Klon (und auf GitHub) nicht
   lauffähig — die Datei läge außerhalb des Repositoriums. Ihr Herkunftskopf wird
   abgeschnitten, damit beide Wege dieselbe Quelle laden. Gleiche Logik wie in bauen.py. */
const LERNMOTOR_QUELLE = path.resolve(WURZEL, "..", "FISI-Spielhalle", "src", "lernmotor.js");
const LERNMOTOR_KOPIE = path.join(WURZEL, "fremd", "lernmotor.js");
function lernmotor() {
  if (fs.existsSync(LERNMOTOR_QUELLE)) return { pfad: LERNMOTOR_QUELLE, kopie: false };
  if (fs.existsSync(LERNMOTOR_KOPIE)) return { pfad: LERNMOTOR_KOPIE, kopie: true };
  throw new Error("Kein Lernmotor gefunden: weder " + LERNMOTOR_QUELLE + " noch " + LERNMOTOR_KOPIE);
}
const LM = lernmotor();
const KOPF = /^\/\*\s*=+[\s\S]*?=+\s*\*\/\s*/;

/* Die Schichten stehen in src/module.json – der EINZIGEN Modulquelle (auch bauen.py,
   tools/sim-stand.js, tools/texte-messen.js und tools/stand.py lesen sie). Geladen werden nur
   Schichten mit headless=true, in Manifest-Reihenfolge. Geprüft von tools/modul-pruefen.py und
   tests/modul-manifest.test.js. */
const MANIFEST = JSON.parse(fs.readFileSync(path.join(SRC, "module.json"), "utf8"));
function module(){
  const liste = [];
  for (const s of MANIFEST.schichten) {
    if (!s.headless) continue;
    if (s.ordner === "@lernmotor") { liste.push(LM.pfad); continue; }
    const d = path.join(SRC, s.ordner); if (!fs.existsSync(d)) continue;
    const kopf = s.kopf || [], schluss = s.schluss || [];
    const alle = fs.readdirSync(d).filter(n => n.endsWith(".js")).sort();
    const reihe = [...kopf.filter(n => alle.includes(n)), ...alle.filter(n => !kopf.includes(n) && !schluss.includes(n)), ...schluss.filter(n => alle.includes(n))];
    for (const n of reihe) liste.push(path.join(d, n));
  }
  return liste;
}
/* Dieselbe Liste als Manifestnamen (relativ zu src/) für den Verhaltenstest
   tests/modul-manifest.test.js: er prüft, dass genau die headless-Schichten geladen wurden. */
const LABOR_MODULE = module().map(f => f === LM.pfad ? "@lernmotor" : path.relative(SRC, f).split(path.sep).join("/"));
function inhalt(f) {
  const t = fs.readFileSync(f, "utf8");
  return f === LM.pfad && LM.kopie ? t.replace(KOPF, "") : t;
}
/* Der Testbereich bekommt `require`, `__dirname` und `__filename` mit: dadurch kann eine Testdatei
   eine Datei aus `src/ui/` (oder einer anderen nicht-headless Schicht) selbst nachladen und genau die
   Datei prüfen, die im Programm läuft. Ohne sie ist `typeof require === "undefined"` und ein Test, der
   eine UI-Datei laden will, nimmt fälschlich einen Browser-Zweig. Gemessen und begründet von
   `lernstand-hilfe` am 07.10.2026 (tests/run.js:42 war die Ursache von drei roten Tests).
   Die Schichten mit `headless = False` werden weiterhin NICHT automatisch geladen — die UI-Schicht
   braucht `document`, und tests.html enthält sie nicht. */
const ctx = vm.createContext({console, setTimeout, clearTimeout, Date, Math, JSON, Intl, require, __dirname, __filename});
const code = [`"use strict"; const LABOR_VERSION = "test";`, `const LABOR_MODULE = ${JSON.stringify(LABOR_MODULE)};`];
for (const f of module()) code.push(`/* ${path.relative(WURZEL, f)} */\n` + inhalt(f));
code.push(fs.readFileSync(path.join(__dirname, "harness.js"), "utf8"));
/* Filter: führende Striche werden abgeschnitten, damit `node tests/run.js --klassenraum` dasselbe
   tut wie `node tests/run.js klassenraum`. Die Abnahme in docs/entwicklung/Klassenraum/D nennt die
   Form mit Strichen — vorher lief sie ins Leere und meldete „0/0 grün (Exit 0)": ein grüner Lauf,
   der nichts geprüft hat (Befund K2, Bilanz – Agententeam 2.0). */
/* QUA-03 (3.0): Quellen-Gate VOR dem Lauf — Tests dürfen keine unfalsifizierbaren Zusicherungen
   enthalten (Befund Q3/Q4, berichte/qualitaet.md). Werkzeug tools/quellen-gate.js maskiert
   Kommentare/Strings/Regex und meldet nur echten CODE (r-arch-Befund). Ein Fund bricht den Lauf
   VOR dem Ausführen mit Datei:Zeile ab (Exit 1); Schnelltest ohne Testlauf:
   `node tools/quellen-gate.js`. Die 0-Zusicherungen zählt weiterhin tests/harness.js (Skip-Gate). */
const {pruefeQuellen} = require(path.join(__dirname, "..", "tools", "quellen-gate.js"));
const filter = (process.argv[2] || "").replace(/^-+/, "");
const testdateien = fs.readdirSync(__dirname).filter(n => n.endsWith(".test.js")).sort();
const quellen = [];
for (const n of testdateien) {
  const text = fs.readFileSync(path.join(__dirname, n), "utf8");
  quellen.push({datei: "tests/" + n, text});
  code.push(`/* tests/${n} */\n` + text);
}
const quellenGate = pruefeQuellen(quellen);
if (quellenGate.funde.length) {
  console.error(`\n${quellenGate.funde.length} unfalsifizierbare Zusicherung(en) im Testbestand — das ist kein grüner Lauf (QUA-03, Architektur § 16.2):`);
  for (const f of quellenGate.funde) console.error(`  - ${f.datei}:${f.zeile} — ${f.was}\n      ${f.text.slice(0, 160)}`);
  console.error("Regel: eine Zusicherung muss falsch sein können. Ein Test ohne Zusicherung zählt als übersprungen (harness.js).");
  process.exit(1);
}

code.push(`testsAusfuehren();`);
/* QUA-03 (3.0): console.error aus dem Testbereich zählen. Befund Review – Testqualität § 7.1:
   ein werfender Bus-Hörer schrieb auf stderr, die Suite blieb grün. Jetzt ist jeder console.error
   im Testbereich ein roter Lauf — er zeigt einen Fehlerpfad, den niemand sieht. */
const fehlerAusgaben = [];
const originalError = console.error;
console.error = function(...a) { fehlerAusgaben.push(a.map(x => String(x)).join(" ")); return originalError.apply(console, a); };
let ergebnisse;
try { ergebnisse = vm.runInContext(code.join("\n;\n"), ctx, {filename: "labor-tests.js"}); }
catch (e) { console.error = originalError; console.error("LADEFEHLER:", e && e.stack || e); process.exit(2); }
console.error = originalError;
const gezeigt = ergebnisse.filter(e => !filter || e.name.toLowerCase().includes(filter.toLowerCase()));
let fehler = 0;
for (const e of gezeigt) {
  if (e.ok) console.log(`✓ ${e.name}${e.ms > 300 ? `  (${e.ms} ms)` : ""}`);
  else { fehler++; console.log(`✗ ${e.name}\n    ${e.fehler.replace(/\n/g, "\n    ")}`); }
}
console.log(`\n${gezeigt.length - fehler}/${gezeigt.length} grün${fehler ? `, ${fehler} ROT` : ""}  (${testdateien.length} Testdateien, ${module().length} Module)`);
/* Ein Filter, der nichts trifft, ist KEIN grüner Lauf: „0/0 grün" hat in dieser Sitzung einmal
   einen kaputten Abnahmebefehl verdeckt. Deshalb hier ausdrücklich rot. */
if (filter && gezeigt.length === 0) {
  console.error(`KEIN Test passt zum Filter „${filter}" — 0 von ${ergebnisse.length} Fällen geprüft. Das ist kein grüner Lauf.`);
  process.exit(1);
}
/* Skip-Gate (Architektur § 16.2): Ein Test ohne eine einzige Zusicherung hat nichts geprüft und
   gilt als übersprungen. Bisher stand die Zahl nur als Text unter der Bilanz — ein Lauf, in dem
   sich 40 Tests still ausstiegen, endete mit Exit 0 und „N/N grün". Jetzt ist der Lauf rot.
   Die Definition „übersprungen = 0 Zusicherungen" bleibt in tests/harness.js; hier wird der dort
   gesetzte Merker (`uebersprungen`) nur ausgezählt. Gilt für den GANZEN Lauf, nicht nur für den
   gefilterten Ausschnitt: ein stiller Aussteiger ist auch dann ein Fehler. */
const uebersprungene = ergebnisse.filter(e => e.ok && e.uebersprungen);
if (uebersprungene.length) {
  console.error(`\n${uebersprungene.length} Test(s) ohne eine einzige Zusicherung – als übersprungen gewertet. Das ist kein grüner Lauf (Architektur § 16.2):`);
  for (const e of uebersprungene) console.error(`  - ${e.name}`);
}
/* QUA-03 (3.0): console.error-Zähler — in JEDEM Lauf sichtbar (Review – Testqualität § 7.1). */
console.log("\nconsole.error im Testbereich: " + fehlerAusgaben.length);
if (fehlerAusgaben.length) {
  console.error(`\n${fehlerAusgaben.length} console.error-Aufruf(e) im Testbereich — ein Fehlerpfad bleibt sonst unbemerkt (Review – Testqualität § 7.1). Das ist kein grüner Lauf:`);
  for (const z of fehlerAusgaben.slice(0, 20)) console.error("  - " + z.slice(0, 300).replace(/\n/g, "\n    "));
}
/* Exit-Code setzen statt process.exit(): Bei gepuffertem stdout (Pipe in CI) kann process.exit()
   die zuletzt geschriebenen Zeilen verschlucken — die Bilanzzeile fehlte dann im Protokoll und das
   Zähl-Gate meldete fälschlich „keine Bilanzzeile" (belegt: Actions-Lauf 49168449420, Node 24). */
process.exitCode = fehler || uebersprungene.length || fehlerAusgaben.length ? 1 : 0;
