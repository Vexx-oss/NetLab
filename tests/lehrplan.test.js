"use strict";
/* Lehrplan-Mapping (Fassung 4.0, Architektur § 32): 30 Fertigkeiten in LF1–12, AP1/AP2.
   Prüft die Daten und die Auswertung – keine DOM-Abhängigkeit. */
gruppe("Lehrplan: LF1–12", () => {
  const alle = () => {
    const r = [];
    for (const f of DATEN.lehrplan.lernfelder) for (const id of f.skills || []) r.push({lf: f.id, id});
    return r;
  };

  pruefe("12 Lernfelder, aufsteigend, Jahre 1–3", () => {
    const lf = DATEN.lehrplan.lernfelder;
    erwarte.gleich(lf.length, 12);
    erwarte.gleich(lf.map(f => f.id), ["LF1", "LF2", "LF3", "LF4", "LF5", "LF6", "LF7", "LF8", "LF9", "LF10", "LF11", "LF12"]);
    for (const f of lf) erwarte.wahr([1, 2, 3].includes(f.jahr), f.id + ": Jahr " + f.jahr);
    for (const f of lf) erwarte.wahr(typeof f.titel === "string" && f.titel.length > 10, f.id + ": Titel");
  });

  pruefe("jede der 30 Fertigkeiten genau einmal zugeordnet, keine unbekannte", () => {
    const skills = DATEN.skills.map(s => s.id).sort();
    const zu = alle().map(x => x.id).sort();
    erwarte.gleich(zu, skills, "Zuordnung deckt DATEN.skills genau ab");
    erwarte.gleich(new Set(zu).size, zu.length, "keine Fertigkeit doppelt");
    const bekannt = new Set(skills);
    erwarte.gleich(alle().filter(x => !bekannt.has(x.id)), [], "keine unbekannte Fertigkeit");
  });

  pruefe("AP1/AP2-Verteilung passt zu DATEN.skills", () => {
    const ap1 = DATEN.skills.filter(s => s.ap === "AP1").length;
    const ap2 = DATEN.skills.filter(s => s.ap === "AP2").length;
    const karte = {regionen: [{felder: DATEN.skills.map(s => ({id: s.id, zustand: "nebel", box: 0}))}]};
    const a = Spiel.lehrplan.apStand(karte);
    erwarte.gleich([a.AP1.gesamt, a.AP2.gesamt], [ap1, ap2]);
    erwarte.gleich([a.AP1.geuebt, a.AP2.geuebt], [0, 0]);
  });

  pruefe("Stand: neblig = 0, sicher zählt, leere Lernfelder bleiben sichtbar", () => {
    const nebel = {regionen: [{felder: DATEN.skills.map(s => ({id: s.id, zustand: "nebel", box: 0}))}]};
    const s0 = Spiel.lehrplan.stand(nebel);
    erwarte.gleich(s0.geuebt, 0);
    erwarte.gleich(s0.summe, 30);
    erwarte.gleich(s0.lernfelder.filter(f => f.leer).map(f => f.id), ["LF1", "LF2", "LF5", "LF7", "LF10", "LF12"]);
    const sicher = {regionen: [{felder: DATEN.skills.map(s => ({id: s.id, zustand: "sicher", box: 3}))}]};
    const s1 = Spiel.lehrplan.stand(sicher);
    erwarte.gleich([s1.geuebt, s1.anteil], [30, 1]);
    erwarte.gleich(s1.lernfelder.filter(f => !f.leer).every(f => f.gemeistert === 0), true, "Box 3 ist sicher, nicht gemeistert");
  });

  pruefe("Empfehlung ist ein sichtbares, nicht fertiges Lernfeld; deterministisch", () => {
    const alle = DATEN.skills.map((s, i) => ({id: s.id, zustand: i % 3 === 0 ? "sicher" : "nebel", box: i % 3 === 0 ? 3 : 0}));
    const karte = {regionen: [{felder: alle}]};
    const a = Spiel.lehrplan.empfehlung(karte), b = Spiel.lehrplan.empfehlung(karte);
    erwarte.gleich(a && a.id, b && b.id);
    erwarte.wahr(a && !a.leer && a.anteil < 1, "Empfehlung ist offen");
    const fertig = {regionen: [{felder: DATEN.skills.map(s => ({id: s.id, zustand: "sicher", box: 3}))}]};
    erwarte.gleich(Spiel.lehrplan.empfehlung(fertig), null, "alles sicher: keine Empfehlung");
  });

  pruefe("Ticket → Lernfeld über die erste gemappte Fertigkeit", () => {
    const t = DATEN.tickets.find(x => (x.skills || []).length);
    const f = Spiel.lehrplan.lfFuerTicket(t);
    erwarte.wahr(f && /^LF\d+$/.test(f.id), "Ticket " + t.id + " hat ein Lernfeld");
    erwarte.wahr(Spiel.lehrplan.lfVon(t.skills[0]) === f, "erste Fertigkeit entscheidet");
    erwarte.gleich(Spiel.lehrplan.lfFuerTicket({skills: []}), null);
  });
});
