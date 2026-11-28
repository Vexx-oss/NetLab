"use strict";
/* Projektmappe 4.0: acht Phasen, Rubrik mit 100 Punkten, vollständige Vorlage,
   Musterantworten erst nach dem Abschluss. Geprüft über Spiel.projekt (echte Logik). */
gruppe("Projektmappe 4.0: Phasen, Rubrik und Bewertung", () => {
  const kapsel = fn => () => {
    const alt = {st: Spiel._st, einst: Spiel._einst, lz: Spiel._lz, trocken: Spiel._trocken, uhr: jetzt()};
    try {
      Spiel._trocken = true; Spiel._lz = {};
      Spiel._st = Spiel.leererStand();
      Spiel._einst = Object.assign({}, Spiel.EINST_STANDARD);
      jetzt.setzen(Date.UTC(2026, 10, 28, 8, 0, 0));
      fn();
    } finally {
      Spiel._st = alt.st; Spiel._einst = alt.einst; Spiel._lz = alt.lz; Spiel._trocken = alt.trocken;
      jetzt.setzen(alt.uhr); jetzt.frei();
    }
  };
  const P = () => Spiel.projekt;
  const summe = liste => (liste || []).reduce((n, x) => n + (Number(x.punkte) || 0), 0);

  pruefe("Acht Phasen in der verbindlichen Reihenfolge, zusammen 100 Punkte", () => {
    const titel = P().phasen().map(p => p.titel);
    erwarte.gleich(titel, ["Lastenheft", "Pflichtenheft", "Nutzwertanalyse", "Kalkulation und Angebot",
      "Umsetzung", "Dokumentation", "Präsentation (15 Minuten)", "Fachgespräch (20 Minuten)"], "Reihenfolge und Titel");
    erwarte.gleich(P().phasen().length, 8, "acht Phasen");
    erwarte.gleich(P().gesamtPunkte(), 100, "100 Punkte gesamt");
    erwarte.gleich(summe(P().phasen()), 100, "Summe der Phasenpunkte");
    for (const p of P().phasen()){
      for (const feld of ["id", "nr", "titel", "punkte", "bereich", "typ", "aufgabe", "artefakt", "loesung", "bewertung"])
        erwarte.wahr(p[feld] != null && p[feld] !== "", p.id + ": Feld " + feld + " fehlt");
      erwarte.gleich(summe(p.bewertung), p.punkte, p.id + ": Rubrik = Phase");
      erwarte.wahr(p.bewertung.every(b => b.kriterium && b.punkte > 0), p.id + ": jedes Kriterium ist prüfbar");
    }
  });

  pruefe("Präsentation 15 Minuten, Fachgespräch 20 Minuten", () => {
    const v = P().vorlage();
    erwarte.gleich(v.phasen.praesentation.minuten, 15, "Präsentation 15 min");
    erwarte.gleich(v.phasen.fachgespraech.minuten, 20, "Fachgespräch 20 min");
    erwarte.gleich(v.phasen.praesentation.agenda.reduce((n, a) => n + (a.bis - a.von), 0), 15, "Agenda deckt 15 Minuten");
    erwarte.gleich(v.phasen.fachgespraech.fragen.length, 4, "vier vorbereitete Fragen");
  });

  pruefe("Rubrik: 100 Punkte, jede Zeile gehört zu einer Phase", () => {
    const r = P().rubrik();
    erwarte.gleich(r.gesamtPunkte, 100, "Rubrik gesamt 100");
    erwarte.gleich(summe(r.zeilen), 100, "Rubrikzeilen summieren 100");
    erwarte.gleich(r.zeilen.length, P().phasen().length, "eine Zeile je Phase");
    for (const z of r.zeilen){
      const p = P().phase(z.phaseId);
      erwarte.wahr(!!p, "Phase existiert: " + z.phaseId);
      erwarte.gleich(z.punkte, p.punkte, z.phaseId + ": Punkte stimmen");
      erwarte.gleich(summe(z.kriterien), z.punkte, z.phaseId + ": Kriterien = Zeile");
    }
  });

  pruefe("Mindestens eine vollständige Projektvorlage mit allen acht Artefakten", () => {
    const vorlagen = P().vorlagen();
    erwarte.wahr(vorlagen.length >= 1, "mindestens eine Vorlage");
    const v = vorlagen[0];
    for (const feld of ["id", "titel", "kontext", "phasen"]) erwarte.wahr(v[feld], "Vorlage: " + feld);
    for (const key of ["lastenheft", "pflichtenheft", "nutzwertanalyse", "kalkulation", "umsetzung", "doku", "praesentation", "fachgespraech"]){
      const wert = v.phasen[key];
      if (typeof wert === "string") erwarte.wahr(wert.length > 20, "Vorlage enthält " + key + " als Text");
      else erwarte.wahr(!!wert && typeof wert === "object", "Vorlage enthält " + key + " als Struktur");
    }
    const nwa = v.phasen.nutzwertanalyse;
    erwarte.gleich(summe(nwa.kriterien.map(k => ({punkte: k.gewicht}))), 100, "Gewichte summieren 100");
    erwarte.gleich(nwa.varianten.length, 3, "drei Varianten");
    for (const vari of nwa.varianten){
      const berechnet = vari.werte.reduce((n, w, i) => n + w * nwa.kriterien[i].gewicht / 100, 0);
      erwarte.wahr(Math.abs(berechnet - vari.nutzwert) < 1e-9, vari.name + ": Nutzwert stimmt");
    }
    const k = v.phasen.kalkulation;
    erwarte.gleich(k.positionen.reduce((n, x) => n + (Number(x.summe) || 0), 0), k.zwischensumme, "Positionen = Zwischensumme");
    erwarte.wahr(Math.abs((k.zwischensumme - k.rabatt) - k.netto) < 0.01, "netto = Zwischensumme − Rabatt");
    erwarte.wahr(Math.abs(k.netto * 0.19 - k.umsatzsteuer) < 0.01, "Umsatzsteuer 19 %");
    erwarte.wahr(Math.abs(k.netto + k.umsatzsteuer - k.brutto) < 0.01, "brutto = netto + USt.");
  });

  pruefe("Keine Musterantwort und keine Vorlage vor dem Abschluss", kapsel(() => {
    const verboten = ["loesung", "muster"];
    const suche = (x, pfad) => {
      if (!x || typeof x !== "object") return;
      for (const [key, wert] of Object.entries(x)){
        erwarte.falsch(verboten.includes(key), "Lösungsfeld " + key + " in " + pfad);
        suche(wert, pfad + "." + key);
      }
    };
    P().starten();
    const sicht = P().phasenSicht();
    erwarte.gleich(sicht.length, 8, "alle Phasen sichtbar");
    suche(sicht, "phasenSicht");
    erwarte.gleich(P().muster("lastenheft"), null, "Musterantwort ist gesperrt");
    erwarte.gleich(P().vorlageSicht(), null, "Vorlage ist gesperrt");
  }));

  pruefe("Abschluss und Selbsteinschätzung: Punkte exakt, Note exakt", kapsel(() => {
    const start = P().starten();
    erwarte.wahr(start.ok, "Projektmappe startet");
    P().notizSetzen("lastenheft", "Muss-Kriterien und Abnahmekriterien notiert.");
    erwarte.enthaelt(P().notiz("lastenheft"), "Muss-Kriterien", "Notiz wird gespeichert");
    erwarte.gleich(P().kriteriumSetzen("lastenheft", 0, true), null, "vor dem Abschluss keine Bewertung");
    const r0 = P().abschliessen();
    erwarte.gleich([r0.punkte, r0.note, r0.bestanden], [0, 6, false], "ohne Kriterien 0 Punkte");
    const phasen = P().phasen();
    for (const p of phasen) p.bewertung.forEach((_, i) => P().kriteriumSetzen(p.id, i, true));
    const r = P().auswertung();
    erwarte.gleich([r.punkte, r.max, r.prozent, r.note, r.bestanden], [100, 100, 100, 1, true], "alle Kriterien = 100/Note 1");
    erwarte.gleich(r.phasen.length, 8, "Punkte je Phase");

    /* Teilpunkte: eine neue Projektmappe, nur die erste Phase (10 Punkte). */
    P().starten();
    P().abschliessen();
    const erste = P().phasen()[0];
    erste.bewertung.forEach((_, i) => P().kriteriumSetzen(erste.id, i, true));
    const teil = P().auswertung();
    erwarte.gleich([teil.punkte, teil.note], [10, 6], "10 von 100 Punkten ist Note 6");
    erwarte.gleich(teil.phasen[0].punkte, 10, "erste Phase voll");
    erwarte.wahr(teil.schwach.length === 7, "sieben Phasen unter 60 %");
    erwarte.gleich(P().noteText(1), "sehr gut", "Notentext");
  }));

  pruefe("Fortschritt und Musterantwort nach dem Abschluss", kapsel(() => {
    P().starten();
    P().notizSetzen("lastenheft", "Entwurf");
    P().notizSetzen("pflichtenheft", "Entwurf");
    const f = P().fortschritt();
    erwarte.gleich([f.phasen, f.notizen], [8, 2], "acht Phasen, zwei Notizen");
    P().abschliessen();
    erwarte.wahr(typeof P().muster("lastenheft") === "string" && P().muster("lastenheft").length > 50, "Musterantwort freigegeben");
    erwarte.wahr(!!P().vorlageSicht(), "Vorlage freigegeben");
  }));
});
