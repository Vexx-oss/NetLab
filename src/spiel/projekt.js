"use strict";
/* ---------- Projektmappe 4.0: Ablauf und Rubrik ----------
   Acht Phasen (Lastenheft → … → Fachgespräch), zusammen 100 Punkte. Eigener Spielstandsteil:
   Spiel.st.projekt = {start, seite, notizen:{}, erreicht:{}, ende, ergebnis}

   Vor dem Abschluss liefert `phasenSicht()` nur Aufgabe, Punkte und Rubrik – keine Musterantwort.
   Erst `abschliessen()` gibt die Lösungen frei; danach werden die Kriterien einzeln
   eingeschätzt (`kriteriumSetzen`) und die Punkte mit derselben Funktion neu gerechnet.
   Deterministisch, nur jetzt(). */
(function(){
Spiel.projekt = {};

Spiel.projekt.NOTEN = {1: "sehr gut", 2: "gut", 3: "befriedigend", 4: "ausreichend", 5: "mangelhaft", 6: "ungenügend"};
Spiel.projekt.prozent = function(punkte, max){
  const p = typeof punkte === "number" && isFinite(punkte) ? punkte : 0;
  const m = typeof max === "number" && isFinite(max) && max > 0 ? max : 100;
  return Math.max(0, Math.min(100, 100 * p / m));
};
Spiel.projekt.note = function(punkte, max){
  const p = Spiel.projekt.prozent(punkte, max);
  return p >= 92 ? 1 : p >= 81 ? 2 : p >= 67 ? 3 : p >= 50 ? 4 : p >= 30 ? 5 : 6;
};
Spiel.projekt.noteText = note => Spiel.projekt.NOTEN[note] || "";
Spiel.projekt.bestanden = function(punkte, max){ return Spiel.projekt.prozent(punkte, max) >= 50; };

Spiel.projekt.daten = function(){ return DATEN.projekt || {phasen: [], rubrik: {gesamtPunkte: 0, zeilen: []}, vorlagen: []}; };
Spiel.projekt.phasen = function(){ return (Spiel.projekt.daten().phasen || []).slice(); };
Spiel.projekt.gesamtPunkte = function(){ return (Spiel.projekt.phasen() || []).reduce((n, p) => n + (Number(p.punkte) || 0), 0); };
Spiel.projekt.rubrik = function(){ return Spiel.projekt.daten().rubrik || {gesamtPunkte: 0, zeilen: []}; };
Spiel.projekt.vorlagen = function(){ return (Spiel.projekt.daten().vorlagen || []).slice(); };
Spiel.projekt.vorlage = function(id){
  const liste = Spiel.projekt.vorlagen();
  return (id ? liste.find(v => v.id === id) : liste[0]) || null;
};
Spiel.projekt.phase = function(id){ return Spiel.projekt.phasen().find(p => p.id === id) || null; };

/* ---------- Spielstand ---------- */
function box(){
  const st = Spiel.st;
  if (!st.projekt || typeof st.projekt !== "object") st.projekt = {aktiv: null};
  if (!st.projekt.aktiv || typeof st.projekt.aktiv !== "object") st.projekt.aktiv = null;
  return st.projekt;
}
Spiel.projekt.aktiv = function(){
  const b = box();
  return b.aktiv && !b.aktiv.ende ? b.aktiv : null;
};
Spiel.projekt.letzte = function(){
  const b = box();
  return b.aktiv && b.aktiv.ende ? b.aktiv : null;
};
Spiel.projekt.starten = function(){
  const b = box();
  if (b.aktiv && !b.aktiv.ende) return {ok: true, sitzung: b.aktiv};
  b.aktiv = {start: jetzt(), seite: 0, notizen: {}, erreicht: {}, ende: null, ergebnis: null};
  Spiel.speichern();
  Spiel.melden("projekt", {start: true});
  return {ok: true, sitzung: b.aktiv};
};
Spiel.projekt.schliessen = function(){
  const b = box();
  if (b.aktiv && b.aktiv.ende) { b.aktiv = null; Spiel.speichern(); return true; }
  return false;
};
Spiel.projekt.seiteSetzen = function(n){
  const s = Spiel.projekt.aktiv();
  if (!s) return 0;
  const max = Math.max(0, Spiel.projekt.phasen().length - 1);
  s.seite = Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));
  return s.seite;
};
Spiel.projekt.seite = function(){
  const s = Spiel.projekt.aktiv() || Spiel.projekt.letzte();
  return s ? s.seite : 0;
};
Spiel.projekt.notizSetzen = function(phaseId, text){
  const s = Spiel.projekt.aktiv();
  if (!s || !Spiel.projekt.phase(phaseId)) return false;
  s.notizen[phaseId] = String(text == null ? "" : text);
  Spiel.speichern();
  return true;
};
Spiel.projekt.notiz = function(phaseId){
  const s = Spiel.projekt.aktiv() || Spiel.projekt.letzte();
  return s && s.notizen ? (s.notizen[phaseId] || "") : "";
};

/* ---------- Sicht ohne Musterantwort ---------- */
Spiel.projekt.phasenSicht = function(){
  return Spiel.projekt.phasen().map(p => ({
    id: p.id, nr: p.nr, titel: p.titel, punkte: p.punkte, bereich: p.bereich, typ: p.typ,
    minuten: p.minuten, artefakt: p.artefakt, aufgabe: p.aufgabe,
    bewertung: (p.bewertung || []).map(b => ({kriterium: b.kriterium, punkte: b.punkte})),
  }));
};
Spiel.projekt.muster = function(phaseId){
  const s = Spiel.projekt.letzte();
  if (!s || !s.ende) return null;
  const p = Spiel.projekt.phase(phaseId);
  return p ? p.loesung : null;
};

/* ---------- Bewerten ---------- */
function bewerten(s){
  const phasen = Spiel.projekt.phasen();
  const itemListe = [];
  let summe = 0;
  for (const p of phasen){
    let punkte = 0;
    (p.bewertung || []).forEach((b, i) => {
      if (s.erreicht[p.id + ":" + i] === true) punkte += Number(b.punkte) || 0;
    });
    summe += punkte;
    itemListe.push({id: p.id, titel: p.titel, punkte, max: Number(p.punkte) || 0,
      anteil: p.punkte ? punkte / p.punkte : 0});
  }
  const max = Spiel.projekt.gesamtPunkte();
  const prozent = max > 0 ? 100 * summe / max : 0;
  const note = Spiel.projekt.note(prozent);
  return {punkte: summe, max, prozent, note, noteText: Spiel.projekt.noteText(note),
    bestanden: prozent >= 50, phasen: itemListe,
    schwach: itemListe.filter(i => i.anteil < 0.6)};
}

Spiel.projekt.abschliessen = function(){
  const b = box();
  const s = b.aktiv;
  if (!s) return null;
  if (!s.ende){
    s.ende = jetzt();
    s.ergebnis = bewerten(s);
    Spiel.speichern();
    Spiel.melden("projekt", {ende: true, ergebnis: s.ergebnis});
    return s.ergebnis;
  }
  return s.ergebnis;
};
Spiel.projekt.kriteriumSetzen = function(phaseId, index, erreicht){
  const s = Spiel.projekt.letzte() || Spiel.projekt.aktiv();
  if (!s || !s.ende) return null;
  const p = Spiel.projekt.phase(phaseId);
  if (!p || !(p.bewertung || [])[index]) return null;
  s.erreicht[phaseId + ":" + index] = !!erreicht;
  s.ergebnis = bewerten(s);
  Spiel.speichern();
  return s.ergebnis;
};
Spiel.projekt.kriteriumErreicht = function(phaseId, index){
  const s = Spiel.projekt.letzte() || Spiel.projekt.aktiv();
  return !!(s && s.erreicht && s.erreicht[phaseId + ":" + index] === true);
};
Spiel.projekt.auswertung = function(){
  const s = Spiel.projekt.letzte() || Spiel.projekt.aktiv();
  return s ? s.ergebnis : null;
};
Spiel.projekt.fortschritt = function(){
  const s = Spiel.projekt.aktiv() || Spiel.projekt.letzte();
  const phasen = Spiel.projekt.phasen();
  const kriterien = phasen.reduce((n, p) => n + (p.bewertung || []).length, 0);
  const erreicht = s ? Object.values(s.erreicht || {}).filter(v => v === true).length : 0;
  const notizen = s ? Object.values(s.notizen || {}).filter(t => String(t || "").trim().length > 0).length : 0;
  return {phasen: phasen.length, notizen, kriterien, erreicht};
};

/* Vollständige Vorlage – nur nach dem Abschluss, damit sie keine Lösung vorwegnimmt. */
Spiel.projekt.vorlageSicht = function(id){
  const s = Spiel.projekt.letzte();
  if (!s || !s.ende) return null;
  return Spiel.projekt.vorlage(id);
};
})();
