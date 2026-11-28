"use strict";
/* CLASSROOM-CODEC v2 (Fassung 4.1, Architektur § 35) — der 12-Bit-Codec neben dem unveränderten v1.
   Vertrag: `NL2-XXXX-XXXX` (8 Zeichen nach dem Präfix: 6 Nutzlast + 2 Prüfzeichen), Nutzlast
   sitzung 5 · art 1 · index 12 · variante 8 · fassung 1 (Rest reserviert), Prüfsumme wie v1.

   WORAN GEMESSEN WIRD: an der gedruckten Form und den Feldwerten — nicht an einer zweiten
   Implementierung. Der Test packt nur die Reserve-/Fassungsbits selbst (der Encoder schreibt sie
   nie), damit der Leser auch diese Fälle ehrlich abweist. v1 wird gegen seine wörtlichen
   Beispiele und gegen `auftragLesen` gehalten: alte Codes müssen byte-gleich bleiben. */
gruppe("Klassenraum: Codec v2", () => {
  const K = typeof KlassenraumCodec !== "undefined" ? KlassenraumCodec : null;
  const quelle = () => {
    try {
      const fs = require("fs"), path = require("path");
      return fs.readFileSync(path.join(__dirname, "..", "src", "spiel", "klassenraum-codec.js"), "utf8");
    } catch (e) { return null; }
  };
  const frisch = () => {
    const q = quelle();
    if (!q) return null;
    const vm = require("vm"), ctx = vm.createContext({});
    vm.runInContext(q + ";globalThis.__K = KlassenraumCodec;", ctx);
    return ctx.__K;
  };
  /* Volle Tabelle wie im Programm: die eingefrorenen 58 zuerst, dann die lebende Ticketreihe. */
  const volleListe = () => {
    const frozen = Spiel.klassenraum.tabellen().auftraege.ids.slice();
    const gesehen = new Set(frozen), alle = frozen.slice();
    for (const t of Spiel.ticketReihe()) if (t && t.id && !gesehen.has(t.id)) { gesehen.add(t.id); alle.push(t.id); }
    return alle;
  };
  const mitInjektor = () => new Set(Object.values(Spiel.INJEKTOREN).flatMap(i => i.skills || []));
  const tabellen = () => {
    const inj = mitInjektor();
    return K.tabellenV2({
      auftraege: volleListe(),
      skills: DATEN.skills.map(s => ({id: s.id, tauglich: inj.has(s.id)})),
    });
  };
  /* Unabhängiger Packer für Fälle, die `kodierenV2` bewusst nicht baut: Reserve- und Fassungsbits. */
  const packV2 = f => {
    const rahmen = (((((f.sitzung * 2 + f.art) * 4096 + f.index) * 256 + f.variante) * 2 + f.fassung) * 8) + (f.frei || 0);
    const w = [];
    let rest = rahmen;
    for (let i = 5; i >= 0; i--) { w[i] = rest % 32; rest = Math.floor(rest / 32); }
    const p = K.pruefsummen(w);
    const z = w.map(v => K.ALPHABET[v]).concat([p.z1, p.z2]);
    return "NL2-" + z.slice(0, 4).join("") + "-" + z.slice(4).join("");
  };

  pruefe('Form und Beispiel: 8 Zeichen nach NL2, Felder und Prüfsumme stimmen Zeichen für Zeichen', () => {
    erwarte.wahr(K, "KlassenraumCodec ist geladen");
    erwarte.gleich([K.V2_NUTZZEICHEN, K.V2_PRUEFZEICHEN, K.V2_LAENGE], [6, 2, 8], "6 Nutzlast + 2 Prüfzeichen = 8");
    const code = K.kodierenV2({sitzung: 7, art: "hand", index: 11, variante: 42});
    erwarte.gleich(code, "NL2-HABN-XAJ7", "Beispiel: Sitzung 7, hand, Index 11, Variante 42");
    erwarte.gleich(code.length, 13, "gedruckt NL2-XXXX-XXXX = 13 Zeichen");
    erwarte.passt(code, /^NL2-[0-9A-Z]{4}-[0-9A-Z]{4}$/, "nur Alphabet, zwei Vierergruppen");
    const r = K.lesenV2(code);
    erwarte.gleich([r.ok, r.format, r.v, r.sitzung, r.artBit, r.art, r.index, r.variante, r.seed, r.fassung],
      [true, 2, 2, 7, 0, "hand", 11, 42, 43, 0], "der Leser findet alle Felder");
    erwarte.gleich([r.nutzzeichen, r.prüfzeichen, r.C1, r.C2], ["HABNXA", "J7", 8, 29]);
    const g = K.kodierenV2({sitzung: 20, art: "generiert", index: 5, variante: 200});
    const rg = K.lesenV2(g);
    erwarte.gleich([rg.ok, rg.artBit, rg.art, rg.index, rg.variante], [true, 1, "generiert", 5, 200]);
    /* Dieselben Felder wie v1, anderer Rahmen: das v1-Beispiel bleibt unverändert. */
    erwarte.gleich(K.auftragBauen({sitzung: 7, art: 0, index: 11, variante: 42}), "NL-HC3L-CS");
  });

  pruefe('Rundlauf über ALLE Tickets: kodierenV2 → lesenV2 liefert genau diesen Auftrag', () => {
    erwarte.wahr(K, "KlassenraumCodec ist geladen");
    const T = tabellen();
    const alle = T.auftraege.ids;
    erwarte.gleich(alle.length, Spiel.ticketReihe().length, "volle Ticketliste (" + Spiel.ticketReihe().length + ")");
    erwarte.gleich(alle.length, DATEN.tickets.length, "alle Handtickets der Fassung");
    erwarte.gleich(T.v1.auftraege.laenge, K.TABELLE_AUFTRAEGE_LAENGE, "v1-Blick bleibt bei 58");
    let falsch = [], erster = null;
    for (let i = 0; i < alle.length; i++) {
      for (const variante of [0, 42, 255]) {
        const code = K.kodierenV2({sitzung: 1 + (i % 31), art: "hand", index: i, variante});
        const r = K.lesenV2(code, T);
        if (!r || r.ok !== true || r.index !== i || r.variante !== variante || r.ticketId !== alle[i]) {
          falsch.push(i + ": " + code + " → " + JSON.stringify(r && (r.fehler || r.ticketId)) + "/" + (r && r.index));
          erster = erster || alle[i];
        }
      }
    }
    erwarte.gleich(falsch, [], "alle " + DATEN.tickets.length + " × 3 Varianten" + (erster ? " (erste: " + erster + ")" : ""));
    /* Auch die 30 Fertigkeiten laufen durch den v2-Rahmen. */
    const skillFehler = [];
    for (let i = 0; i < T.skills.laenge; i++) {
      const code = K.kodierenV2({sitzung: 3, art: "generiert", index: i, variante: 1});
      const r = K.lesenV2(code, T);
      if (!r || r.index !== i || r.skill !== T.skills.ids[i]) skillFehler.push(i + ": " + JSON.stringify(r && r.fehler));
    }
    erwarte.gleich(skillFehler, [], "alle 30 Fertigkeiten");
    /* Ohne Tabelle gelten die Formatgrenzen (12 Bit), nicht die Tabellenlänge. */
    const roh = K.lesenV2(K.kodierenV2({sitzung: 0, art: "hand", index: 4095, variante: 0}));
    erwarte.gleich([roh.ok, roh.index], [true, 4095], "ohne Tabelle ist 4095 ein gültiger Rohindex");
    const mitT = K.lesenV2(K.kodierenV2({sitzung: 0, art: "hand", index: 4095, variante: 0}), T);
    erwarte.gleich([mitT.ok, mitT.fehler, mitT.tabellenlänge], [false, "fassung", DATEN.tickets.length], "mit Tabelle: hinter dem Ende");
    console.log("MESSUNG v2-Rundlauf: Auftraege=" + alle.length + " · Skills=" + T.skills.laenge + " · v1-Blick=" + T.v1.auftraege.laenge);
  });

  pruefe('Grenzen: Index 0 und 4095 gültig, 4096/−1 und Sitzung 32/Variante 256 ergeben null', () => {
    erwarte.wahr(K, "KlassenraumCodec ist geladen");
    const r0 = K.lesenV2(K.kodierenV2({sitzung: 0, art: "hand", index: 0, variante: 0}));
    erwarte.gleich([r0.ok, r0.sitzung, r0.artBit, r0.index, r0.variante, r0.seed], [true, 0, 0, 0, 0, 1], "unterer Rand");
    const r1 = K.lesenV2(K.kodierenV2({sitzung: 31, art: "generiert", index: 4095, variante: 255}));
    erwarte.gleich([r1.ok, r1.sitzung, r1.artBit, r1.index, r1.variante, r1.seed], [true, 31, 1, 4095, 255, 256], "oberer Rand");
    erwarte.gleich([
      K.kodierenV2({sitzung: 0, art: "hand", index: 4096, variante: 0}),
      K.kodierenV2({sitzung: 0, art: "hand", index: -1, variante: 0}),
      K.kodierenV2({sitzung: 32, art: "hand", index: 0, variante: 0}),
      K.kodierenV2({sitzung: 0, art: "hand", index: 0, variante: 256}),
      K.kodierenV2({sitzung: 0, art: 2, index: 0, variante: 0}),
      K.kodierenV2({sitzung: 0, art: "hand", index: 0, variante: 0, fassung: 1}),
      K.kodierenV2({}),
    ], [null, null, null, null, null, null, null], "außerhalb der Bitbreite gibt es null statt eines falschen Codes");
    /* 4096 Indizes ohne Tabelle: jeder Punkt der Nutzlast kommt zurück. */
    let falsch = 0;
    for (let i = 0; i < 4096; i++) {
      const r = K.lesenV2(K.kodierenV2({sitzung: 31, art: 0, index: i, variante: 255}));
      if (!r || r.ok !== true || r.index !== i || r.sitzung !== 31 || r.variante !== 255) falsch++;
    }
    erwarte.gleich(falsch, 0, "alle 4096 Indizes im Rundlauf");
  });

  pruefe('Prüfsumme wie v1: jede Ein-Zeichen-Ersetzung und jede Vertauschung wird erkannt', () => {
    erwarte.wahr(K, "KlassenraumCodec ist geladen");
    const proben = [];
    for (let i = 0; i < 16; i++)
      proben.push(K.kodierenV2({sitzung: (i * 5) % 32, art: i % 2, index: (i * 257) % 4096, variante: (i * 37) % 256}));
    const setzen = rumpf => "NL2-" + rumpf.slice(0, 4) + "-" + rumpf.slice(4);
    let ersetzungen = 0, ersetztErkannt = 0, vertauschungen = 0, vertauschtErkannt = 0,
        pruefzeichenTausch = 0, pruefzeichenTauschOk = 0, geworfen = 0;
    for (const code of proben) {
      const rumpf = code.replace(/-/g, "").slice(3);              /* 8 Zeichen: 6 Nutz + 2 Prüf */
      for (let p = 0; p < rumpf.length; p++) for (const c of K.ALPHABET) {
        if (c === rumpf[p]) continue;
        ersetzungen++;
        try {
          const r = K.lesenV2(setzen(rumpf.slice(0, p) + c + rumpf.slice(p + 1)));
          if (r && r.ok === false && r.fehler === "prüfziffer") ersetztErkannt++;
        } catch (e) { geworfen++; }
      }
      for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
        if (rumpf[a] === rumpf[b]) continue;
        vertauschungen++;
        const z = [...rumpf]; const t = z[a]; z[a] = z[b]; z[b] = t;
        try {
          const r = K.lesenV2(setzen(z.join("")));
          if (r && r.ok === false && r.fehler === "prüfziffer") vertauschtErkannt++;
        } catch (e) { geworfen++; }
      }
      pruefzeichenTausch++;
      const z = [...rumpf]; const t = z[6]; z[6] = z[7]; z[7] = t;
      const neu = setzen(z.join(""));
      if (neu === code) pruefzeichenTauschOk++;
      else { const r = K.lesenV2(neu); if (r && r.ok === false) pruefzeichenTauschOk++; }
    }
    erwarte.gleich(geworfen, 0, "keine Ausnahme, nie");
    erwarte.gleich([ersetztErkannt, ersetzungen], [ersetzungen, ersetzungen], "jede Ein-Zeichen-Ersetzung ist `prüfziffer`");
    erwarte.gleich([vertauschtErkannt, vertauschungen], [vertauschungen, vertauschungen], "jede Nutzzeichen-Vertauschung ist `prüfziffer`");
    erwarte.gleich([pruefzeichenTauschOk, pruefzeichenTausch], [pruefzeichenTausch, pruefzeichenTausch], "Prüfzeichen-Tausch: gleicher Code oder erkannt");
  });

  pruefe('Fehlerklassen: Länge, Zeichen, Prüfziffer, reservierte Bits, Fassungsbit', () => {
    erwarte.wahr(K, "KlassenraumCodec ist geladen");
    const zuKurz = K.lesenV2("NL2-ABC");
    erwarte.gleich([zuKurz.ok, zuKurz.fehler, zuKurz.länge, zuKurz.erwartet], [false, "länge", 3, 8]);
    erwarte.enthaelt(zuKurz.grund, "braucht 8");
    const ohnePraefix = K.lesenV2("NL-ABCDEFGH");                /* v2-Nutzteil ohne die 2 */
    erwarte.gleich([ohnePraefix.fehler, ohnePraefix.format], ["länge", 2]);
    erwarte.enthaelt(ohnePraefix.hinweis, "NL2-");
    const fremd = K.lesenV2("NL2-AAAO-AAAA");
    erwarte.gleich([fremd.ok, fremd.fehler, fremd.zeichen], [false, "zeichen", "O"]);
    const gut = K.kodierenV2({sitzung: 4, art: "hand", index: 7, variante: 9});
    const kaputt = gut.slice(0, -1) + (gut.slice(-1) === "A" ? "B" : "A");
    const pr = K.lesenV2(kaputt);
    erwarte.gleich([pr.ok, pr.fehler], [false, "prüfziffer"]);
    erwarte.gleich(pr.grund, "Die Prüfziffer passt nicht – hast du dich vertippt?");
    /* Reservebits ≠ 0 und Fassungsbit = 1: korrekte Prüfsumme, trotzdem `fassung`. */
    const reserve = K.lesenV2(packV2({sitzung: 4, art: 0, index: 7, variante: 9, fassung: 0, frei: 1}));
    erwarte.gleich([reserve.ok, reserve.fehler, reserve.frei], [false, "fassung", 1]);
    const spaeter = K.lesenV2(packV2({sitzung: 4, art: 0, index: 7, variante: 9, fassung: 1}));
    erwarte.gleich([spaeter.ok, spaeter.fehler, spaeter.fassung], [false, "fassung", 1]);
    /* Nichts getippt = keine Fehlermeldung; Unsinn wirft nie. */
    erwarte.gleich([K.lesenV2(""), K.lesenV2(null), K.lesenV2(undefined), K.lesenV2("   ")], [null, null, null, null]);
    const unsinn = [42, {}, [], true, "???", "N", "NL2-", "NL2-ABCD-EFGH-extra"].map(t => {
      try { const r = K.lesenV2(t); return r === null || r.ok === false; } catch (e) { return "WURF"; }
    });
    erwarte.gleich(unsinn, [true, true, true, true, true, true, true, true], "kein Wurf, immer ein Ergebnis");
  });

  pruefe('v1 bleibt unverändert: TABELLE-Längen, wörtliche Codes, gleiche Leser-Felder und Meldungen', () => {
    erwarte.wahr(K, "KlassenraumCodec ist geladen");
    erwarte.gleich([K.TABELLE_AUFTRAEGE_LAENGE, K.TABELLE_SKILLS_LAENGE], [58, 30], "eingefrorene v1-Längen");
    erwarte.gleich(K.auftragBauen({sitzung: 7, art: 0, index: 11, variante: 42}), "NL-HC3L-CS", "v1-Beispiel 1 byte-gleich");
    erwarte.gleich(K.auftragBauen({sitzung: 20, art: 1, index: 5, variante: 200}), "NL-WTQJ-EF", "v1-Beispiel 2 byte-gleich");
    const T = tabellen();
    erwarte.gleich(T.v1.auftraege.ids, Spiel.klassenraum.tabellen().auftraege.ids, "v1-Tabelle = eingefrorene 58");
    /* `lesenV2` liest v1-Codes über denselben Weg wie `auftragLesen` — dieselben Felder, `format: 1`. */
    const paar = [["NL-HC3L-CS", null], ["NL-WTQJ-EF", null], ["NL-FRJD-KR", null],
      [K.auftragBauen({sitzung: 3, art: 0, index: 57, variante: 1}), T.v1]];
    for (const [code, tab] of paar) {
      const a = K.auftragLesen(code, tab), b = K.lesenV2(code, T);
      erwarte.gleich([b.format, b.ok, b.fehler, b.sitzung, b.art, b.artBit, b.index, b.variante, b.seed, b.code],
        [1, a.ok, a.fehler, a.sitzung, a.art, a.artBit, a.index, a.variante, a.seed, a.code], "gleiche Felder für " + code);
    }
    erwarte.gleich(K.lesenV2("NL-HC3L-CS", T).ticketId, "baeckerei-hotline", "v1-Index 11 bleibt baeckerei-hotline");
    /* Die alten Meldungen sind wortgleich: Länge, Ergebnis-Code im Auftragsfeld, freier Index. */
    const l = K.lesenV2("NL-ABC");
    erwarte.gleich([l.fehler, l.länge], ["länge", 5]);
    erwarte.enthaelt(l.grund, "Der Code hat 5 Zeichen – er braucht 6");
    const e = K.lesenV2("E-EDSB-6SA");
    erwarte.gleich([e.fehler, e.länge], ["länge", 8]);
    erwarte.enthaelt(e.hinweis, "Ergebnis-Code");
    const frei = K.lesenV2(K.auftragBauen({sitzung: 1, art: 0, index: 58, variante: 0}), T);
    erwarte.gleich([frei.fehler, frei.tabellenlänge], ["fassung", 58], "v1-Index 58 bleibt „andere Fassung");
    erwarte.gleich(K.lesenV2("NL-2ABC-DE").format, 1, "ein v1-Code darf mit 2 beginnen und bleibt v1");
    const zwei = K.lesenV2("NL-2AAA-22", T);
    erwarte.gleich([zwei.ok, zwei.format, zwei.sitzung, zwei.index, zwei.ticketId], [true, 1, 24, 0, "salon-01"], "NL-2AAA-22 ist v1, nicht v2");
  });

  pruefe('Tabellen v2: volle Liste, Anhängeregel, taugliche Fertigkeiten', () => {
    erwarte.wahr(K, "KlassenraumCodec ist geladen");
    const alle = volleListe(), T = tabellen();
    erwarte.gleich(T.auftraege.ids, alle, "Reihenfolge 1:1 übernommen");
    erwarte.gleich(T.auftraege.ids.slice(0, 58), Spiel.klassenraum.tabellen().auftraege.ids, "erste 58 unverändert (Anhängeregel)");
    erwarte.gleich(new Set(T.auftraege.ids).size, T.auftraege.ids.length, "keine doppelte ID");
    const taug = new Set(mitInjektor());
    erwarte.gleich(T.skills.eintraege.filter(e => e.tauglich).length, taug.size, "tauglich = mit Injektor");
    erwarte.gleich(T.tauglicheFertigkeiten().map(x => x.skill).filter(id => !taug.has(id)), [], "keine untaugliche Fertigkeit im Angebot");
    erwarte.gleich([T.skills.tauglich(T.skills.index("lab.ipv6")), T.skills.tauglich(T.skills.index("lab.wlan"))], [false, true], "lab.ipv6 bleibt ehrlich untauglich; lab.wlan ist mit WLAN-Lite tauglich");
    erwarte.gleich([T.tauglicheFertigkeiten().some(x => x.skill === "lab.ipv6"), T.tauglicheFertigkeiten().some(x => x.skill === "lab.wlan")], [false, true], "lab.ipv6 wird nicht angeboten, lab.wlan seit 4.1 schon");
    /* umgedrehte Liste wird NICHT umsortiert */
    const R = K.tabellenV2({auftraege: alle.slice().reverse(), skills: []});
    erwarte.gleich(R.auftraege.ids, alle.slice().reverse(), "keine Sortierung");
    erwarte.gleich(R.v1.auftraege.laenge, 58, "v1-Blick sind die ersten 58 der übergebenen Liste");
  });

  pruefe('Reinheit: laden ohne Seiteneffekt, kein DOM/keine Uhr/kein Zufall, gleicher Eingang → gleicher Code', () => {
    const q = quelle();
    erwarte.wahr(q, "Quelldatei gelesen");
    const nurCode = q.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
    erwarte.falsch(/\bMath\.random\b/.test(nurCode), "kein Math.random");
    erwarte.falsch(/\bstore\s*\./.test(nurCode), "kein Store");
    erwarte.falsch(/\bdocument\b|\bwindow\./.test(nurCode), "kein DOM");
    erwarte.falsch(/\bDate\b/.test(nurCode), "keine Uhr, kein Datum");
    erwarte.falsch(/\bSpiel\s*\.|\bDATEN\s*\./.test(nurCode), "kein Zugriff auf Spiel oder Daten");
    const fremd = frisch();
    erwarte.wahr(fremd, "in leerem Kontext geladen");
    erwarte.gleich(["kodierenV2", "lesenV2", "tabellenV2", "auftragBauen", "tabellen"].filter(n => typeof fremd[n] !== "function"), [], "Schnittstelle vollständig");
    const felder = {sitzung: 11, art: "generiert", index: 137, variante: 99};
    const codes = [K.kodierenV2(felder), K.kodierenV2(felder), K.kodierenV2(felder)];
    erwarte.gleich([...new Set(codes)], [codes[0]], "dreimal derselbe Code");
    erwarte.gleich(fremd.kodierenV2(felder), codes[0], "zweiter Kontext, derselbe Code");
    const vorher = JSON.stringify(store.alles());
    frisch();
    erwarte.gleich(JSON.stringify(store.alles()), vorher, "kein Store-Schlüssel verändert");
  });
});
