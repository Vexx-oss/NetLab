"use strict";
/* ---------- Prüfungsmodus 4.0: Ansicht „pruefung40“ ----------
   AP1 (90 min), AP2 (2 × 90 min) und WiSo (60 min) in einer ruhigen Prüfungsansicht.
   Vor der Abgabe werden ausschließlich Aufgabe, Punkte und Eingabefelder gezeigt –
   keine Lösung, kein `soll`, kein `richtig` (die Projektion liefert Spiel.pruefung40).
   Der Timer liest nur Spiel.pruefung40.restMs (dort steckt jetzt()); die Anzeige
   aktualisiert sich sekündlich. Nach Ablauf gibt die Spielschicht selbst ab.
   Angemeldet wird die Ansicht über UI.startHaken; src/ui/app.js bleibt unberührt. */
UI.pruefung40 = (() => {
  const ARTEN = {ap1: "AP1", ap2: "AP2", wiso: "WiSo"};
  let bereich = "ap1";
  let flaeche = null, uhr = null, uebung = null;

  const S = () => Spiel.pruefung40;
  const zeitText = ms => {
    const s = Math.max(0, Math.floor(Number(ms) / 1000));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  };
  const knopf = (text, fn, klasse) => h("button", {type: "button", class: "knopf " + (klasse || "klein"), onclick: fn}, text);
  const zahlText = x => typeof zahlDe === "function" ? zahlDe(x) : String(x);

  function oeffnen(art){
    if (art && ARTEN[art]) bereich = art;
    uebung = null;
    if (UI.app && typeof UI.app.ansicht === "function") UI.app.ansicht("pruefung40");
  }
  function ansicht(c){ flaeche = c; zeichnen(); }
  function wieder(c){ flaeche = c; zeichnen(); }
  function verlassen(){ stop(); flaeche = null; }

  function stop(){ if (uhr) { clearInterval(uhr); uhr = null; } }
  function start(){
    stop();
    uhr = setInterval(() => {
      const s = S().aktiv();
      if (!s) { stop(); return; }
      if (S().zeitPruefen()) { stop(); zeichnen(); return; }
      const el = flaeche && flaeche.querySelector("[data-p40='timer']");
      if (el) el.textContent = zeitText(S().restMs(s));
    }, 1000);
  }

  function zeichnen(){
    if (!flaeche) return;
    const s = S().aktiv();
    if (s) { start(); flaeche.replaceChildren(runner(s)); return; }
    stop();
    if (uebung) { flaeche.replaceChildren(uebungsBlatt(uebung)); return; }
    const letzte = S().letzte();
    flaeche.replaceChildren(letzte ? ergebnisAnsicht(letzte) : auswahl());
  }

  /* ---------- Auswahl ---------- */
  function auswahl(){
    const kopf = h("header", {class: "kr-kopf lern-kopf"},
      h("div", {class: "lern-kopf-text"},
        h("span", {class: "bn-kicker"}, "Prüfungsmodus · IHK"),
        h("h2", {}, "Prüfungen"),
        h("p", {class: "bn-lead lern-kontext"}, "AP1, AP2 und WiSo mit Punkten, Timer und Auswertung. Vor der Abgabe gibt es keine Lösungen."),
        h("div", {class: "lern-kopf-aktionen"},
          Object.entries(ARTEN).map(([id, name]) =>
            h("button", {type: "button", class: "knopf klein" + (bereich === id ? " primaer" : " geist"),
              onclick: () => { bereich = id; zeichnen(); }}, name)))));
    const letzteFuer = art => S().verlauf().filter(v => (S().finde(v.id) || {}).art === (art === "wiso" ? "WiSo" : art === "ap2" ? "AP2" : "AP1")).slice(-1)[0];
    const karteArt = (id, titel, unter, klasse) => {
      const liste = S().liste(id), letzte = letzteFuer(id);
      return h("section", {class: "bn-k " + (klasse || "bn-s3") + " p40-karte"},
        h("span", {class: "bn-kicker"}, ARTEN[id]),
        h("h3", {class: "bn-titel"}, titel),
        h("p", {class: "bn-meta"}, unter + " · " + liste.length + (liste.length === 1 ? " Bogen" : id === "wiso" ? " Sätze" : " Bögen")),
        letzte ? h("p", {class: "bn-meta p40-letzte"}, "Zuletzt " + zahlText(letzte.punkte) + "/" + zahlText(letzte.max) + " · Note " + letzte.note)
               : h("p", {class: "bn-meta p40-letzte"}, "Noch nicht abgelegt"),
        h("div", {class: "p40-karte-fuss"},
          h("button", {type: "button", class: "knopf klein primaer", disabled: !liste.length,
            onclick: () => { if (liste[0]) starten(liste[0].id); }}, letzte ? "Erneut starten" : "Starten"),
          h("button", {type: "button", class: "knopf klein geist", onclick: () => { bereich = id; zeichnen(); }}, "Bögen ansehen")));
    };
    const projekt = h("section", {class: "bn-k bn-s3 p40-karte"},
      h("span", {class: "bn-kicker"}, "Projekt"),
      h("h3", {class: "bn-titel"}, "Projektmappe"),
      h("p", {class: "bn-meta"}, "8 Phasen · Doku, Präsentation, Fachgespräch · 50 % der Note"),
      h("p", {class: "bn-meta p40-letzte"}, "Eigene Mappe mit Rubrik"),
      h("div", {class: "p40-karte-fuss"},
        h("button", {type: "button", class: "knopf klein primaer", onclick: () => UI.app.ansicht("projekt")}, "Öffnen")));
    const ordnung = h("section", {class: "bn-k bn-s12 p40-ordnung"},
      h("span", {class: "bn-kicker"}, "Prüfungsordnung"),
      h("h3", {class: "bn-titel"}, "Was gilt"),
      h("div", {class: "p40-regeln"},
        h("p", {}, h("b", {}, "90 Minuten"), " je Bogen · 100 Punkte · bestanden ab 50"),
        h("p", {}, h("b", {}, "Keine Hilfe"), " · Lösungen erst nach der Abgabe"),
        h("p", {}, h("b", {}, "IHK-Schlüssel"), " 100–92 sehr gut · 91–81 gut · 80–67 befriedigend · 66–50 ausreichend")));
    const liste = S().liste(bereich);
    const eintraege = liste.map(p => {
      const letzte = S().verlauf().filter(v => v.id === p.id).slice(-1)[0];
      return h("div", {class: "bn-zeile"},
        h("div", {},
          h("b", {}, p.titel),
          h("p", {class: "bn-meta"}, (p.aufgaben || []).length + " Aufgaben · " + p.minuten + " Minuten · " + S().punkte(p) + " Punkte" +
            (p.teil ? " · Teil " + p.teil : "")),
          letzte ? h("p", {class: "bn-meta lern-pruefung-verlauf"},
            "Zuletzt: " + zahlText(letzte.punkte) + " / " + zahlText(letzte.max) + " Punkte · Note " + letzte.note) : null),
        knopf(letzte ? "Diesen Bogen erneut" : "Diesen Bogen starten", () => starten(p.id), "klein primaer"));
    });
    const lehre = h("p", {class: "bn-meta"},
      bereich === "ap1" ? "Zwei vollständige AP1-Bögen à 90 Minuten. Jeder Bogen enthält alle fünf Aufgabentypen."
      : bereich === "ap2" ? "Zwei Teile à 90 Minuten: Konzeption/Administration und Analyse/Entwicklung von Netzwerken."
      : "Drei WiSo-Sätze à 60 Minuten mit je 20 Fragen aus sechs Bereichen.");
    return h("div", {class: "kr-seite lern-seite"},
      kopf,
      h("div", {class: "bn-raster lern-raster"},
        karteArt("ap1", "AP1-Prüfung", "90 Minuten · 100 Punkte"),
        karteArt("ap2", "AP2-Prüfung", "Zwei Teile · je 90 Minuten"),
        karteArt("wiso", "WiSo", "60 Minuten · 60 Fragen"),
        projekt,
        ordnung,
        h("section", {class: "bn-k bn-s12", "data-p40": "auswahl"},
          h("header", {class: "lern-kachel-kopf"},
            h("span", {class: "bn-kicker"}, ARTEN[bereich]),
            h("span", {class: "lern-zahl"}, liste.length + (liste.length === 1 ? " Bogen" : " Bögen"))),
          h("h3", {class: "bn-titel"}, ARTEN[bereich] + "-Prüfung"),
          lehre,
          h("div", {class: "kr-aufgaben"}, eintraege))));
  }

  function starten(id){
    const r = S().starten(id);
    if (!r.ok) { UI.toast?.(r.grund, "warn"); return; }
    zeichnen();
  }

  /* ---------- Laufende Prüfung ---------- */
  function runner(s){
    const p = S().finde(s.id);
    if (!p) return h("p", {class: "bn-leer"}, "Diese Prüfung ist nicht mehr vorhanden.");
    const a = S().aufgabeSicht(p.aufgaben[s.seite]);
    const rest = S().restMs(s);
    const f = S().fortschritt(s);
    const kopf = h("header", {class: "kr-kopf lern-kopf"},
      h("div", {class: "lern-kopf-text"},
        h("span", {class: "bn-kicker"}, "Prüfung · " + ARTEN[p.art === "WiSo" ? "wiso" : p.art === "AP2" ? "ap2" : "ap1"]),
        h("h2", {}, p.titel),
        h("p", {class: "bn-lead lern-kontext"}, p.minuten + " Minuten · " + S().punkte(p) + " Punkte · " +
          f.beantwortet + " von " + f.gesamt + " Aufgaben bearbeitet" + (f.markiert ? " · " + f.markiert + " markiert" : ""))),
      h("section", {class: "bn-k lern-reife", "aria-label": "Restzeit"},
        h("span", {class: "bn-kicker"}, "Restzeit"),
        h("p", {class: "lern-reife-wert" + (rest <= 300000 ? " warn" : "")}, h("span", {"data-p40": "timer", "aria-live": "polite"}, zeitText(rest))),
        h("p", {class: "bn-meta lern-reife-hinweis"}, "Keine Hilfe, keine Lösungen vor der Abgabe.")));

    const nav = h("section", {class: "bn-k bn-s7 lern-voll"},
      h("header", {class: "lern-kachel-kopf"},
        h("span", {class: "bn-kicker"}, "Aufgaben"),
        h("span", {class: "lern-zahl"}, (s.seite + 1) + " / " + p.aufgaben.length)),
      h("ol", {class: "kr-aufgaben"}, p.aufgaben.map((x, i) => {
        const beantwortet = S().beantwortet(x), markiert = S().istMarkiert(x.id);
        return h("li", {},
          h("button", {type: "button", class: "knopf klein" + (i === s.seite ? " primaer" : ""),
            onclick: () => { S().seiteSetzen(i); zeichnen(); }},
            (markiert ? "◆ " : "") + (i + 1) + ". " + x.titel + (beantwortet ? " ✓" : "")));
      })));

    const teile = h("section", {class: "bn-k bn-s5 lern-voll", "data-p40": "aufgabe"},
      h("header", {class: "lern-kachel-kopf"},
        h("span", {class: "bn-kicker"}, S().TYPEN[a.typ] || a.typ),
        h("span", {class: "lern-zahl"}, a.punkte + " Punkte")),
      h("h3", {class: "bn-titel"}, (s.seite + 1) + ". " + a.titel),
      h("p", {class: "bn-lead"}, a.aufgabe),
      h("div", {}, a.teilaufgaben.map(t => teilFeld(a.id, t))));

    const fuss = h("div", {class: "sp-knoepfe"},
      knopf(S().istMarkiert(a.id) ? "Markierung lösen" : "Markieren", () => { S().markieren(a.id); zeichnen(); }, "klein geist"),
      knopf("Zurück", () => { S().seiteSetzen(s.seite - 1); zeichnen(); }, "klein geist"),
      knopf("Weiter", () => { S().seiteSetzen(s.seite + 1); zeichnen(); }, "klein geist"),
      knopf("Prüfung abgeben", abgeben, "klein primaer"));

    return h("div", {class: "kr-seite lern-seite"}, kopf,
      h("div", {class: "bn-raster lern-raster"}, nav, teile), fuss);
  }

  function teilFeld(aufgabeId, t){
    const wert = S().antwort(aufgabeId, t.nr);
    const kopf = h("p", {class: "bn-meta"}, "Aufgabe " + t.nr + " · " + t.punkte + " Punkte" + (t.einheit ? " · " + t.einheit : ""));
    let feld = null;
    if (t.art === "auswahl"){
      feld = h("div", {}, (t.optionen || []).map((o, i) =>
        h("label", {class: "bn-zeile"},
          h("input", {type: "radio", name: "p40-" + aufgabeId + "-" + t.nr,
            checked: wert != null && String(wert) === String(i),
            onchange: () => S().antwortSetzen(aufgabeId, t.nr, i)}),
          h("span", {}, " " + o))));
    } else if (t.art === "zahl"){
      feld = h("input", {type: "text", class: "in-eingabe", inputmode: "decimal", spellcheck: "false",
        value: wert == null ? "" : String(wert), "aria-label": "Antwort zu Aufgabe " + t.nr,
        oninput: e => S().antwortSetzen(aufgabeId, t.nr, e.target.value)});
    } else {
      feld = h("textarea", {class: "kl-feld kl-breit", rows: "6", "aria-label": "Antwort zu Aufgabe " + t.nr,
        value: wert == null ? "" : String(wert),
        oninput: e => S().antwortSetzen(aufgabeId, t.nr, e.target.value)});
    }
    return h("div", {class: "bn-zeile"}, kopf, h("p", {class: "bn-lead"}, t.aufgabe), feld);
  }

  function abgeben(){
    const s = S().aktiv();
    if (!s) return;
    const f = S().fortschritt(s);
    const text = "Abgeben? " + f.beantwortet + " von " + f.gesamt + " Aufgaben sind bearbeitet. Danach werden die Lösungen sichtbar.";
    if (typeof window !== "undefined" && typeof window.confirm === "function" && !window.confirm(text)) return;
    const r = S().abgeben();
    if (r) zeichnen();
  }

  /* ---------- Ergebnis ---------- */
  function ergebnisAnsicht(s){
    const r = S().ergebnis() || s.ergebnis;
    const p = S().finde(s.id);
    if (!r || !p) return h("p", {class: "bn-leer"}, "Kein Ergebnis vorhanden.");
    const hinweis = r.offen
      ? h("p", {class: "bn-meta"}, "Vorläufig: " + r.offen + " Textaufgaben sind noch nicht eingeschätzt. Vergleichen Sie mit der Musterantwort und setzen Sie die Kriterien.")
      : h("p", {class: "bn-meta"}, "Alle Aufgaben sind bewertet. Die Punkte je Aufgabe stehen unten.");
    const kopf = h("header", {class: "kr-kopf lern-kopf"},
      h("div", {class: "lern-kopf-text"},
        h("span", {class: "bn-kicker"}, "Ergebnis · " + (p.art === "WiSo" ? "WiSo" : p.art)),
        h("h2", {}, s.auto ? "Zeit abgelaufen – " + p.titel : p.titel),
        h("p", {class: "bn-lead lern-kontext"}, r.punkte + " von " + r.max + " Punkten · " +
          Math.round(r.prozent) + " % · Note " + r.note + " (" + r.noteText + ")" + (r.bestanden ? " · bestanden" : " · nicht bestanden"))),
      h("section", {class: "bn-k lern-reife", "aria-label": "Ergebnis"},
        h("span", {class: "bn-kicker"}, "Note"),
        h("p", {class: "lern-reife-wert" + (r.bestanden ? " ok" : " warn")}, r.note + " · " + r.noteText),
        h("p", {class: "bn-meta lern-reife-hinweis"}, "IHK-Schlüssel: 100–92 sehr gut, 91–81 gut, 80–67 befriedigend, 66–50 ausreichend, 49–30 mangelhaft, 29–0 ungenügend.")));

    const itemZeilen = r.items.map(i => {
      const offen = i.offen ? " · " + i.offen + " offen" : "";
      return h("li", {class: i.anteil >= 1 ? "ok" : "offen"},
        h("span", {}, i.anteil >= 1 ? "✓" : "✗"),
        h("div", {}, h("b", {}, i.titel),
          h("p", {}, i.punkte + " / " + i.max + " Punkte · " + i.bereich + offen)));
    });
    const liste = h("section", {class: "bn-k bn-s7 lern-voll"},
      h("header", {class: "lern-kachel-kopf"},
        h("span", {class: "bn-kicker"}, "Punkte je Aufgabe"),
        h("span", {class: "lern-zahl"}, r.punkte + " / " + r.max)),
      h("ul", {class: "sp-pruefliste"}, itemZeilen));

    const musterZeilen = p.aufgaben.map(a => {
      const punkte = (r.items.find(i => i.id === a.id) || {}).punkte;
      const kriterien = (a.teilaufgaben || []).filter(t => t.art === "text").map(t =>
        h("label", {class: "bn-zeile"},
          h("input", {type: "checkbox", checked: S().selbstErreicht(a.id, t.nr),
            onchange: e => { S().selbstSetzen(a.id, t.nr, e.target.checked); zeichnen(); }}),
          h("span", {}, " Aufgabe " + t.nr + " erfüllt – " + t.kriterium + " (" + t.punkte + " Punkte)")));
      return h("details", {class: "bn-zeile"},
        h("summary", {}, a.titel + " · " + punkte + " / " + a.punkte + " Punkte"),
        h("p", {class: "bn-lead"}, a.loesung),
        kriterien);
    });
    const muster = h("section", {class: "bn-k bn-s8 lern-voll"},
      h("header", {class: "lern-kachel-kopf"},
        h("span", {class: "bn-kicker"}, "Musterantworten"),
        h("span", {class: "lern-zahl"}, "nach der Abgabe")),
      h("p", {class: "bn-meta"}, "Vergleichen Sie Ihre Antwort mit der Musterantwort. Bei Textaufgaben setzen Sie die Kriterien – die Punkte werden sofort neu gerechnet."),
      musterZeilen);

    const schwach = r.schwach && r.schwach.length
      ? h("section", {class: "bn-k bn-s5 lern-voll"},
          h("header", {class: "lern-kachel-kopf"},
            h("span", {class: "bn-kicker"}, "Schwachstellen"),
            h("span", {class: "lern-zahl"}, r.schwach.length + " Bereich" + (r.schwach.length === 1 ? "" : "e"))),
          h("h3", {class: "bn-titel"}, "Schwachstelle üben"),
          h("p", {class: "bn-meta"}, "Übungsblatt mit Musterantworten aus allen Bögen – ohne Prüfungswertung."),
          h("div", {class: "sp-knoepfe"}, r.schwach.map(x =>
            knopf("Üben: " + x.bereich, () => { uebung = x.bereich; zeichnen(); }, "klein geist"))))
      : h("section", {class: "bn-k bn-s5 lern-voll"},
          h("h3", {class: "bn-titel"}, "Keine Schwachstelle"),
          h("p", {class: "bn-meta"}, "Alle Aufgaben sind vollständig bewertet."));

    const fuss = h("div", {class: "sp-knoepfe"},
      knopf("Neue Prüfung wählen", () => { S().schliessen(); uebung = null; zeichnen(); }, "primaer"),
      knopf("Zum Lernstand", () => { if (UI.app && UI.app.ansicht) UI.app.ansicht("lernstand"); }, "geist"));

    return h("div", {class: "kr-seite lern-seite"}, kopf,
      h("div", {class: "bn-raster lern-raster"}, liste, muster, schwach, fuss));
  }

  /* ---------- Schwachstelle üben ---------- */
  function uebungsBlatt(bereichName){
    const liste = S().ueben(bereichName);
    const karten = liste.map((e, i) => {
      const bewertung = (e.aufgabe.bewertung || []).map(b =>
        h("li", {class: "ok"},
          h("span", {}, "✓"),
          h("div", {}, h("b", {}, b.punkte + " Punkte"), h("p", {}, b.kriterium))));
      return h("section", {class: "bn-k bn-s5 lern-voll"},
        h("header", {class: "lern-kachel-kopf"},
          h("span", {class: "bn-kicker"}, e.aufgabe.bereich + " · " + (S().TYPEN[e.aufgabe.typ] || e.aufgabe.typ)),
          h("span", {class: "lern-zahl"}, e.aufgabe.punkte + " Punkte")),
        h("h3", {class: "bn-titel"}, (i + 1) + ". " + e.aufgabe.titel),
        h("p", {class: "bn-meta"}, e.pruefungTitel),
        h("p", {class: "bn-lead"}, e.aufgabe.aufgabe),
        h("h4", {class: "bn-titel"}, "Musterantwort"),
        h("p", {class: "bn-lead"}, e.aufgabe.loesung),
        h("ul", {class: "sp-pruefliste"}, bewertung));
    });
    return h("div", {class: "kr-seite lern-seite"},
      h("header", {class: "kr-kopf lern-kopf"},
        h("div", {class: "lern-kopf-text"},
          h("span", {class: "bn-kicker"}, "Übungsblatt"),
          h("h2", {}, "Schwachstelle: " + bereichName),
          h("p", {class: "bn-lead lern-kontext"}, liste.length + " Aufgabe(n) mit Musterantwort. Dieses Blatt zählt nicht als Prüfung."),
          h("div", {class: "lern-kopf-aktionen"}, knopf("Zurück zum Ergebnis", () => { uebung = null; zeichnen(); }, "klein geist")))),
      h("div", {class: "bn-raster lern-raster"}, karten));
  }

  (UI.startHaken ||= []).push(() => {
    UI.app.registrieren("pruefung40", {titel: "Prüfung 4.0", kurz: "Prüfung", symbol: "urkunde",
      zeigen: ansicht, wieder: ansicht, verlassen});
  });

  return {oeffnen, ansicht, wieder, verlassen, get bereich(){ return bereich; }};
})();
