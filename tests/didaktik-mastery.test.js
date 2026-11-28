"use strict";
/* DIDAKTIK L1: Ein Fehlversuch stuft NUR die gescheiterte Fertigkeit zurück – und höchstens um
   EINEN Kasten.

   Belegter Befund (Fleet – 4.0, Review Lernwirkung § 2): `Spiel.lernenNachAbnahme` rief bei einem
   Fehlversuch `L.ueben(id, false)` für ALLE Fertigkeiten des Tickets. Der geteilte Lernmotor setzt
   dabei jeden Kasten > 1 hart auf 1 (`fremd/lernmotor.js:63`) – aus Kasten 4 wurde 1. Ein Fehler in
   einem Teilziel löschte so die Teilbeherrschung unbeteiligter Fertigkeiten.

   Geprüft wird die WIRKUNG am echten Lernmotor: Kasten vorher/nachher, `due`, `f` (Fehlzähler) und
   die Rückgabe von `Spiel.lernenNachAbnahme`. Der Motor selbst bleibt unverändert (fremde Datei);
   die Rückstufung steuert `src/spiel/lernen.js`, wie im Auftrag verlangt. */
gruppe("Didaktik: Fehlversuch straft nur die gescheiterte Fertigkeit (L1)", () => {
  /* Wegwerf-Stand: Spiel und Lernmotor werden nach jedem Fall exakt zurückgesetzt. */
  function kapsel(fn){
    const alt = {st: Spiel._st, einst: Spiel._einst, lz: Spiel._lz, trocken: Spiel._trocken};
    const lern = L.st;
    const sicherung = JSON.parse(JSON.stringify({units: lern.units, log: lern.log, fehler: lern.fehler, tage: lern.tage, tests: lern.tests}));
    try {
      Spiel._trocken = false; Spiel._lz = {};
      Spiel._st = Spiel.leererStand(); Spiel._st.stufe = 99;
      Spiel._einst = Object.assign({}, Spiel.EINST_STANDARD);
      lern.units = {}; lern.log = []; lern.fehler = []; lern.tage = {};
      return fn();
    } finally {
      Spiel._st = alt.st; Spiel._einst = alt.einst; Spiel._lz = alt.lz; Spiel._trocken = alt.trocken;
      lern.units = sicherung.units; lern.log = sicherung.log; lern.fehler = sicherung.fehler; lern.tage = sicherung.tage; lern.tests = sicherung.tests;
      store.set("lern", lern);
      if (jetzt && typeof jetzt.frei === "function") jetzt.frei();
    }
  }

  const def = {id: "test-l1", titel: "Teilziel-Test", skills: ["lab.link", "lab.ip"]};
  const abnahme = () => ({bestanden: false, niveau: "E", def,
    ergebnisse: [{ok: false, ziel: {typ: "erreichbar", text: "PC erreicht Server"}, grund: "LINK_DOWN"}],
    kollateral: [], neustart: {}});
  /* Setzt einen Kasten ohne den Motor zu bemühen: Kasten, Fälligkeit, Zähler. */
  const setze = (id, box) => { L.st.units[id] = {box, due: plusTage(heute(), -1), r: 0, f: 0, last: null, sf: 0}; };

  pruefe("Nur die Fertigkeit des Fehlergrunds wird zurückgestuft", () => kapsel(() => {
    setze("lab.link", 3);
    setze("lab.ip", 3);
    const inst = {iid: "i-l1", hilfen: [], hilfeStufe: 0};
    const r = Spiel.lernenNachAbnahme(inst, def, abnahme());
    const von = id => r.find(x => x.id === id) || {};
    erwarte.gleich([von("lab.link").vorher, von("lab.link").nachher], [3, 2], "gescheiterte Fertigkeit: ein Kasten zurück");
    erwarte.gleich([von("lab.ip").vorher, von("lab.ip").nachher], [3, 3], "unbeteiligte Fertigkeit bleibt stehen");
    erwarte.gleich([L.box("lab.link"), L.box("lab.ip")], [2, 3], "so steht es im Lernmotor");
    erwarte.gleich(L.get("lab.ip").f, 0, "die unbeteiligte Fertigkeit bekommt keinen Fehlzähler");
    erwarte.gleich(L.get("lab.link").f, 1, "die gescheiterte Fertigkeit schon");
  }));

  pruefe("Rückstufung ist höchstens −1, nicht hart auf 1", () => kapsel(() => {
    setze("lab.link", 5);
    const inst = {iid: "i-l1b", hilfen: [], hilfeStufe: 0};
    const r = Spiel.lernenNachAbnahme(inst, def, abnahme());
    erwarte.gleich([r[0].vorher, r[0].nachher], [5, 4], "Kasten 5 → 4 (ein Schritt), nicht 5 → 1");
    erwarte.gleich(L.box("lab.link"), 4, "auch der Motor führt 4");
    erwarte.gleich(L.get("lab.link").due, heute(), "die Wiederholung bleibt heute fällig");
  }));

  pruefe("Ein Kasten unter 1 fällt nicht unter 0", () => kapsel(() => {
    setze("lab.link", 1);
    const inst = {iid: "i-l1c", hilfen: [], hilfeStufe: 0};
    const r = Spiel.lernenNachAbnahme(inst, def, abnahme());
    erwarte.gleich([r[0].vorher, r[0].nachher], [1, 1], "neu bleibt neu, kein negativer Kasten");
    erwarte.gleich(L.box("lab.link"), 1);
  }));

  pruefe("Der zweite Fehlversuch derselben Instanz straft nicht doppelt", () => kapsel(() => {
    setze("lab.link", 4);
    setze("lab.ip", 2);
    const inst = {iid: "i-l1d", hilfen: [], hilfeStufe: 0};
    Spiel.lernenNachAbnahme(inst, def, abnahme());
    const nachErstem = L.box("lab.link");
    const zweite = Spiel.lernenNachAbnahme(inst, def, abnahme());
    erwarte.gleich(nachErstem, 3, "erster Fehlversuch: 4 → 3");
    erwarte.gleich(L.box("lab.link"), 3, "zweiter Fehlversuch: unverändert");
    erwarte.gleich([zweite[0].vorher, zweite[0].nachher], [3, 3], "die Rückgabe sagt dasselbe");
    erwarte.gleich(L.box("lab.ip"), 2, "die unbeteiligte Fertigkeit bleibt auch hier stehen");
  }));
});
