"use strict";
/* W0 (4.0): Spielstand-Schemaversion an EINER Stelle und schrittweise Migration v1 → v2 → v3.
   Vertrag: docs/Architektur.md § 7.2, docs/entwicklung/Fleet – 4.0.md § 4 (Schuld 2).
   Die Fixtures in tests/fixtures/ sind echte, kleine Stände: v1 ohne `training`, v2 mit leerer
   Trainingshülle, v3 vollständig (Postfach, Kunden, erledigt, dex, tagebuch). Geprüft wird das
   Ergebnis von Spiel.migrieren – nicht der Quelltext. Im Browser (tests.html) liegt kein
   Dateisystem; die Fixture-Fälle steigen dort ohne Zusicherung aus, der Headless-Lauf prüft sie. */
gruppe("Spiel: Stand-Migration v1/v2/v3 (Fixtures)", () => {
  const HAT_FS = (() => { try { return typeof require === "function"; } catch (e) { return false; } })();
  const FS = HAT_FS ? require("fs") : null;
  const PFAD = HAT_FS ? require("path") : null;
  const FIX = HAT_FS ? PFAD.join(__dirname, "fixtures") : "";

  /* Pflichtfelder des aktuellen Stands (Architektur § 7.2; Liste wie in tests/spielstand-migration.test.js) */
  const PFLICHT = ["v", "euro", "ruf", "stufe", "kunden", "postfach", "aktiv", "erledigt", "playbooks",
                   "tag", "zuletzt", "naechsteIid", "buch", "angebot", "einstieg", "dex",
                   "tagesraetsel", "tagebuch", "training"];
  const fehlende = st => PFLICHT.filter(f => !(f in (st || {})));
  const dateiLaden = name => JSON.parse(FS.readFileSync(PFAD.join(FIX, name), "utf8"));

  pruefe("Eine Quelle: Spiel.VERSION ist genau SPEICHER_SCHEMA_MAX", () => {
    erwarte.gleich(typeof SPEICHER_SCHEMA_MAX, "number", "die Zahl steht in kern/basis.js");
    erwarte.gleich(Spiel.VERSION, SPEICHER_SCHEMA_MAX, "spiel/zustand.js übernimmt sie, statt sie zu wiederholen");
    erwarte.gleich(Spiel.leererStand().v, SPEICHER_SCHEMA_MAX, "auch der leere Stand trägt diese Zahl");
  });

  pruefe("Migrationsschritte 2 und 3 sind Funktionen und laufen idempotent", () => {
    const stufen = Object.keys(Spiel.MIGRATIONEN).map(Number).sort((a, b) => a - b);
    erwarte.gleich(stufen, [2, 3], "die Stufen heißen 2 und 3");
    erwarte.gleich(stufen.filter(s => typeof Spiel.MIGRATIONEN[s] !== "function"), [], "jede Stufe ist eine Funktion");
    const einmal = Spiel.migrieren({v: 1, euro: 5, ruf: 1, postfach: [], erledigt: []});
    const zweimal = Spiel.migrieren(JSON.parse(JSON.stringify(einmal)));
    erwarte.gleich(zweimal, einmal, "ein zweiter Lauf ändert nichts (idempotent)");
  });

  for (const name of ["stand-v1.json", "stand-v2.json", "stand-v3.json"]) {
    pruefe("Fixture " + name + " wandert verlustfrei auf die aktuelle Fassung", () => {
      if (!HAT_FS) return;                     /* Browser: kein Dateisystem, siehe Kopf */
      const roh = dateiLaden(name);
      let st = null;
      try { st = Spiel.migrieren(roh); }
      catch (e) { erwarte.wahr(false, "migrieren warf bei " + name + ": " + ((e && e.message) || e)); return; }
      erwarte.gleich(st.v, Spiel.VERSION, name + " trägt danach die aktuelle Schemaversion");
      erwarte.gleich(fehlende(st), [], name + ": alle Pflichtfelder sind da");
      erwarte.wahr(st.training && typeof st.training.je === "object" && !Array.isArray(st.training.je),
        name + ": training.je ist ein Objekt");
      /* Postfach: iid, hilfeStufe und hilfen bleiben Zeichen für Zeichen dieselben */
      erwarte.gleich(st.postfach.map(i => [i.iid, i.hilfeStufe, i.hilfen]),
        roh.postfach.map(i => [i.iid, i.hilfeStufe, i.hilfen]), name + ": Postfach behält iid/hilfeStufe/hilfen");
      /* Inhalt bleibt: Kasse, Kunden, Erledigtes, Dex, Tagebuch */
      erwarte.gleich([st.euro, st.ruf, st.stufe], [roh.euro, roh.ruf, roh.stufe], name + ": Kernwerte bleiben");
      erwarte.gleich(Object.keys(st.kunden).sort(), Object.keys(roh.kunden).sort(), name + ": Kunden bleiben");
      erwarte.gleich(st.erledigt.map(e => e.id), roh.erledigt.map(e => e.id), name + ": erledigt bleibt");
      if ("dex" in roh) erwarte.gleich(st.dex, roh.dex, name + ": Fehlerdex bleibt");
      if ("tagebuch" in roh) erwarte.gleich(st.tagebuch, roh.tagebuch, name + ": Tagebuch bleibt");
      /* Unbekannte Felder überleben die Migration (kein stiller Verlust) */
      erwarte.gleich(st.fremd, roh.fremd, name + ": unbekanntes Feld fremd bleibt");
      /* Stufenprobe: v1 bekommt die Trainingshülle, v2 behält ihre leere, v3 ihren Inhalt */
      if (roh.v === 1) erwarte.gleich(st.training, {je: {}}, "v1 bekommt die leere v:3-Trainingshülle");
      if (roh.v === 2) erwarte.gleich(st.training, {je: {}}, "v2 behält die leere Trainingshülle");
      /* v:3 ist der aktuelle Stand: Feld für Feld unverändert (Nachweis „kein Verhalten geändert“) */
      if (roh.v === Spiel.VERSION) {
        const geaendert = Object.keys(roh).filter(k => JSON.stringify(st[k]) !== JSON.stringify(roh[k]));
        erwarte.gleich(geaendert, [], name + ": ein Stand der aktuellen Fassung kommt unverändert durch");
      }
    });
  }

  pruefe("null und ein kaputtes Array liefern einen leeren Stand", () => {
    const faelle = [["null", Spiel.migrieren(null)], ["Array", Spiel.migrieren([1, 2, 3])]];
    for (const [was, st] of faelle) {
      erwarte.gleich([st.v, st.euro, st.ruf, st.postfach, st.erledigt, st.training],
        [Spiel.VERSION, 0, 0, [], [], {je: {}}], was + " wird zum leeren Stand");
      erwarte.gleich(fehlende(st), [], was + " hat trotzdem alle Pflichtfelder");
    }
  });

  pruefe("Ein Stand mit v:99 wird beim Import abgewiesen", () => {
    const zuNeu = Spiel.importPruefen({format: "netzwerk-labor", speicher: {labor: {v: 99}}});
    erwarte.gleich([zuNeu.ok, zuNeu.zuNeu, zuNeu.v], [false, true, 99], "v:99 wird abgewiesen");
    const passend = Spiel.importPruefen({format: "netzwerk-labor", speicher: {labor: {v: Spiel.VERSION}}});
    erwarte.gleich([passend.ok, passend.v], [true, Spiel.VERSION], "die aktuelle Fassung wird angenommen");
  });
});
