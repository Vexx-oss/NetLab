"use strict";
/* ---------- Oberfläche: Lehrplan (Fassung 4.0, Architektur § 32) ----------
   Zeigt die 30 Laborfertigkeiten in den FISI-Lernfeldern LF1–12, mit echtem Kompetenzstand.
   Filter nach Jahr und AP. Keine neue Datenform, keine Uhr, keine Lösungen. */
UI.lehrplan = (() => {
  const TEXT = {
    titel: "Lernfelder LF1–12",
    lead: "Die 30 Laborfertigkeiten im KMK-Raster. Die Zuordnung ist didaktisch, nicht amtlich; " +
          "leere Lernfelder sind in 4.0 ehrlich als Lücke markiert.",
  };
  let jahr = 0, ap = "alle";

  const standText = z => z.leer ? "in 4.0 ohne Laborfertigkeit"
    : `${z.geuebt} von ${z.gesamt} geübt · ${z.sicher} sicher · ${z.gemeistert} gemeistert`;

  function karte(karteStand, feld){
    const skills = feld.skills.filter(x => ap === "alle" || (x.skill.ap || "AP1") === ap);
    if (ap !== "alle" && !skills.length) return null;
    const kopf = h("header", {class: "bn-kopf"},
      h("div", {},
        h("span", {class: "bn-kicker"}, `${feld.id} · Jahr ${feld.jahr}`),
        h("h3", {class: "bn-titel"}, feld.titel)),
      h("span", {class: "lp-zahl"}, `${feld.geuebt}/${feld.gesamt}`));
    const bar = h("div", {class: "lp-bar", role: "img", "aria-label": standText(feld)},
      h("span", {class: "lp-bar-fuell", style: {width: Math.round(feld.anteil * 100) + "%"}}));
    const chips = feld.skills.length
      ? h("div", {class: "lp-chips"}, ...fieldChips(skills))
      : h("p", {class: "bn-meta lp-leer"}, "Für dieses Lernfeld gibt es in 4.0 noch keine Laborfertigkeit. " +
          "Inhaltlich geübt wird es über Wiki, Prüfungsfragen und Projekte.");
    return UI.bento.kachel("lp-lf", kopf, bar, h("p", {class: "bn-meta lp-stand"}, standText(feld)), chips);
  }

  function fieldChips(skills){
    return skills.map(x => {
      const z = x.zustand || "nebel", box = x.box || 0;
      const stufe = z === "nebel" ? "?" : z === "offen" ? "offen" : (Spiel.KOMPETENZ_STUFEN[Math.max(0, Math.min(5, box))] || z);
      return h("span", {class: "lp-chip", "data-zustand": z, title: `${x.skill.name} · ${stufe}`},
        h("b", {}, x.skill.id.replace(/^lab\./, "")), h("span", {}, stufe));
    });
  }

  function filterKnopf(text, aktiv, fn){
    return h("button", {type: "button", class: "knopf" + (aktiv ? " knopf-haupt" : ""),
      "aria-pressed": aktiv ? "true" : "false", onclick: fn}, text);
  }

  function ansicht(c){
    if (!c || typeof c.replaceChildren !== "function") return c;
    const karteStand = typeof Spiel !== "undefined" && Spiel.kompetenz ? Spiel.kompetenz.karte() : {regionen: []};
    const s = Spiel.lehrplan.stand(karteStand);
    const emp = Spiel.lehrplan.empfehlung(karteStand);
    const apS = Spiel.lehrplan.apStand(karteStand);
    const jahre = [0, 1, 2, 3];
    const kopf = h("header", {class: "kr-kopf lp-kopf"},
      h("div", {}, h("span", {class: "bn-kicker"}, "Ausbildung · Lehrplan"), h("h2", {}, TEXT.titel)),
      h("p", {class: "bn-lead"}, TEXT.lead));
    const filter = h("div", {class: "lp-filter", role: "group", "aria-label": "Lehrplan filtern"},
      ...jahre.map(j => filterKnopf(j ? "Jahr " + j : "Alle Jahre", jahr === j, () => { jahr = j; ansicht(c); })),
      h("span", {class: "lp-trenner", "aria-hidden": "true"}),
      ...["alle", "AP1", "AP2"].map(a => filterKnopf(a === "alle" ? "Alle AP" : a, ap === a, () => { ap = a; ansicht(c); })));
    const sichtbar = s.lernfelder.filter(f => jahr === 0 || f.jahr === jahr);
    const gefuellt = sichtbar.filter(f => !f.leer);
    const leer = sichtbar.filter(f => f.leer);
    const raster = h("div", {class: "bn-raster lp-raster"}, ...gefuellt.map(f => karte(karteStand, f)).filter(Boolean));
    const luecke = leer.length ? h("section", {class: "bn-k lp-luecke", "aria-label": "Lernfelder ohne Laborfertigkeit"},
      h("span", {class: "bn-kicker"}, "Noch ohne Laborfertigkeit"),
      h("p", {class: "bn-meta"}, leer.map(f => f.id + " – " + f.titel).join(" · ")),
      h("p", {class: "bn-meta"}, "Inhaltlich geübt über Wiki, Prüfungsfragen und Projekte; eine Laborfertigkeit folgt in 5.0.")) : null;
    const summe = h("section", {class: "bn-k lp-summe", "aria-label": "Prüfungsreife"},
      UI.bento.kopf("Überblick", "Prüfungsreife"),
      h("p", {class: "bn-meta"}, `${s.geuebt} von ${s.summe} Laborfertigkeiten geübt. ` +
        `AP1 ${apS.AP1.geuebt}/${apS.AP1.gesamt} · AP2 ${apS.AP2.geuebt}/${apS.AP2.gesamt}.`),
      h("p", {class: "bn-meta"}, s.leer.length ? "Ohne Laborfertigkeit: " + s.leer.join(", ") + "." : "Alle Lernfelder haben Laborfertigkeiten."),
      emp ? h("div", {class: "lp-empfehlung"},
        h("b", {}, "Nächster Schwerpunkt: " + emp.id + " – " + emp.titel),
        h("button", {type: "button", class: "knopf knopf-haupt", onclick: () => UI.app.ansicht("lernstand")}, "Im Lernstand üben")) : null);
    c.replaceChildren(h("div", {class: "kr-seite lp-seite"}, kopf, filter, summe, raster, luecke));
    return c;
  }

  return {ansicht};
})();

(UI.startHaken ||= []).push(() => {
  UI.app.registrieren("lehrplan", {titel: "Lehrplan", symbol: "lernstand",
    zeigen: UI.lehrplan.ansicht, wieder: UI.lehrplan.ansicht});
});
