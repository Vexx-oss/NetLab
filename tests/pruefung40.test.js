"use strict";
/* Prüfungsmodus 4.0 (AP1/AP2): Daten, Punkte, IHK-Note, Timer, Navigation und Lösungslecks.
   Geprüft wird echte Logik über Spiel.pruefung40 – keine Suche im Quelltext.
   Die Inhalte sind eigenständig formuliert; Quellen stehen in den Daten (IHK-Rahmenplan, RFC, BSI). */
gruppe("Prüfung 4.0: AP1 und AP2", () => {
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
  const alle = () => [...DATEN.pruefung40.ap1, ...DATEN.pruefung40.ap2];

  pruefe("AP1: mindestens zwei vollständige Bögen à 90 Minuten und 100 Punkten", () => {
    const ap1 = DATEN.pruefung40.ap1;
    erwarte.wahr(ap1.length >= 2, "mindestens zwei AP1-Mock-Prüfungen");
    for (const p of ap1){
      erwarte.gleich(p.minuten, 90, p.id + ": 90 Minuten");
      erwarte.gleich(p.punkte, 100, p.id + ": 100 Punkte");
      erwarte.gleich(summe(p.aufgaben), 100, p.id + ": Aufgabensumme = 100");
      erwarte.wahr(p.aufgaben.length >= 5, p.id + ": mindestens fünf Aufgaben");
      const typen = new Set(p.aufgaben.map(a => a.typ));
      for (const typ of ["ungebunden", "gebunden", "handlungsschritte", "kalkulation", "begruendung"])
        erwarte.wahr(typen.has(typ), p.id + ": Aufgabentyp fehlt: " + typ);
      for (const a of p.aufgaben){
        for (const feld of ["id", "titel", "punkte", "bereich", "typ", "aufgabe", "loesung", "bewertung"])
          erwarte.wahr(a[feld] != null && a[feld] !== "", p.id + "/" + a.id + ": Feld " + feld + " fehlt");
        erwarte.gleich(summe(a.bewertung), a.punkte, a.id + ": Bewertungssumme = Aufgabenpunkte");
        erwarte.gleich(a.bewertung.length, a.teilaufgaben.length, a.id + ": ein Kriterium je Teilaufgabe");
        erwarte.gleich(summe(a.teilaufgaben), a.punkte, a.id + ": Teilaufgabensumme = Aufgabenpunkte");
        erwarte.wahr(a.teilaufgaben.every(t => t.punkte > 0 && t.loesung && t.kriterium), a.id + ": Teilaufgaben vollständig");
      }
    }
  });

  pruefe("AP2: zwei Teile à 90 Minuten mit den geforderten Titeln, je 100 Punkte", () => {
    const ap2 = DATEN.pruefung40.ap2;
    erwarte.wahr(ap2.length >= 2, "mindestens zwei AP2-Bögen");
    erwarte.gleich(ap2.map(p => p.teil).sort(), [1, 2], "Teile 1 und 2");
    erwarte.enthaelt(ap2.map(p => p.titel).join(" | "), "Konzeption und Administration von IT-Systemen", "Teil 1 benannt");
    erwarte.enthaelt(ap2.map(p => p.titel).join(" | "), "Analyse und Entwicklung von Netzwerken", "Teil 2 benannt");
    for (const p of ap2){
      erwarte.gleich(p.minuten, 90, p.id + ": 90 Minuten");
      erwarte.gleich(p.punkte, 100, p.id + ": 100 Punkte");
      erwarte.gleich(summe(p.aufgaben), 100, p.id + ": Aufgabensumme = 100");
      const typen = new Set(p.aufgaben.map(a => a.typ));
      for (const typ of ["ungebunden", "gebunden", "handlungsschritte", "kalkulation", "begruendung"])
        erwarte.wahr(typen.has(typ), p.id + ": Aufgabentyp fehlt: " + typ);
    }
    const ids = alle().map(p => p.id);
    erwarte.gleich(ids.filter((id, i) => ids.indexOf(id) !== i), [], "Prüfungs-IDs sind eindeutig");
  });

  pruefe("IHK-Note exakt: 100–92/91–81/80–67/66–50/49–30/29–0", () => {
    const fälle = [
      [100, 1], [92, 1], [91.99, 2], [91, 2], [81, 2], [80.99, 3], [80, 3], [67, 3],
      [66.99, 4], [66, 4], [50, 4], [49.99, 5], [49, 5], [30, 5], [29.99, 6], [29, 6], [0, 6],
    ];
    for (const [p, n] of fälle) erwarte.gleich(S().note(p), n, "note(" + p + ")");
    erwarte.gleich(S().note(46, 50), 1, "92 % von 50 Punkten ist eine 1");
    erwarte.gleich(S().note(45.99, 50), 2, "91,98 % ist eine 2");
    erwarte.gleich(S().noteText(1), "sehr gut", "Notentext");
    erwarte.gleich(S().noteText(6), "ungenügend", "Notentext unten");
  });

  pruefe("Bewertung: Kalkulation (Zahl, Komma), gebundene Aufgabe und Text-Selbsteinschätzung", kapsel(() => {
    const p = DATEN.pruefung40.ap1[0];
    const kalk = p.aufgaben.find(a => a.typ === "kalkulation");
    const start = S().starten(p.id);
    erwarte.wahr(start.ok, "Prüfung startet");
    erwarte.gleich(S().selbstSetzen(kalk.id, 1, true), null, "vor der Abgabe keine Selbsteinschätzung");
    for (const t of kalk.teilaufgaben.slice(0, -1))
      S().antwortSetzen(kalk.id, t.nr, String(t.soll).replace(".", ","));
    const letzte = kalk.teilaufgaben[kalk.teilaufgaben.length - 1];
    S().antwortSetzen(kalk.id, letzte.nr, String(letzte.soll + 1));
    const r = S().abgeben();
    const item = r.items.find(x => x.id === kalk.id);
    const soll = kalk.teilaufgaben.slice(0, -1).reduce((n, t) => n + t.punkte, 0);
    erwarte.gleich(item.punkte, soll, "nur die richtigen Zahlen zählen; Komma wird gelesen");
    erwarte.gleich(r.items.length, p.aufgaben.length, "Punkte je Aufgabe");
    erwarte.gleich(r.items.reduce((n, x) => n + x.punkte, 0), r.punkte, "Summe der Items = Gesamtpunkte");
    erwarte.gleich(r.max, 100, "Nenner 100");

    /* Gebundene Aufgabe: jede richtige Option zählt (neue Sitzung). */
    const geb = p.aufgaben.find(a => a.typ === "gebunden");
    S().starten(p.id);
    for (const t of geb.teilaufgaben) S().antwortSetzen(geb.id, t.nr, t.richtig);
    const r2 = S().abgeben();
    erwarte.gleich(r2.items.find(x => x.id === geb.id).punkte, geb.punkte, "alle richtigen Optionen zählen");

    /* Textaufgabe: ohne Antwort 0, nach der Selbsteinschätzung volle Punkte. */
    const textAufgabe = p.aufgaben.find(a => a.typ === "ungebunden");
    S().starten(p.id);
    S().abgeben();
    const offen = S().ergebnis().items.find(x => x.id === textAufgabe.id);
    erwarte.gleich(offen.punkte, 0, "Text zählt vor der Selbsteinschätzung 0");
    erwarte.wahr(S().ergebnis().offen >= textAufgabe.teilaufgaben.length, "offene Textaufgaben werden gezählt");
    for (const t of textAufgabe.teilaufgaben) S().selbstSetzen(textAufgabe.id, t.nr, true);
    const nach = S().ergebnis().items.find(x => x.id === textAufgabe.id);
    erwarte.gleich(nach.punkte, textAufgabe.punkte, "nach der Selbsteinschätzung volle Punkte");
    erwarte.gleich(S().ergebnis().note, S().note(S().ergebnis().prozent), "Note folgt dem neuen Stand");
  }));

  pruefe("Timer: 90 Minuten, Ablauf gibt selbst ab (auto)", kapsel(() => {
    const p = DATEN.pruefung40.ap1[0];
    erwarte.wahr(S().starten(p.id).ok, "Start");
    erwarte.gleich(S().restMs(), 90 * 60000, "volle 90 Minuten");
    jetzt.weiter(89 * 60000);
    erwarte.gleich(S().zeitPruefen(), false, "nach 89 Minuten läuft die Prüfung");
    erwarte.wahr(!!S().aktiv(), "noch aktiv");
    jetzt.weiter(60001);
    erwarte.gleich(S().zeitPruefen(), true, "nach Ablauf wird abgegeben");
    erwarte.gleich(S().aktiv(), null, "keine laufende Prüfung mehr");
    const letzte = S().letzte();
    erwarte.wahr(!!letzte, "die abgelaufene Sitzung bleibt lesbar");
    erwarte.gleich(letzte.auto, true, "Abgabe ist als automatisch markiert");
    erwarte.gleich(S().verlauf().length, 1, "ein Verlaufseintrag");
    erwarte.gleich(S().verlauf()[0].max, 100, "Verlauf speichert das Maximum");
  }));

  pruefe("Navigation, Markieren und Fortschritt", kapsel(() => {
    const p = DATEN.pruefung40.ap1[0];
    S().starten(p.id);
    erwarte.gleich(S().seiteSetzen(2), 2, "Seite 3");
    erwarte.gleich(S().seiteSetzen(99), p.aufgaben.length - 1, "Seite wird begrenzt");
    const a = p.aufgaben[0];
    erwarte.gleich(S().markieren(a.id), true, "markieren");
    erwarte.gleich(S().istMarkiert(a.id), true, "Markierung bleibt");
    erwarte.gleich(S().markieren(a.id), false, "Markierung lösen");
    for (const t of a.teilaufgaben) S().antwortSetzen(a.id, t.nr, "Antwort");
    erwarte.gleich(S().beantwortet(a), true, "alle Teile beantwortet");
    erwarte.gleich(S().fortschritt().beantwortet, 1, "eine Aufgabe im Fortschritt");
    erwarte.gleich(S().fortschritt().gesamt, p.aufgaben.length, "Gesamtzahl");
  }));

  pruefe("Keine Lösungslecks vor der Abgabe: die Sicht enthält keine Lösung, kein soll/richtig", () => {
    const verboten = ["loesung", "richtig", "soll", "toleranz", "kriterium", "bewertung", "selbst"];
    const suche = (x, pfad) => {
      if (!x || typeof x !== "object") return;
      for (const [k, v] of Object.entries(x)){
        erwarte.falsch(verboten.includes(k), "Lösungsfeld " + k + " in " + pfad);
        suche(v, pfad + "." + k);
      }
    };
    for (const p of alle()){
      const sicht = S().pruefungSicht(p.id);
      erwarte.wahr(!!sicht, p.id + ": Sicht vorhanden");
      suche(sicht, p.id);
      erwarte.gleich(sicht.aufgaben.length, p.aufgaben.length, p.id + ": alle Aufgaben sichtbar");
      erwarte.wahr(sicht.aufgaben.every(a => a.teilaufgaben.every(t => !("richtig" in t) && !("soll" in t))), p.id + ": Teilaufgaben ohne Antwort");
    }
  });

  pruefe("Schwachstelle üben liefert echte Aufgaben mit Musterantwort", () => {
    const bereich = DATEN.pruefung40.ap1[0].aufgaben[0].bereich;
    const liste = S().ueben(bereich);
    erwarte.wahr(liste.length > 0, "mindestens eine Übungsaufgabe");
    erwarte.wahr(liste.every(x => x.aufgabe && x.aufgabe.loesung && x.pruefungId), "jede mit Musterantwort und Herkunft");
    erwarte.wahr(liste.every(x => x.aufgabe.bereich === bereich), "nur der gewählte Bereich");
  });

  pruefe("Auswertung: Punkte je Item, Bestehensgrenze und Schwachstellen", kapsel(() => {
    const p = DATEN.pruefung40.ap1[0];
    S().starten(p.id);
    const geb = p.aufgaben.find(a => a.typ === "gebunden");
    for (const t of geb.teilaufgaben) S().antwortSetzen(geb.id, t.nr, t.richtig);
    const r = S().abgeben();
    erwarte.gleich(r.items.length, p.aufgaben.length, "ein Item je Aufgabe");
    for (const i of r.items){
      erwarte.wahr(i.punkte >= 0 && i.punkte <= i.max, "Item-Punkte im Rahmen");
      erwarte.gleich(typeof i.anteil, "number", "Anteil je Item");
    }
    erwarte.wahr(r.schwach.length > 0, "nicht gelöste Bereiche stehen als Schwachstelle");
    erwarte.gleich(r.bestanden, r.prozent >= 50, "Bestehensgrenze 50 %");
    erwarte.gleich(S().bestanden(50), true, "50 Punkte sind bestanden");
    erwarte.gleich(S().bestanden(49.99), false, "49,99 Punkte sind nicht bestanden");
  }));
});
