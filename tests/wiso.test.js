"use strict";
/* WiSo 4.0: drei Prüfungssätze à 20 Fragen, sechs Bereiche, 60 Minuten, 100 Punkte.
   Geprüft werden Datenform, Punkte, Bereiche, Antwortindizes, Bewertung und Lösungslecks –
   über die echte Spielschicht, nicht über eine Suche im Quelltext. */
gruppe("WiSo 4.0: drei Sätze und 60 Fragen", () => {
  const BEREICHE = [
    "Berufsbildung und Arbeitsrecht",
    "Betriebsorganisation",
    "Sicherheit und Gesundheitsschutz",
    "Umweltschutz",
    "Wirtschaft und Soziales",
    "Markt und Kunden",
  ];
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
  const S = () => Spiel.pruefung40;
  const summe = liste => (liste || []).reduce((n, x) => n + (Number(x.punkte) || 0), 0);

  pruefe("Drei Sätze, insgesamt mindestens 60 Fragen", () => {
    const wiso = DATEN.pruefung40.wiso;
    erwarte.gleich(wiso.length, 3, "drei Prüfungssätze");
    const fragen = wiso.reduce((n, p) => n + p.aufgaben.length, 0);
    erwarte.wahr(fragen >= 60, "mindestens 60 Fragen (ist " + fragen + ")");
    erwarte.gleich(fragen, 60, "in dieser Fassung genau 60 Fragen");
  });

  pruefe("Jeder Satz: 60 Minuten, 100 Punkte, 20 Fragen, alle sechs Bereiche", () => {
    for (const p of DATEN.pruefung40.wiso){
      erwarte.gleich(p.minuten, 60, p.id + ": 60 Minuten");
      erwarte.gleich(p.punkte, 100, p.id + ": 100 Punkte");
      erwarte.gleich(p.aufgaben.length, 20, p.id + ": 20 Fragen");
      erwarte.gleich(summe(p.aufgaben), 100, p.id + ": Aufgabensumme = 100");
      const bereiche = [...new Set(p.aufgaben.map(a => a.bereich))].sort();
      erwarte.gleich(bereiche, BEREICHE.slice().sort(), p.id + ": genau die sechs Bereiche");
      for (const b of BEREICHE)
        erwarte.wahr(p.aufgaben.some(a => a.bereich === b), p.id + ": Bereich fehlt: " + b);
    }
  });

  pruefe("Jede Frage: Pflichtfelder, vier Optionen, gültiger Antwortindex, Rubrik", () => {
    const ids = [];
    for (const p of DATEN.pruefung40.wiso) for (const a of p.aufgaben){
      ids.push(a.id);
      for (const feld of ["id", "titel", "punkte", "bereich", "typ", "aufgabe", "loesung", "bewertung"])
        erwarte.wahr(a[feld] != null && a[feld] !== "", a.id + ": Feld " + feld + " fehlt");
      erwarte.gleich(a.punkte, 5, a.id + ": 5 Punkte je Frage");
      erwarte.gleich(a.bewertung.length, a.teilaufgaben.length, a.id + ": ein Kriterium je Teilaufgabe");
      erwarte.gleich(summe(a.bewertung), a.punkte, a.id + ": Rubrik = Aufgabe");
      erwarte.gleich(a.teilaufgaben.length, 1, a.id + ": eine Teilaufgabe");
      const t = a.teilaufgaben[0];
      erwarte.gleich(t.art, "auswahl", a.id + ": gebundene Auswahl");
      erwarte.gleich(t.optionen.length, 4, a.id + ": vier Optionen");
      erwarte.wahr(Number.isInteger(t.richtig) && t.richtig >= 0 && t.richtig < t.optionen.length, a.id + ": Antwortindex im Bereich");
      erwarte.wahr(!!t.loesung, a.id + ": Lösung vorhanden");
      erwarte.wahr(!!t.kriterium, a.id + ": Kriterium vorhanden");
    }
    erwarte.gleich(ids.length, 60, "60 Fragen-IDs");
    erwarte.gleich(ids.filter((id, i) => ids.indexOf(id) !== i), [], "Fragen-IDs sind eindeutig");
  });

  pruefe("Keine Lösungslecks vor der Abgabe", () => {
    const verboten = ["loesung", "richtig", "soll", "toleranz", "kriterium", "bewertung", "selbst"];
    const suche = (x, pfad) => {
      if (!x || typeof x !== "object") return;
      for (const [k, v] of Object.entries(x)){
        erwarte.falsch(verboten.includes(k), "Lösungsfeld " + k + " in " + pfad);
        suche(v, pfad + "." + k);
      }
    };
    for (const p of DATEN.pruefung40.wiso){
      const sicht = S().pruefungSicht(p.id);
      erwarte.wahr(!!sicht, p.id + ": Sicht vorhanden");
      suche(sicht, p.id);
      erwarte.gleich(sicht.aufgaben.length, 20, p.id + ": 20 Aufgaben sichtbar");
    }
  });

  pruefe("Bewertung: alle richtig = 100/Note 1, alle falsch = 0/Note 6", kapsel(() => {
    const p = DATEN.pruefung40.wiso[0];
    erwarte.wahr(S().starten(p.id).ok, "WiSo startet");
    erwarte.gleich(S().restMs(), 60 * 60000, "Timer 60 Minuten");
    for (const a of p.aufgaben) S().antwortSetzen(a.id, 1, a.teilaufgaben[0].richtig);
    const r = S().abgeben();
    erwarte.gleich([r.punkte, r.max, r.note, r.bestanden], [100, 100, 1, true], "alles richtig");
    erwarte.gleich(r.items.length, 20, "Punkte je Frage");

    S().starten(p.id);
    for (const a of p.aufgaben){
      const t = a.teilaufgaben[0];
      S().antwortSetzen(a.id, 1, (t.richtig + 1) % t.optionen.length);
    }
    const falsch = S().abgeben();
    erwarte.gleich([falsch.punkte, falsch.note, falsch.bestanden], [0, 6, false], "alles falsch");
    erwarte.gleich(falsch.schwach.length, BEREICHE.length, "alle sechs Bereiche sind Schwachstellen");
  }));
});
