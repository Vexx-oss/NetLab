"use strict";
/* ---------- Projektmappe 4.0: Ansicht „projekt“ ----------
   Acht Phasen vom Lastenheft bis zum Fachgespräch. Vor dem Abschluss erscheinen nur
   Aufgabe, Punkte und Rubrik – die Musterantworten und die vollständige Vorlage liefert
   die Spielschicht erst nach `abschliessen()`. Danach werden die Kriterien einzeln
   eingeschätzt; die Punkte rechnet Spiel.projekt neu. Angemeldet über UI.startHaken. */
UI.projekt = (() => {
  let flaeche = null;

  const P = () => Spiel.projekt;
  const knopf = (text, fn, klasse) => h("button", {type: "button", class: "knopf " + (klasse || "klein"), onclick: fn}, text);

  function oeffnen(){
    if (UI.app && typeof UI.app.ansicht === "function") UI.app.ansicht("projekt");
  }
  function ansicht(c){ flaeche = c; zeichnen(); }
  function wieder(c){ flaeche = c; zeichnen(); }

  function zeichnen(){
    if (!flaeche) return;
    const s = P().aktiv();
    if (s) { flaeche.replaceChildren(laufend(s)); return; }
    const letzte = P().letzte();
    if (letzte) { flaeche.replaceChildren(ergebnis(letzte)); return; }
    flaeche.replaceChildren(uebersicht());
  }

  function uebersicht(){
    const phasen = P().phasenSicht();
    return h("div", {class: "kr-seite lern-seite"},
      h("header", {class: "kr-kopf lern-kopf"},
        h("div", {class: "lern-kopf-text"},
          h("span", {class: "bn-kicker"}, "Projektmappe · FISI"),
          h("h2", {}, "Projektmappe"),
          h("p", {class: "bn-lead lern-kontext"}, "Lastenheft · Pflichtenheft · Nutzwertanalyse · Kalkulation · Umsetzung · Doku · Präsentation · Fachgespräch"),
          h("div", {class: "lern-kopf-aktionen"},
            knopf("Projektmappe starten", () => { P().starten(); zeichnen(); }, "primaer")))),
      h("div", {class: "bn-raster lern-raster"},
        h("section", {class: "bn-k bn-s8", "data-projekt": "uebersicht"},
          h("header", {class: "lern-kachel-kopf"},
            h("span", {class: "bn-kicker"}, "Rubrik"),
            h("span", {class: "lern-zahl"}, P().gesamtPunkte() + " Punkte")),
          h("h3", {class: "bn-titel"}, "Acht Phasen"),
          h("p", {class: "bn-meta"}, "Jede Phase hat eine Musterantwort und eine Rubrik."),
          h("ol", {class: "kr-aufgaben"}, phasen.map(p =>
            h("li", {}, h("div", {}, h("b", {}, p.titel),
              h("p", {class: "bn-meta"}, p.punkte + " Punkte · " + p.minuten + " Minuten · " + p.artefakt)))))),
        h("section", {class: "bn-k bn-s4 p40-karte"},
          h("span", {class: "bn-kicker"}, "Bestehen"),
          h("h3", {class: "bn-titel"}, "Ab 50 Punkten"),
          h("p", {class: "bn-meta"}, "Doku 25 % · Präsentation und Fachgespräch 25 %. Die Musterantworten erscheinen erst nach dem Abschluss."),
          h("p", {class: "bn-meta p40-letzte"}, "8 Phasen · 100 Punkte · eine Mappe"),
          h("div", {class: "p40-karte-fuss"},
            h("button", {type: "button", class: "knopf klein primaer", onclick: () => { P().starten(); zeichnen(); }}, "Projektmappe starten")))));
  }

  function laufend(s){
    const phasen = P().phasenSicht();
    const i = Math.max(0, Math.min(phasen.length - 1, s.seite));
    const p = phasen[i];
    const f = P().fortschritt();
    const nav = h("section", {class: "bn-k bn-s7 lern-voll"},
      h("header", {class: "lern-kachel-kopf"},
        h("span", {class: "bn-kicker"}, "Phasen"),
        h("span", {class: "lern-zahl"}, (i + 1) + " / " + phasen.length)),
      h("ol", {class: "kr-aufgaben"}, phasen.map((x, j) =>
        h("li", {}, h("button", {type: "button", class: "knopf klein" + (j === i ? " primaer" : ""),
          onclick: () => { P().seiteSetzen(j); zeichnen(); }},
          x.titel + (P().notiz(x.id).trim() ? " ✓" : ""))))));
    const text = P().notiz(p.id);
    const karte = h("section", {class: "bn-k bn-s5 lern-voll", "data-projekt": "phase"},
      h("header", {class: "lern-kachel-kopf"},
        h("span", {class: "bn-kicker"}, p.bereich),
        h("span", {class: "lern-zahl"}, p.punkte + " Punkte")),
      h("h3", {class: "bn-titel"}, p.nr + ". " + p.titel),
      h("p", {class: "bn-meta"}, p.minuten + " Minuten · " + p.artefakt),
      h("p", {class: "bn-lead"}, p.aufgabe),
      h("label", {class: "bn-zeile"}, h("span", {class: "bn-meta"}, "Ihre Notizen und Ihr Entwurf:"),
        h("textarea", {class: "kl-feld kl-breit", rows: "10", "aria-label": "Notizen zu " + p.titel,
          value: text, oninput: e => P().notizSetzen(p.id, e.target.value)})),
      h("p", {class: "bn-meta"}, "Rubrik dieser Phase: " + p.bewertung.map(b => b.punkte + " P. – " + b.kriterium).join(" · ")));
    const fuss = h("div", {class: "sp-knoepfe"},
      knopf("Vorherige", () => { P().seiteSetzen(i - 1); zeichnen(); }, "klein geist"),
      knopf("Weiter", () => { P().seiteSetzen(i + 1); zeichnen(); }, "klein geist"),
      knopf("Projektmappe abschließen", abschliessen, "klein primaer"));
    return h("div", {class: "kr-seite lern-seite"},
      h("header", {class: "kr-kopf lern-kopf"},
        h("div", {class: "lern-kopf-text"},
          h("span", {class: "bn-kicker"}, "Projektmappe · in Arbeit"),
          h("h2", {}, "Projektmappe"),
          h("p", {class: "bn-lead lern-kontext"}, f.notizen + " von " + f.phasen + " Phasen mit Notizen · " + f.erreicht + " von " + f.kriterien + " Kriterien eingeschätzt")),
        h("section", {class: "bn-k lern-reife", "aria-label": "Fortschritt"},
          h("span", {class: "bn-kicker"}, "Stand"),
          h("p", {class: "lern-reife-wert"}, f.notizen + " / " + f.phasen),
          h("p", {class: "bn-meta lern-reife-hinweis"}, "Die Musterantworten erscheinen erst nach dem Abschluss."))),
      h("div", {class: "bn-raster lern-raster"}, nav, karte), fuss);
  }

  function abschliessen(){
    const f = P().fortschritt();
    const text = "Projektmappe abschließen? " + f.notizen + " von " + f.phasen + " Phasen haben Notizen. Danach werden Musterantworten und Rubrik sichtbar.";
    if (typeof window !== "undefined" && typeof window.confirm === "function" && !window.confirm(text)) return;
    P().abschliessen();
    zeichnen();
  }

  function ergebnis(s){
    const r = P().auswertung() || s.ergebnis;
    if (!r) return h("p", {class: "bn-leer"}, "Kein Ergebnis vorhanden.");
    const phasen = P().phasen();
    const details = phasen.map(p => {
      const item = r.phasen.find(x => x.id === p.id) || {punkte: 0, max: p.punkte};
      return h("details", {class: "bn-zeile", open: item.anteil < 0.6},
        h("summary", {}, p.nr + ". " + p.titel + " · " + item.punkte + " / " + item.max + " Punkte"),
        h("h4", {class: "bn-titel"}, "Musterantwort"),
        h("p", {class: "bn-lead"}, p.loesung),
        h("h4", {class: "bn-titel"}, "Rubrik – zutreffendes ankreuzen"),
        p.bewertung.map((b, i) =>
          h("label", {class: "bn-zeile"},
            h("input", {type: "checkbox", checked: P().kriteriumErreicht(p.id, i),
              onchange: e => { P().kriteriumSetzen(p.id, i, e.target.checked); zeichnen(); }}),
            h("span", {}, " " + b.punkte + " Punkte – " + b.kriterium))));
    });
    const vorlage = P().vorlageSicht();
    const vorlageTeil = vorlage ? h("section", {class: "bn-k bn-s7 lern-voll"},
      h("header", {class: "lern-kachel-kopf"},
        h("span", {class: "bn-kicker"}, "Vorlage"),
        h("span", {class: "lern-zahl"}, "vollständig")),
      h("h3", {class: "bn-titel"}, vorlage.titel),
      h("p", {class: "bn-meta"}, vorlage.kontext),
      h("details", {class: "bn-zeile"},
        h("summary", {}, "Vollständige Projektvorlage ansehen"),
        h("p", {class: "bn-lead"}, "Lastenheft: " + vorlage.phasen.lastenheft),
        h("p", {class: "bn-lead"}, "Pflichtenheft: " + vorlage.phasen.pflichtenheft),
        h("p", {class: "bn-lead"}, "Umsetzung: " + vorlage.phasen.umsetzung),
        h("p", {class: "bn-lead"}, "Dokumentation: " + vorlage.phasen.doku),
        h("p", {class: "bn-lead"}, "Nutzwertanalyse: " + vorlage.phasen.nutzwertanalyse.empfehlung),
        h("p", {class: "bn-lead"}, "Kalkulation: netto " + vorlage.phasen.kalkulation.netto + " €, brutto " + vorlage.phasen.kalkulation.brutto + " €. " + vorlage.phasen.kalkulation.angebot),
        h("p", {class: "bn-lead"}, "Präsentation (15 min): " + vorlage.phasen.praesentation.agenda.map(a => a.von + "–" + a.bis + " min " + a.inhalt).join(" · ")),
        h("p", {class: "bn-lead"}, "Fachgespräch (20 min): " + vorlage.phasen.fachgespraech.fragen.map(f => f.frage).join(" · ")))) : null;
    return h("div", {class: "kr-seite lern-seite"},
      h("header", {class: "kr-kopf lern-kopf"},
        h("div", {class: "lern-kopf-text"},
          h("span", {class: "bn-kicker"}, "Projektmappe · Ergebnis"),
          h("h2", {}, "Projektmappe"),
          h("p", {class: "bn-lead lern-kontext"}, r.punkte + " von " + r.max + " Punkten · " + Math.round(r.prozent) + " % · Note " + r.note + " (" + r.noteText + ")" + (r.bestanden ? " · bestanden" : " · nicht bestanden"))),
        h("section", {class: "bn-k lern-reife", "aria-label": "Note"},
          h("span", {class: "bn-kicker"}, "Note"),
          h("p", {class: "lern-reife-wert" + (r.bestanden ? " ok" : " warn")}, r.note + " · " + r.noteText),
          h("p", {class: "bn-meta lern-reife-hinweis"}, "Rubrik: 100 Punkte über acht Phasen; bestanden ab 50."))),
      h("div", {class: "bn-raster lern-raster"},
        h("section", {class: "bn-k bn-s5 lern-voll"},
          h("header", {class: "lern-kachel-kopf"},
            h("span", {class: "bn-kicker"}, "Punkte je Phase"),
            h("span", {class: "lern-zahl"}, r.punkte + " / " + r.max)),
          h("ul", {class: "sp-pruefliste"}, r.phasen.map(x =>
            h("li", {class: x.anteil >= 1 ? "ok" : "offen"}, h("span", {}, x.anteil >= 1 ? "✓" : "✗"),
              h("div", {}, h("b", {}, x.titel), h("p", {}, x.punkte + " / " + x.max + " Punkte")))))),
        h("section", {class: "bn-k bn-s8 lern-voll"},
          h("header", {class: "lern-kachel-kopf"},
            h("span", {class: "bn-kicker"}, "Musterantworten und Rubrik"),
            h("span", {class: "lern-zahl"}, "nach dem Abschluss")),
          h("p", {class: "bn-meta"}, "Setzen Sie die Kriterien, die Ihre Ausarbeitung erfüllt. Die Punkte werden sofort neu gerechnet."),
          details),
        vorlageTeil),
      h("div", {class: "sp-knoepfe"},
        knopf("Neue Projektmappe", () => { P().schliessen(); zeichnen(); }, "primaer"),
        knopf("Zum Lernstand", () => { if (UI.app && UI.app.ansicht) UI.app.ansicht("lernstand"); }, "geist")));
  }

  (UI.startHaken ||= []).push(() => {
    UI.app.registrieren("projekt", {titel: "Projektmappe", kurz: "Projekt", symbol: "akte",
      zeigen: ansicht, wieder: ansicht});
  });

  return {oeffnen, ansicht, wieder};
})();
