"use strict";
/* KLASSENRAUM v2 IM SPIEL (Fassung 4.1, Architektur § 35) — die Wirkung, nicht nur der Codec:
   `erzeugen` gibt für die neuen Handtickets einen NL2-Code aus, `ausCode` öffnet ihn, alte v1-Codes
   bleiben byte-gleich, und eine Sitzung darf v1 und v2 gemischt enthalten. Ergebnis- und
   Hilfecodes bleiben unverändert (7 Zeichen). */
gruppe("Spiel: Klassenraum v2", () => {
  /* Wegwerf-Umgebung wie tests/klassenraum.test.js: eigener Store-Schlüssel, Spielstand und
     Einstellungen werden wiederhergestellt. */
  function wegwerf(fn, {trocken = true} = {}){
    const alt = {
      st: Spiel._st, einst: Spiel._einst, lz: Spiel._lz, trocken: Spiel._trocken,
      labor: store.get("labor", null), einstStore: store.get("einst", null), kl: store.get("klassenraum", null),
      gen: Object.assign({}, Spiel.generierte),
    };
    const lern = L.st;
    const lernAlt = JSON.parse(JSON.stringify({units: lern.units, log: lern.log, fehler: lern.fehler, tage: lern.tage, tests: lern.tests}));
    try {
      Spiel._trocken = trocken; Spiel._lz = {};
      Spiel._st = Spiel.leererStand(); Spiel._st.stufe = 99;
      Spiel._einst = Object.assign({}, Spiel.EINST_STANDARD);
      store.set("klassenraum", null);
      return fn();
    } finally {
      Spiel._st = alt.st; Spiel._einst = alt.einst; Spiel._lz = alt.lz; Spiel._trocken = alt.trocken;
      store.set("labor", alt.labor); store.set("einst", alt.einstStore); store.set("klassenraum", alt.kl);
      for (const k of Object.keys(Spiel.generierte)) if (!(k in alt.gen)) delete Spiel.generierte[k];
      lern.units = lernAlt.units; lern.log = lernAlt.log; lern.fehler = lernAlt.fehler; lern.tage = lernAlt.tage; lern.tests = lernAlt.tests;
      store.set("lern", lern);
      jetzt.frei();
    }
  }
  const K = () => Spiel.klassenraum;
  const C = () => KlassenraumCodec;

  function oeffnen(code, {platz = 0, loesen = true} = {}){
    const c = K().ausCode(code);
    if (!c || c.fehler) return {c};
    const inst = Spiel.instanzErstellen(c.skill
      ? {gen: {skill: c.skill, seed: c.seed}, quelle: "klassenraum", ohneFlow: true}
      : {ticketId: c.ticketId, seed: c.seed, quelle: "klassenraum", ohneFlow: true});
    inst.klassenraum = {sitzung: c.sitzung, platz, code: c.code};
    Spiel.oeffnen(inst.iid);
    if (loesen) {
      Spiel.loesung(inst.netz, Spiel.defVon(inst).loesung);
      if (typeof Spiel.arbeitszieleErfuellen === "function") Spiel.arbeitszieleErfuellen(inst);
    }
    return {c, inst};
  }

  pruefe("Alle Handtickets: 58 alte als v1 (byte-gleich), die übrigen als NL2 – erzeugen → ausCode", () => wegwerf(() => {
    const t2 = K().tabellenV2();
    erwarte.wahr(!!t2, "tabellenV2 liefert die volle Tabelle");
    const alle = t2.auftraege.ids;
    erwarte.gleich(alle.length, Spiel.ticketReihe().length, "volle Ticketliste");
    erwarte.wahr(alle.length >= 85, "mindestens 85 Handtickets in dieser Fassung, gemessen " + alle.length);
    erwarte.gleich(alle.slice(0, 58), K().tabellen().auftraege.ids, "Anhängeregel: erste 58 unverändert");
    erwarte.gleich([t2.v1.auftraege.laenge, t2.skills.laenge], [58, 30], "v1-Blick 58 · 30 Fertigkeiten");

    let v1 = 0, v2 = 0;
    const fehler = [];
    for (const id of alle) {
      store.set("klassenraum", null);                       /* je Ticket eine frische Sitzung */
      const s = K().erzeugen({ticketId: id, seed: 5});
      if (!s || s.fehler) { fehler.push(id + ": erzeugen " + ((s && s.grund) || "")); continue; }
      if (/^NL2-/.test(s.code)) v2++;
      else if (/^NL-/.test(s.code)) v1++;
      else fehler.push(id + ": unerwartete Form " + s.code);
      const g = K().ausCode(s.code);
      if (!g || g.fehler) fehler.push(id + ": ausCode " + ((g && g.grund) || ""));
      else if (g.ticketId !== id) fehler.push(id + ": liest " + g.ticketId);
      else if ([g.index, g.seed, g.sitzung, g.variante].join("|") !== [s.index, s.seed, s.id, s.variante].join("|"))
        fehler.push(id + ": Felder " + JSON.stringify([g.index, g.seed, g.sitzung, g.variante]));
      /* Der Code muss im richtigen Format stehen. */
      if (s.index < 58 && g.format !== 1) fehler.push(id + ": Index " + s.index + " nicht v1");
      if (s.index >= 58 && g.format !== 2) fehler.push(id + ": Index " + s.index + " nicht v2");
    }
    erwarte.gleich(fehler, [], "alle " + alle.length + " Aufträge: erzeugen → ausCode");
    erwarte.gleich([v1, v2], [58, alle.length - 58], "58 alte als v1, " + (alle.length - 58) + " neue als v2");
    console.log("MESSUNG v2 erzeugen: v1=" + v1 + " · v2=" + v2 + " · gesamt=" + alle.length);
  }));

  pruefe("v2-Auftrag wirklich spielbar: Öffnungsweg baut denselben Fall, zwei Geräte dasselbe Netz", () => wegwerf(() => {
    store.set("klassenraum", null);
    const s = K().erzeugen({ticketId: "ipv6-01", seed: 3});
    erwarte.falsch(!!s.fehler, "erzeugen(ipv6-01): " + (s.grund || ""));
    erwarte.passt(s.code, /^NL2-[0-9A-Z]{4}-[0-9A-Z]{4}$/, "gedruckt NL2-XXXX-XXXX");
    erwarte.gleich(s.index >= 58, true, "Index hinter der v1-Tabelle (" + s.index + ")");
    const c = K().ausCode(s.code);
    erwarte.gleich([c.ticketId, c.seed, c.index, c.variante, c.format], [s.ticketId, s.seed, s.index, s.variante, 2], "ausCode findet die Sitzung");
    const e1 = oeffnen(s.code, {platz: 3});
    const e2 = oeffnen(s.code, {platz: 4});
    erwarte.gleich(Spiel.defVon(e1.inst).id, "ipv6-01", "das Gerät baut genau diesen Auftrag");
    erwarte.wahr(Spiel.ticketGueltig(Spiel.defVon(e1.inst)), "die kanonische Fassung ist spielbar");
    erwarte.gleich(K().netzkennwert(e1.inst.netz), K().netzkennwert(e2.inst.netz), "zwei Geräte, dasselbe Netz");
    erwarte.gleich([e1.inst.klassenraum.sitzung, e1.inst.klassenraum.platz, e1.inst.klassenraum.code], [s.id, 3, s.code]);
    /* Auch der generierte Zweig lässt sich als v2 lesen (der Encoder selbst nutzt dort weiter v1). */
    const gen = C().kodierenV2({sitzung: 2, art: "generiert", index: K().tabellenV2().skills.index("lab.vlan"), variante: 1});
    const gc = K().ausCode(gen);
    erwarte.gleich([gc.skill, gc.art, gc.format], ["lab.vlan", "generiert", 2], "v2-Code einer Fertigkeit");
    console.log("MESSUNG v2-Öffnen: code=" + s.code + " index=" + s.index + " seed=" + s.seed + " eigene=" + s.eigene);
  }));

  pruefe("Alte v1-Codes bleiben byte-gleich: salon-06 erzeugt weiter NL-…, Beispielcodes unverändert", () => wegwerf(() => {
    store.set("klassenraum", null);
    const s = K().erzeugen({ticketId: "salon-06", seed: 7});
    erwarte.falsch(!!s.fehler, "erzeugen(salon-06): " + (s.grund || ""));
    erwarte.passt(s.code, /^NL-[0-9A-Z]{4}-[0-9A-Z]{2}$/, "weiterhin 6 Zeichen (v1)");
    erwarte.gleich(s.code, C().auftragBauen({sitzung: s.id, art: "hand", index: s.index, variante: s.variante}), "v1-Encoder unverändert");
    const g = K().ausCode(s.code);
    erwarte.gleich([g.ticketId, g.seed, g.format], [s.ticketId, s.seed, 1], "v1-Code wird als v1 gelesen");
    const beispiel = K().ausCode("NL-HC3L-CS");
    erwarte.gleich([beispiel.ticketId, beispiel.index, beispiel.sitzung], ["baeckerei-hotline", 11, 7], "das A-Beispiel liefert weiter denselben Auftrag");
    /* Ein v1-Code für einen freien Index bleibt „andere Fassung" — v2 ändert daran nichts. */
    erwarte.gleich(K().ausCode(C().auftragBauen({sitzung: 1, art: "hand", index: 58, variante: 0})).fehler, "fassung", "v1-Index 58 bleibt gesperrt");
  }));

  pruefe("Grenzen: v2-Index 4095 ist mit Tabelle fassung, Freiformen werden erklärt", () => wegwerf(() => {
    const fern = C().kodierenV2({sitzung: 1, art: "hand", index: 4095, variante: 0});
    const g = K().ausCode(fern);
    erwarte.gleich([g.fehler, g.grund.includes("4095")], ["fassung", true], "4095 liegt hinter der vollen Tabelle");
    const kurz = K().ausCode("NL2-ABC");
    erwarte.gleich(kurz.fehler, "länge");
    erwarte.enthaelt(kurz.grund, "braucht 8");
    const ohne = K().ausCode("NL-ABCDEFGH");
    erwarte.gleich(ohne.fehler, "länge");
    erwarte.enthaelt(ohne.hinweis, "NL2-");
    erwarte.gleich([K().ausCode(""), null], [null, null], "nichts eingetippt = keine Fehlermeldung");
    const unten = K().ausCode(C().kodierenV2({sitzung: 0, art: "hand", index: 0, variante: 0}));
    const oben = K().ausCode(C().kodierenV2({sitzung: 31, art: "hand", index: 0, variante: 255}));
    erwarte.gleich([unten.fehler, unten.ticketId, unten.seed, oben.fehler, oben.ticketId, oben.sitzung],
      [undefined, "salon-01", 1, undefined, "salon-01", 31], "unterer und oberer Rand bauen einen Auftrag");
  }));

  pruefe("Gemischte Sitzung: v1- und v2-Auftrag nebeneinander, Ergebnis-Codes bleiben 7 Zeichen", () => wegwerf(() => {
    const alt = K().erzeugen({ticketId: "salon-06", seed: 7});
    erwarte.passt(alt.code, /^NL-/, "erste Sitzung v1");
    const neu = K().erzeugen({ticketId: "betrieb-01", seed: 7});
    erwarte.falsch(!!neu.fehler, "erzeugen(betrieb-01): " + (neu.grund || ""));
    erwarte.passt(neu.code, /^NL2-/, "zweite Sitzung v2");
    erwarte.gleich(K().sitzungen().length, 2, "beide Sitzungen liegen nebeneinander");
    erwarte.gleich(K().sitzung().id, neu.id, "die neue ist aktiv");

    const eins = oeffnen(alt.code, {platz: 2});
    const zwei = oeffnen(neu.code, {platz: 5});
    erwarte.gleich([Spiel.defVon(eins.inst).id, Spiel.defVon(zwei.inst).id], ["salon-06", "betrieb-01"], "beide Aufträge bauen");

    const code1 = K().ergebnisCode(eins.inst, Spiel.abnahme(eins.inst));
    const code2 = K().ergebnisCode(zwei.inst, Spiel.abnahme(zwei.inst));
    erwarte.passt(code1, /^E-[0-9A-Z]{4}-[0-9A-Z]{3}$/, "Ergebnis-Code bleibt 7 Zeichen (v1-Form)");
    erwarte.passt(code2, /^E-[0-9A-Z]{4}-[0-9A-Z]{3}$/, "auch für eine v2-Sitzung");
    erwarte.gleich([K().ergebnisLesen(code1).sitzung, K().ergebnisLesen(code2).sitzung], [alt.id, neu.id], "jeder Code trägt seine Sitzung");
    erwarte.gleich([K().ergebnisEintragen(code1).ok, K().ergebnisEintragen(code2).ok], [true, true], "beide Ergebnisse werden angenommen");
    const liste = K().sitzungen();
    const eintraege = liste.map(s => Object.keys(s.ergebnisse).length);
    erwarte.gleich(eintraege, [1, 1], "je eine Abgabe in beiden Sitzungen");

    const datei = JSON.parse(K().exportieren());
    erwarte.gleich(datei.sitzungen.map(s => s.code).sort(), [alt.code, neu.code].sort(), "Export trägt beide Codes");
    erwarte.wahr(K().importieren(K().exportieren()).ok, "Import der gemischten Datei");
    erwarte.gleich(K().sitzungen().length, 2, "nach dem Import weiterhin zwei Sitzungen");
    console.log("MESSUNG gemischt: v1=" + alt.code + " · v2=" + neu.code + " · E=" + code1 + "," + code2);
  }, {trocken: false}));

  pruefe("tauglich: lab.ipv6 bleibt untauglich, lab.wlan ist mit WLAN-Lite tauglich (auch per v2-Code)", () => wegwerf(() => {
    const taug = K().tauglicheFertigkeiten();
    erwarte.gleich([taug.some(x => x.skill === "lab.ipv6"), taug.some(x => x.skill === "lab.wlan")], [false, true], "lab.ipv6 nicht im Angebot, lab.wlan schon");
    erwarte.gleich(K().erzeugen({skill: "lab.ipv6"}).fehler, "auftrag", "lab.ipv6 ist nicht baubar");
    erwarte.falsch(!!K().erzeugen({skill: "lab.wlan"}).fehler, "lab.wlan ist über den Generator baubar");
    const T = K().tabellenV2();
    const i6 = T.skills.index("lab.ipv6"), wl = T.skills.index("lab.wlan");
    erwarte.gleich([T.skills.tauglich(i6), T.skills.tauglich(wl)], [false, true], "Tabelle sagt die Wahrheit je Fertigkeit");
    const code6 = C().kodierenV2({sitzung: 1, art: "generiert", index: i6, variante: 0});
    const r6 = C().lesenV2(code6, T);
    erwarte.gleich([r6.ok, r6.fehler, r6.tauglich], [false, "auftrag", false], "der Codec weist den ipv6-Code ab");
    const g6 = K().ausCode(code6);
    erwarte.gleich(g6.fehler, "auftrag", "ausCode ebenso");
    erwarte.enthaelt(g6.grund, "lab.ipv6");
    /* Gegenprobe: derselbe Weg für lab.wlan öffnet einen Auftrag. */
    const codeW = C().kodierenV2({sitzung: 1, art: "generiert", index: wl, variante: 0});
    const rW = C().lesenV2(codeW, T);
    erwarte.gleich([rW.ok, rW.tauglich, rW.skill], [true, true, "lab.wlan"], "lab.wlan-Code ist gültig");
    const gW = K().ausCode(codeW);
    erwarte.gleich([!!gW.fehler, gW.skill], [false, "lab.wlan"], "ausCode baut den WLAN-Fall");
  }));

  pruefe("Oberfläche nennt beide Längen (v1 6 Zeichen, v2 NL2 mit 8) – die alte 3.1-Grenze ist weg", () => {
    const fs = require("fs"), path = require("path");
    const q = fs.readFileSync(path.join(__dirname, "..", "src", "ui", "klassenraum.js"), "utf8");
    erwarte.enthaelt(q, "NL2-", "die Ansicht kennt das v2-Präfix");
    erwarte.enthaelt(q, "6 Zeichen", "und nennt die alte Länge");
    erwarte.enthaelt(q, "8 Zeichen", "und die neue Länge");
    erwarte.falsch(/der Formatwechsel kommt erst mit 3\.1/.test(q), "die überholte Formatgrenzen-Zeile ist entfernt");
  });
});
