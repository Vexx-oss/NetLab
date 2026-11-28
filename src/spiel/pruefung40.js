"use strict";
/* ---------- Prüfungsmodus 4.0: Ablauf, Bewertung, Timer ----------
   Ergänzt den bestehenden Prüfungstag (src/spiel/pruefung.js) und ändert ihn nicht.
   Eigener Spielstandsteil: Spiel.st.pruefung40 = {aktiv: Sitzung|null, verlauf:[]}

   Sitzung = {id, start, ende, seite, markiert:[], antworten:{}, selbst:{}, ergebnis, auto}
   Antwortschlüssel: "<aufgabeId>:<nr>". `selbst` trägt die Selbsteinschätzung für Textaufgaben
   (true/false) und wird erst NACH der Abgabe gesetzt – vorher gibt es keine Lösung.

   Bewertung: `zahl` und `auswahl` werden automatisch geprüft; `text` wird nach der Abgabe
   anhand der Musterantwort und der Kriterien selbst eingeschätzt. Die IHK-Note wird exakt
   aus dem Prozentwert berechnet (keine Rundung vor dem Vergleich), die Anzeige darf runden.
   Determinismus: nur jetzt(), kein Math.random. */
(function(){
Spiel.pruefung40 = {};

Spiel.pruefung40.NOTEN = {1: "sehr gut", 2: "gut", 3: "befriedigend", 4: "ausreichend", 5: "mangelhaft", 6: "ungenügend"};
Spiel.pruefung40.GRENZEN = [
  {note: 1, ab: 92, bis: 100},
  {note: 2, ab: 81, bis: 91},
  {note: 3, ab: 67, bis: 80},
  {note: 4, ab: 50, bis: 66},
  {note: 5, ab: 30, bis: 49},
  {note: 6, ab: 0, bis: 29},
];
Spiel.pruefung40.TYPEN = {
  ungebunden: "Ungebundene Aufgabe",
  gebunden: "Gebundene Aufgabe",
  handlungsschritte: "Handlungsschritte",
  kalkulation: "Kalkulation",
  begruendung: "Begründung",
};

/* Punkte → Prozent; max darf fehlen, dann gilt `punkte` bereits als Prozentwert. */
Spiel.pruefung40.prozent = function(punkte, max){
  const p = typeof punkte === "number" && isFinite(punkte) ? punkte : 0;
  const m = typeof max === "number" && isFinite(max) && max > 0 ? max : 100;
  return Math.max(0, Math.min(100, 100 * p / m));
};
/* IHK-Notenschlüssel, EXAKT: 100–92 = 1, 91–81 = 2, 80–67 = 3, 66–50 = 4, 49–30 = 5, 29–0 = 6.
   `note(91.99)` ist 2, `note(92)` ist 1. Gerundet wird nur für die Anzeige. */
Spiel.pruefung40.note = function(punkte, max){
  const p = Spiel.pruefung40.prozent(punkte, max);
  return p >= 92 ? 1 : p >= 81 ? 2 : p >= 67 ? 3 : p >= 50 ? 4 : p >= 30 ? 5 : 6;
};
Spiel.pruefung40.noteText = note => Spiel.pruefung40.NOTEN[note] || "";
Spiel.pruefung40.bestanden = function(punkte, max){
  return Spiel.pruefung40.prozent(punkte, max) >= 50;
};

/* ---------- Lesen ---------- */
Spiel.pruefung40.liste = function(art){
  const d = DATEN.pruefung40 || {};
  return Array.isArray(d[art]) ? d[art] : [];
};
Spiel.pruefung40.alle = function(){
  return [...Spiel.pruefung40.liste("ap1"), ...Spiel.pruefung40.liste("ap2"), ...Spiel.pruefung40.liste("wiso")];
};
Spiel.pruefung40.finde = function(id){
  return Spiel.pruefung40.alle().find(p => p && p.id === id) || null;
};
Spiel.pruefung40.punkte = function(pruefung){
  if (!pruefung) return 0;
  if (typeof pruefung.punkte === "number") return pruefung.punkte;
  return (pruefung.aufgaben || []).reduce((n, a) => n + (Number(a.punkte) || 0), 0);
};
Spiel.pruefung40.bereiche = function(){
  return [...new Set(Spiel.pruefung40.alle().flatMap(p => (p.aufgaben || []).map(a => a.bereich)).filter(Boolean))];
};
/* Sicht OHNE Lösung: genau die Felder, die vor der Abgabe gezeigt werden dürfen.
   `soll`, `toleranz`, `richtig`, `loesung`, `kriterium` und `bewertung` bleiben draußen. */
Spiel.pruefung40.aufgabeSicht = function(a){
  if (!a) return null;
  return {
    id: a.id, titel: a.titel, punkte: a.punkte, bereich: a.bereich, typ: a.typ, aufgabe: a.aufgabe,
    teilaufgaben: (a.teilaufgaben || []).map(t => ({
      nr: t.nr, punkte: t.punkte, art: t.art, aufgabe: t.aufgabe, einheit: t.einheit || "",
      optionen: Array.isArray(t.optionen) ? t.optionen.slice() : null,
    })),
  };
};
Spiel.pruefung40.pruefungSicht = function(id){
  const p = Spiel.pruefung40.finde(id);
  if (!p) return null;
  return {id: p.id, titel: p.titel, art: p.art, teil: p.teil || null, minuten: p.minuten,
    punkte: Spiel.pruefung40.punkte(p), quellen: (p.quellen || []).slice(),
    aufgaben: (p.aufgaben || []).map(Spiel.pruefung40.aufgabeSicht)};
};

/* ---------- Zahl lesen: „2.269,15 €“ → 2269.15 ---------- */
Spiel.pruefung40.zahl = function(wert){
  if (typeof wert === "number") return isFinite(wert) ? wert : null;
  if (wert == null) return null;
  let s = String(wert).trim().replace(/[€\s]/g, "");
  if (!s) return null;
  const komma = s.includes(",");
  if (komma) s = s.replace(/\./g, "").replace(",", ".");
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, "");
  const n = Number(s);
  return isFinite(n) ? n : null;
};

/* ---------- Spielstand ---------- */
function box(){
  const st = Spiel.st;
  if (!st.pruefung40 || typeof st.pruefung40 !== "object") st.pruefung40 = {aktiv: null, verlauf: []};
  if (!Array.isArray(st.pruefung40.verlauf)) st.pruefung40.verlauf = [];
  return st.pruefung40;
}
Spiel.pruefung40.aktiv = function(){
  const b = box();
  return b.aktiv && !b.aktiv.ende ? b.aktiv : null;
};
Spiel.pruefung40.letzte = function(){
  const b = box();
  return b.aktiv && b.aktiv.ende ? b.aktiv : null;
};
Spiel.pruefung40.verlauf = function(){ return box().verlauf.slice(); };
Spiel.pruefung40.schliessen = function(){
  const b = box();
  if (b.aktiv && b.aktiv.ende) { b.aktiv = null; Spiel.speichern(); return true; }
  return false;
};

/* ---------- Start, Timer, Navigation ---------- */
Spiel.pruefung40.starten = function(id){
  const p = Spiel.pruefung40.finde(id);
  if (!p) return {ok: false, grund: "Diese Prüfung gibt es nicht."};
  const b = box();
  if (b.aktiv && !b.aktiv.ende) return {ok: false, grund: "Es läuft bereits eine Prüfung.", sitzung: b.aktiv};
  b.aktiv = {id: p.id, start: jetzt(), ende: null, seite: 0, markiert: [], antworten: {}, selbst: {}, ergebnis: null, auto: false};
  Spiel.speichern();
  Spiel.melden("pruefung40", {start: true, id: p.id});
  return {ok: true, sitzung: b.aktiv, pruefung: p};
};
Spiel.pruefung40.restMs = function(sitzung){
  const s = sitzung || Spiel.pruefung40.aktiv();
  if (!s) return 0;
  const p = Spiel.pruefung40.finde(s.id);
  const minuten = p && p.minuten ? p.minuten : 0;
  return Math.max(0, s.start + minuten * 60000 - jetzt());
};
Spiel.pruefung40.abgelaufen = function(sitzung){ return Spiel.pruefung40.restMs(sitzung) <= 0; };
Spiel.pruefung40.zeitPruefen = function(){
  const s = Spiel.pruefung40.aktiv();
  if (!s) return false;
  if (Spiel.pruefung40.restMs(s) > 0) return false;
  Spiel.pruefung40.abgeben({auto: true});
  return true;
};
Spiel.pruefung40.seiteSetzen = function(n){
  const s = Spiel.pruefung40.aktiv();
  if (!s) return 0;
  const p = Spiel.pruefung40.finde(s.id);
  const max = Math.max(0, (p.aufgaben || []).length - 1);
  s.seite = Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));
  return s.seite;
};
Spiel.pruefung40.markieren = function(aufgabeId){
  const s = Spiel.pruefung40.aktiv();
  if (!s) return false;
  const i = s.markiert.indexOf(aufgabeId);
  if (i >= 0) s.markiert.splice(i, 1); else s.markiert.push(aufgabeId);
  Spiel.speichern();
  return i < 0;
};
Spiel.pruefung40.istMarkiert = function(aufgabeId){
  const s = Spiel.pruefung40.aktiv() || Spiel.pruefung40.letzte();
  return !!(s && s.markiert.includes(aufgabeId));
};
Spiel.pruefung40.antwortSetzen = function(aufgabeId, nr, wert){
  const s = Spiel.pruefung40.aktiv();
  if (!s) return false;
  s.antworten[aufgabeId + ":" + nr] = wert;
  Spiel.speichern();
  return true;
};
Spiel.pruefung40.antwort = function(aufgabeId, nr){
  const s = Spiel.pruefung40.aktiv() || Spiel.pruefung40.letzte();
  return s ? s.antworten[aufgabeId + ":" + nr] : undefined;
};
Spiel.pruefung40.beantwortet = function(a){
  const s = Spiel.pruefung40.aktiv() || Spiel.pruefung40.letzte();
  if (!s || !a) return false;
  return (a.teilaufgaben || []).every(t => {
    const w = s.antworten[a.id + ":" + t.nr];
    return w != null && String(w).trim() !== "";
  });
};
Spiel.pruefung40.fortschritt = function(sitzung){
  const s = sitzung || Spiel.pruefung40.aktiv();
  const p = s && Spiel.pruefung40.finde(s.id);
  if (!p) return {beantwortet: 0, gesamt: 0, markiert: 0};
  return {
    beantwortet: (p.aufgaben || []).filter(a => Spiel.pruefung40.beantwortet(a)).length,
    gesamt: (p.aufgaben || []).length,
    markiert: (s.markiert || []).length,
  };
};

/* ---------- Bewerten ---------- */
function bewerten(p, s){
  const items = [];
  let summe = 0, offen = 0;
  for (const a of p.aufgaben || []){
    let punkte = 0, offenAufgabe = 0;
    for (const t of a.teilaufgaben || []){
      const key = a.id + ":" + t.nr;
      const wert = s.antworten[key];
      let ok = false;
      if (t.art === "zahl"){
        const n = Spiel.pruefung40.zahl(wert);
        const toleranz = typeof t.toleranz === "number" ? t.toleranz : 0;
        ok = n != null && typeof t.soll === "number" && Math.abs(n - t.soll) <= toleranz + 1e-9;
      } else if (t.art === "auswahl"){
        ok = wert != null && String(wert) === String(t.richtig);
      } else {
        const e = s.selbst[key];
        ok = e === true;
        if (e == null) offenAufgabe++;
      }
      if (ok) punkte += Number(t.punkte) || 0;
    }
    summe += punkte;
    offen += offenAufgabe;
    items.push({id: a.id, titel: a.titel, bereich: a.bereich, typ: a.typ,
      punkte, max: Number(a.punkte) || 0, anteil: a.punkte ? punkte / a.punkte : 0, offen: offenAufgabe});
  }
  const max = Spiel.pruefung40.punkte(p);
  const prozent = max > 0 ? 100 * summe / max : 0;
  const note = Spiel.pruefung40.note(prozent);
  const schwach = [];
  for (const i of items) if (i.anteil < 0.999 && !schwach.some(x => x.bereich === i.bereich))
    schwach.push({bereich: i.bereich, titel: i.titel, punkte: i.punkte, max: i.max});
  return {id: p.id, titel: p.titel, art: p.art, punkte: summe, max, prozent, note,
    noteText: Spiel.pruefung40.noteText(note), bestanden: prozent >= 50,
    items, schwach, offen};
}

Spiel.pruefung40.abgeben = function(optionen){
  const s = Spiel.pruefung40.aktiv();
  if (!s) return null;
  const p = Spiel.pruefung40.finde(s.id);
  if (!p) return null;
  const r = bewerten(p, s);
  s.ende = jetzt();
  s.auto = !!(optionen && optionen.auto);
  s.ergebnis = r;
  const b = box();
  s.verlaufIndex = b.verlauf.length;
  b.verlauf.push({id: p.id, titel: p.titel, art: p.art, punkte: r.punkte, max: r.max,
    prozent: r.prozent, note: r.note, bestanden: r.bestanden, tag: heute(), auto: s.auto});
  Spiel.speichern();
  Spiel.melden("pruefung40", {ende: true, id: p.id, ergebnis: r});
  return r;
};

/* Selbsteinschätzung einer Textaufgabe – nur nach der Abgabe möglich. Neu gerechnet wird
   mit der echten Bewertungsfunktion; der Verlaufseintrag wird mitgezogen. */
Spiel.pruefung40.selbstSetzen = function(aufgabeId, nr, erreicht){
  const s = Spiel.pruefung40.letzte() || Spiel.pruefung40.aktiv();
  if (!s || !s.ende) return null;
  const p = Spiel.pruefung40.finde(s.id);
  if (!p) return null;
  const a = (p.aufgaben || []).find(x => x.id === aufgabeId);
  if (!a) return null;
  const t = (a.teilaufgaben || []).find(x => x.nr === nr);
  if (!t || t.art !== "text") return null;
  s.selbst[aufgabeId + ":" + nr] = !!erreicht;
  const r = bewerten(p, s);
  s.ergebnis = r;
  const b = box();
  const eintrag = b.verlauf[s.verlaufIndex];
  if (eintrag){ eintrag.punkte = r.punkte; eintrag.prozent = r.prozent; eintrag.note = r.note; eintrag.bestanden = r.bestanden; }
  Spiel.speichern();
  return r;
};

Spiel.pruefung40.ergebnis = function(){
  const s = Spiel.pruefung40.letzte() || Spiel.pruefung40.aktiv();
  return s ? s.ergebnis : null;
};
Spiel.pruefung40.selbstErreicht = function(aufgabeId, nr){
  const s = Spiel.pruefung40.letzte() || Spiel.pruefung40.aktiv();
  return !!(s && s.selbst && s.selbst[aufgabeId + ":" + nr] === true);
};

/* Schwachstelle üben: alle Aufgaben desselben Bereichs aus allen Bögen, MIT Lösung.
   Das ist bewusst ein Übungsblatt – es wird nicht als Prüfung gewertet. */
Spiel.pruefung40.ueben = function(bereich){
  if (!bereich) return [];
  return Spiel.pruefung40.alle().flatMap(p =>
    (p.aufgaben || []).filter(a => a.bereich === bereich).map(a =>
      ({pruefungId: p.id, pruefungTitel: p.titel, aufgabe: tief(a)}))
  ).slice(0, 4);
};
})();
