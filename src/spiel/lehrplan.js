"use strict";
/* ---------- Spiel: Lehrplan-Auswertung (Fassung 4.0, Architektur § 32) ----------
   Reine Auswertung der Kompetenzkarte gegen DATEN.lehrplan. Kein DOM, keine Uhr, kein Zufall.
   Die Lernfelder sind didaktisch zugeordnet; LF1/2/5/7/10/12 haben in 4.0 noch keine
   Laborfertigkeit und werden ehrlich als Lücke gezeigt. */
Spiel.lehrplan = (() => {
  const felder = () => (DATEN.lehrplan && Array.isArray(DATEN.lehrplan.lernfelder)) ? DATEN.lehrplan.lernfelder : [];
  const skill = id => (DATEN.skills || []).find(s => s.id === id) || {id, name: id, ap: "AP1"};

  function lfVon(skillId){
    return felder().find(f => (f.skills || []).includes(skillId)) || null;
  }
  function lfFuerTicket(t){
    for (const s of (t && t.skills) || []) { const f = lfVon(s); if (f) return f; }
    return null;
  }
  function alleSkills(){
    const r = [];
    for (const f of felder()) for (const id of f.skills || []) r.push({lf: f, skill: skill(id)});
    return r;
  }
  /* karte = Spiel.kompetenz.karte(); liefert je Lernfeld den echten Stand. */
  function stand(karte){
    const feld = {};
    for (const reg of (karte && karte.regionen) || []) for (const x of reg.felder || []) feld[x.id] = x;
    const zeilen = felder().map(f => {
      const skills = (f.skills || []).map(id => Object.assign({skill: skill(id)}, feld[id] || {id, zustand: "nebel", box: 0}));
      const sichtbar = skills.filter(x => x.zustand !== "nebel").length;
      const geuebt = skills.filter(x => x.zustand !== "nebel" && x.zustand !== "offen").length;
      const sicher = skills.filter(x => (x.box || 0) >= 3).length;
      const gemeistert = skills.filter(x => (x.box || 0) >= 4).length;
      const anteil = skills.length ? geuebt / skills.length : 0;
      return {id: f.id, titel: f.titel, jahr: f.jahr, skills, gesamt: skills.length,
              sichtbar, geuebt, sicher, gemeistert, anteil, leer: skills.length === 0};
    });
    const mit = zeilen.filter(z => !z.leer);
    const summe = mit.reduce((n, z) => n + z.gesamt, 0);
    const geuebt = mit.reduce((n, z) => n + z.geuebt, 0);
    return {lernfelder: zeilen, summe, geuebt, anteil: summe ? geuebt / summe : 0,
            leer: zeilen.filter(z => z.leer).map(z => z.id)};
  }
  /* Nächster sinnvoller Lernfeld-Schwerpunkt: sichtbar, nicht fertig, niedrigster Anteil. */
  function empfehlung(karte){
    const s = stand(karte);
    const offen = s.lernfelder.filter(z => !z.leer && z.sichtbar > 0 && z.anteil < 1);
    offen.sort((a, b) => a.anteil - b.anteil || a.jahr - b.jahr || a.id.localeCompare(b.id));
    return offen[0] || null;
  }
  function apStand(karte){
    const feld = {};
    for (const reg of (karte && karte.regionen) || []) for (const x of reg.felder || []) feld[x.id] = x;
    const r = {AP1: {gesamt: 0, geuebt: 0}, AP2: {gesamt: 0, geuebt: 0}};
    for (const s of DATEN.skills || []) {
      const ap = s.ap === "AP2" ? "AP2" : "AP1";
      r[ap].gesamt++;
      const x = feld[s.id];
      if (x && x.zustand !== "nebel" && x.zustand !== "offen") r[ap].geuebt++;
    }
    return r;
  }
  return {felder, lfVon, lfFuerTicket, alleSkills, stand, empfehlung, apStand};
})();
