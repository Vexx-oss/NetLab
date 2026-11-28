"use strict";
/* ---------- Hub „Heute“: die ruhige Startseite (Design – Spielspaß 2.0, Hebel 4; Architektur § 9.3) ----------
   Datumszeile und Serie · eine Karte mit dem nächsten Auftrag (oben der Kunde) und dem einzigen Hauptknopf (darunter „oder:“ zwei weitere als kleine Zeilen) · drei Kacheln
   (Aufwärmen · Tagesrätsel · Post bzw. Fehlerdex) · nach dem Tagesziel Feierabend mit Bilanz und Ausblick.
   Platzbudget R5: ≤ 40 Wörter, genau ein Hauptknopf. Dazu: Aufwärmen (3 Mini-Karten), Tagesrätsel-Ergebnis
   zum Kopieren, Fehlerdex (Abschnitt im Lernstand) und das Spieltagebuch (Einstellungen, Lernstand). Präfix hb-, dx-. */
UI.hub = (() => {
  let wurzel = null;
  const datumText = () => new Intl.DateTimeFormat("de-DE", {weekday: "long", day: "numeric", month: "long"}).format(new Date());
  const zahl = x => String(Math.round(x * 10) / 10).replace(".", ",");
  const sterneText = s => "★".repeat(Math.floor(s)) + (s % 1 ? "½" : "") + "☆".repeat(Math.max(0, 5 - Math.ceil(s)));

  /* Gemeinsamer Dialog-Rahmen (app.js): Startfokus, Fokusfalle, Esc, Fokus-Rückgabe, inert.
     Der Gestaltungsanker `.sp-overlay`/`.sp-karte` bleibt. */
  function overlay(inhalt, klasse = ""){
    if (typeof UI.app?.dialogRahmen === "function") {
      return UI.app.dialogRahmen(inhalt, {huelleKlasse: "sp-overlay " + klasse, kastenKlasse: "sp-karte"}).zu;
    }
    const o = h("div", {class: "sp-overlay " + klasse, role: "dialog", "aria-modal": "true"}, h("div", {class: "sp-karte"}, inhalt));
    document.body.append(o);
    requestAnimationFrame(() => o.classList.add("da"));
    const esc = e => { if (e.key === "Escape") zu(); };
    const zu = () => { o.classList.remove("da"); setTimeout(() => o.remove(), UI.zeit("dauer")); document.removeEventListener("keydown", esc); };
    document.addEventListener("keydown", esc);
    return zu;
  }

  /* ---------- Lagebild: echte Mini-Topologie (Entwurf „lagebild", SPEC.md) ---------- */
  const TYP_SYM = {internet: "◎", router: "⌂", firewall: "⛨", switch: "⇄", server: "▤", nas: "▥"};
  const typSym = g => TYP_SYM[g.typ] || "▭";
  const schicht = g => g.typ === "internet" ? 0 : (g.typ === "router" || g.typ === "firewall") ? 1 : g.typ === "switch" ? 2 : 3;
  const Y_SCHICHT = [12, 36, 60, 84];        /* Prozent der Panelhöhe */

  /* Kante „oben" nur, wenn beide Ports oben sind (wie editor.js kabelZustand). */
  function kabelStatus(netz, k){
    try {
      const a = Modell.portStatus(netz, k.a.geraet, k.a.port), b = Modell.portStatus(netz, k.b.geraet, k.b.port);
      if (a.status === "oben" && b.status === "oben") return "oben";
      return (a.status === "aus" || b.status === "aus") ? "aus" : "unten";
    } catch (e) { return "unten"; }
  }
  function lagePanel(){
    const titel = "Lagebild" + (UI.ebenen?.aktuell ? " · EBENE " + String(UI.ebenen.aktuell).toUpperCase() : "");
    const netz = UI.labor?.netz;
    if (!netz?.geraete) {
      return h("section", {class: "hb-panel hb-lage hb-lage-leer"},
        h("div", {class: "hb-panel-titel"}, titel),
        h("p", {class: "hb-lage-hinweis"}, "Kein Netz geladen — öffne das Labor oder einen Auftrag."),
        h("button", {type: "button", class: "knopf geist", onclick: () => UI.app.ansicht("labor")}, "Labor öffnen"));
    }
    const geraete = Object.values(netz.geraete);
    const kabel = Array.isArray(netz.kabel) ? netz.kabel : [];
    const nachId = new Map(geraete.map(g => [g.id, g]));
    const schichten = [[], [], [], []];
    for (const g of geraete) schichten[schicht(g)].push(g);

    const pos = new Map();
    const setze = (liste, yProz) => {
      const n = liste.length;
      liste.forEach((g, i) => pos.set(g.id, {x: n === 1 ? 50 : 15 + (70 * i) / (n - 1), y: yProz}));
    };
    setze(schichten[0], Y_SCHICHT[0]);
    setze(schichten[1], Y_SCHICHT[1]);
    setze(schichten[2], Y_SCHICHT[2]);

    /* Hosts unter „ihrem" Switch: Kabel zum Switch suchen; ohne Kabel gleichmäßig verteilen. */
    const hosts = schichten[3];
    const switchIndex = new Map(schichten[2].map((g, i) => [g.id, i]));
    const gruppen = new Map();
    const ohneSwitch = [];
    for (const g of hosts) {
      const k = kabel.find(k => (k.a.geraet === g.id && switchIndex.has(k.b.geraet)) || (k.b.geraet === g.id && switchIndex.has(k.a.geraet)));
      const sw = k ? (k.a.geraet === g.id ? k.b.geraet : k.a.geraet) : null;
      if (sw) { if (!gruppen.has(sw)) gruppen.set(sw, []); gruppen.get(sw).push(g); } else ohneSwitch.push(g);
    }
    const sichtbar = hosts.slice(0, 6);
    const versteckt = hosts.length - sichtbar.length;
    const HOST_SCHRITT = 14;                 /* % der Breite: hält die 32-px-Knoten auch bei 720 px auseinander */
    for (const [swId, liste] of gruppen) {
      const basis = pos.get(swId)?.x ?? 50, n = liste.length;
      liste.forEach((g, i) => { if (sichtbar.includes(g)) pos.set(g.id, {x: Math.max(8, Math.min(92, basis + (i - (n - 1) / 2) * HOST_SCHRITT)), y: Y_SCHICHT[3]}); });
    }
    ohneSwitch.forEach((g, i) => { if (sichtbar.includes(g)) pos.set(g.id, {x: Math.min(92, 12 + i * HOST_SCHRITT), y: Y_SCHICHT[3]}); });

    const kanten = kabel.map(k => ({k, s: kabelStatus(netz, k)})).filter(x => pos.has(x.k.a?.geraet) && pos.has(x.k.b?.geraet));
    const verbunden = kanten.filter(x => x.s === "oben").length;
    const offen = kanten.filter(x => x.s !== "oben").length;
    const mitLink = new Set();
    for (const {k, s} of kanten) if (s === "oben") { mitLink.add(k.a.geraet); mitLink.add(k.b.geraet); }
    const ohneLink = geraete.filter(g => !mitLink.has(g.id)).length;

    const svg = sv("svg", {class: "hb-lage-svg", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true"});
    svg.innerHTML = kanten.map(({k, s}) => {
      const a = pos.get(k.a.geraet), b = pos.get(k.b.geraet);
      const my = (a.y + b.y) / 2;
      const d = Math.abs(a.x - b.x) < 0.5
        ? `M${a.x} ${a.y} V${b.y}`
        : `M${a.x} ${a.y} C${a.x} ${my} ${b.x} ${my} ${b.x} ${b.y}`;
      const klasse = s === "oben" ? "ok" : s === "aus" ? "aus" : "unten";
      return `<path class="hb-kante ${klasse}" d="${d}" fill="none" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`;
    }).join("");

    const chip = g => {
      const p = pos.get(g.id);
      const adr = UI.ebenen.adresse(netz, g);
      const ip = adr?.ip || "";
      return h("button", {type: "button", class: "hb-chip typ-" + g.typ + (mitLink.has(g.id) ? "" : " ohne-link"), style: {"left": p.x + "%", "top": p.y + "%"},
        title: `${g.name}${ip ? " · " + ip : ""} — im Labor zeigen`,
        onclick: () => { UI.app.ansicht("labor"); requestAnimationFrame(() => { try { UI.labor.auswaehlen?.(g.id); UI.labor.zentrieren?.(g.id); } catch (e) { console.error(e); } }); }},
        h("span", {class: "hb-chip-sym", "aria-hidden": "true"}, typSym(g)),
        h("b", {}, String(g.name).replace(/^PC-/i, "")));
    };
    const zaehler = `${geraete.length} Geräte · ${verbunden} verbunden` +
      (ohneLink ? ` · ${ohneLink} ohne Link` : "") + (offen ? ` · ${offen} Link${offen === 1 ? "" : "s"} unten` : "");

    return h("section", {class: "hb-panel hb-lage"},
      h("div", {class: "hb-lage-kopf"},
        h("span", {class: "hb-lage-titel"}, titel),
        h("span", {class: "hb-lage-zaehler" + (offen || ohneLink ? " bad" : " ok")}, zaehler)),
      svg,
      ...geraete.filter(g => pos.has(g.id)).map(chip),
      versteckt > 0 ? h("button", {type: "button", class: "hb-chip hb-chip-mehr", style: {"left": "96%", "top": Y_SCHICHT[3] + "%"},
        title: `${versteckt} weitere Geräte — im Labor zeigen`, onclick: () => UI.app.ansicht("labor")}, "+" + versteckt) : null,
      h("div", {class: "hb-lage-fuss"},
        h("span", {class: "hb-legende"}, h("span", {}, "—— VERBUNDEN"), h("span", {}, "┄ KEIN LINK")),
        h("span", {class: "hb-lage-tipp"}, "Klick auf einen Knoten → Labor")));
  }
  /* ---------- Startseite ---------- */
  function zeigen(c){
    wurzel = c;
    if (!Spiel._st) { c.replaceChildren(); return; }
    const s = Spiel.hub.stand(), n = s.naechster, fa = s.feierabend;
    const w = UI.app.werte || {euro: 0, ruf: 0, stufe: 1, offen: 0};
    const serie = s.serie.tage || 0;
    const tagHeute = Spiel.tag.heute();   /* fällige Wiederholungen, Bereitschaft, Übungen heute */
    const weiterFn = () => { if (n.art === "leer") { const i = Spiel.nachschub(); UI.spiel.status(); if (i) UI.spiel.oeffnen(i.iid); } else UI.spiel.oeffnen(n.iid); };
    const form = (Spiel.FORMEN[n.form] || Spiel.FORMEN.stoerung);
    const euroText = `${zahl(w.euro)} €`, rufText = `${zahl(w.ruf)}`;

    /* Hero: Auftrag (oder Feierabend) wie im Mockup – Kicker, Kunde, grosser Titel, Fliesstext, Chips, Aktionen.
       Das Monogramm rechts oben ist der Bento-Baustein der Leitung (UI.bento); fehlt er, bleibt die Ecke leer. */
    const marke = !fa && n.art !== "leer" && UI.bento?.monogramm && n.kunde
      ? UI.bento.monogramm(n.kunde, {farbe: n.farbe || "--accent", gross: true}) : null;
    const hero = fa
      ? h("section", {class: "hb-hero hb-panel"}, h("div", {class: "hb-kicker"}, "Heute · Feierabend"),
          h("div", {class: "hb-hero-kunde"}, h("h3", {}, UI.symbol("feierabend", 18), " Feierabend")),
          h("h1", {}, "Geschafft für heute"), h("p", {class: "hb-hero-lead"}, fa.ausblick),
          h("div", {class: "hb-hero-meta"}, h("span", {}, `${fa.bilanz.tickets} Aufträge`), h("span", {}, `Ø ${zahl(fa.bilanz.sterne)} ★`), h("span", {}, `+${eur(fa.bilanz.euro)} €`)),
          h("div", {class: "hb-aktionen"},
            h("button", {type: "button", class: "knopf primaer hb-annehmen", onclick: () => UI.modus("leiste")}, "Zur Leiste"),
            h("button", {type: "button", class: "knopf geist", onclick: weiterFn}, "Noch einen Auftrag")))
      : n.art === "leer"
      ? h("section", {class: "hb-hero hb-panel"}, h("div", {class: "hb-kicker"}, "Heute · " + datumText().toUpperCase()),
          h("h1", {}, "Alles erledigt"), h("p", {class: "hb-hero-lead"}, "Kein offener Auftrag im Postfach. Neue Kunden melden sich laufend."),
          h("div", {class: "hb-aktionen"}, h("button", {type: "button", class: "knopf primaer hb-annehmen", onclick: weiterFn}, "Neuen Auftrag holen ▸")))
      : h("section", {class: "hb-hero hb-panel" + (n.klingelt ? " klingelt" : ""), style: {"--k": `var(${n.farbe || "--accent"})`}},
          h("div", {class: "hb-kicker"}, "Auftrag · " + (n.art === "weiter" ? "WEITER" : "EINSTIEG") + " · " + String(n.kunde || "").toUpperCase()),
          h("div", {class: "hb-hero-kunde"}, UI.symbol("auftrag", 16), " " + (n.klingelt ? n.kontakt + " ruft an" : n.kunde)),
          h("h1", {}, n.titel),
          h("p", {class: "hb-hero-lead"}, `${form.titel} · ~${n.minuten} min · ${eur(n.euro)} €`),
          h("div", {class: "hb-hero-meta"},
            h("span", {class: "warn"}, form.titel.toUpperCase()),
            h("span", {}, `~${n.minuten} MIN`),
            h("span", {}, `${eur(n.euro)} €`)),
          h("div", {class: "hb-aktionen"},
            h("button", {type: "button", class: "knopf primaer hb-annehmen", onclick: () => UI.spiel.oeffnen(n.iid)}, n.klingelt ? "Rangehen ▸" : n.art === "weiter" ? "Weiterarbeiten ▸" : "Annehmen ▸"),
            s.weitere.length ? h("button", {type: "button", class: "knopf geist", onclick: () => UI.spiel.oeffnen(s.weitere[0].iid)}, "Anderer Auftrag") : h("button", {type: "button", class: "knopf geist", onclick: () => UI.app.ansicht("postfach")}, "Postfach")),
          marke);

    /* Kennzahlen-Spalte: drei gestapelte Zeilen, nur echte Werte – kein erfundener Verlauf */
    const kennzahl = (farbe, label, wert, einheit) => h("div", {class: "hb-kd", style: {"--c": `var(${farbe})`}},
      h("i"), h("span", {class: "lab"}, label), h("b", {}, wert, einheit ? h("small", {}, einheit) : null));
    const kennzahlen = h("aside", {class: "hb-kenndaten hb-panel"},
      kennzahl("--amber", "KONTO", euroText),
      kennzahl("--iris", "RUF", rufText),
      kennzahl("--accent", "SERIE", String(serie), serie === 1 ? "TAG" : "TAGE"));

    const kachel = (sym, titel, info, fn, fertig) => h("button", {type: "button", class: "hb-zeile" + (fertig ? " fertig" : ""), onclick: fn},
      h("i", {"aria-hidden": "true"}), h("b", {}, titel), h("small", {}, info));
    /* Tagesziel: Ring und drei Zeilen (klickbar) */
    const anteil = Math.min(1, s.tagesziel.erledigt / Math.max(1, s.tagesziel.ziel));
    const ziel = h("section", {class: "hb-panel hb-ziel-karte"},
      h("div", {class: "hb-panel-titel"}, "Tagesziel"),
      h("div", {class: "hb-ziel-inhalt"},
        h("div", {class: "hb-ring", style: {"--anteil": Math.round(anteil * 100) + "%"}}, h("b", {}, `${s.tagesziel.erledigt}/${s.tagesziel.ziel}`)),
        h("div", {class: "hb-ziel-liste"},
          kachel(UI.symbol("kaffee", 22), "Aufwärmen", `${s.aufwaermen.erledigt}/${s.aufwaermen.ziel} Karten`, aufwaermen, s.aufwaermen.erledigt >= s.aufwaermen.ziel),
          kachel(UI.symbol("raetsel", 22), `Tagesrätsel #${s.raetsel.nr}`, s.raetsel.geloest ? "gelöst" : (Spiel.NIVEAU_NAME[s.raetsel.niveau] || s.raetsel.niveau), raetsel, s.raetsel.geloest),
          kachel(UI.symbol("dex", 22), "Fehlerdex", `${s.dex.verstanden}/${s.dex.gesamt}`, dexOeffnen, s.dex.verstanden >= s.dex.gesamt))));

  /* Letzte Sitzung: Zustand von heute als ruhige Zeilen */
    const sitzung = h("section", {class: "hb-panel hb-sitzung"},
      h("div", {class: "hb-panel-titel"}, "Letzte Sitzung"),
      h("div", {class: "hb-sz"}, h("time", {}, "HEUTE"), h("div", {}, h("b", {}, n.art === "leer" ? "Kein offener Auftrag" : `Auftrag: ${n.titel}`), h("small", {}, n.art === "leer" ? "Postfach leer" : n.kunde)), h("em", {}, n.klingelt ? "ANRUF" : "OFFEN")),
      h("div", {class: "hb-sz"}, h("time", {}, "SERIE"), h("div", {}, h("b", {}, `${serie} ${serie === 1 ? "Tag" : "Tage"} in Folge`), h("small", {}, "Tagesziel zählt weiter")), h("em", {title: "freie Urlaubstage diese Woche"}, `${s.serie.frei} frei`)),
      h("div", {class: "hb-sz"}, h("time", {}, "POST"), h("div", {}, h("b", {}, "Postfach"), h("small", {}, `${s.post.ungelesen} ungelesen`)), h("em", {}, String(s.post.ungelesen))));

    /* Klassenraum: Status, zwei Aktionen – der Code hängt in der Kachel (klassenraum.js, B § 4) */
    const klasse = h("section", {class: "hb-panel hb-klasse"},
      h("div", {class: "hb-panel-titel"}, "Klassenraum"),
      h("small", {class: "hb-klasse-hinweis"}, "Kein Server, kein Login – Code mündlich weitergeben."),
      h("div", {class: "hb-klasse-zeile"},
        h("button", {type: "button", class: "knopf", onclick: () => UI.app.ansicht("klassenraum")}, "Klassenraum öffnen"),
        h("button", {type: "button", class: "knopf geist", onclick: () => UI.app.ansicht("mitarbeit")}, "Auftragscode")),
      h("div", {class: "hb-klasse-code"}));

    /* Lagebild: echte Mini-Topologie des geladenen Netzes (Knoten + Kanten mit Linkstatus) */
    const lage = lagePanel();

    /* „Heute dran": echte Werte, die links nicht schon stehen (Wiederholungen, Bereitschaft,
       Übungen) – der Tagesstand selbst steht in Hero, Kennzahlen, Tagesziel und Letzte Sitzung.
       Unten das Wochenziel: es ersetzt die verwaiste Fußzeile und ist der einzige Weg dorthin. */
    const dran = h("section", {class: "hb-panel hb-signal"},
      h("div", {class: "hb-panel-titel"}, "Heute dran"),
      h("div", {class: "hb-stat", style: {"--c": "var(--accent)"}}, h("i"), "WIEDERHOLUNG", h("b", {}, tagHeute.faellig.length ? `${tagHeute.faellig.length} fällig` : "nichts fällig")),
      h("div", {class: "hb-stat", style: {"--c": "var(--iris)"}}, h("i"), "BEREITSCHAFT", h("b", {}, tagHeute.bereitschaft.length ? `${tagHeute.bereitschaft.length} offen` : "nichts offen")),
      h("div", {class: "hb-stat", style: {"--c": "var(--amber)"}}, h("i"), "ÜBUNGEN HEUTE", h("b", {}, tagHeute.heuteUebungen ? String(tagHeute.heuteUebungen) : "keine")),
      h("div", {class: "hb-signal-woche"},
        h("span", {class: "hb-signal-label"}, "Wochenziel"),
        wocheZeile(s.woche)));

    c.replaceChildren(h("div", {class: "hb-seite"},
      h("div", {class: "hb-raster"}, hero, kennzahlen, ziel, sitzung, klasse, lage, dran)));
    klassenraumZeile(c);
  }
  /* Die Klassenraum-Zeile hängt `klassenraum.js` selbst an `.hb-seite` (startEinhaengen, B § 4);
     hier zieht sie in die Klassenraum-Kachel um. Idempotent, weil startEinhaengen eine vorhandene
     Zeile erkennt – auch beim Neuaufbau (Spiel.neu) und auf dem Bus „ansicht". */
  function klassenraumZeile(el){
    const ziel = el.querySelector(".hb-klasse-code");
    if (!ziel || typeof UI.klassenraum?.startEinhaengen !== "function") return false;
    UI.klassenraum.startEinhaengen();
    const zeile = el.querySelector(".kl-start");
    if (!zeile || zeile.parentNode === ziel) return false;
    ziel.append(zeile);
    return true;
  }
  /* Wochenziel (§ 20 F7): frei wählbar aus drei Vorschlägen; ohne Wahl nur ein kleiner Knopf */
  function wocheZeile(w){
    if (!w) return h("button", {type: "button", class: "hb-woche-knopf", onclick: wocheWaehlen}, "Wochenziel wählen");
    return h("button", {type: "button", class: "hb-woche-knopf" + (w.erreicht ? " fertig" : ""), title: w.text + " – ändern", onclick: wocheWaehlen},
      w.erreicht ? `Woche ✓ ${w.text}` : `Woche ${w.ist}/${w.soll} ${w.kurz}`);
  }
  function wocheWaehlen(){
    const jetzt = Spiel.woche.stand();
    const zu = overlay(h("div", {class: "hb-woche"},
      h("h2", {}, "Dein Ziel für diese Woche"),
      h("p", {class: "sp-leise"}, "Eins von dreien – oder keins. Geschafft gibt +1 Ruf; verpasst kostet nichts."),
      h("div", {class: "hb-woche-wahl"}, Spiel.woche.vorschlaege().map(v => h("button", {type: "button", class: "knopf" + (jetzt && jetzt.id === v.id ? " an" : ""),
        onclick: () => { Spiel.woche.waehlen(v.id); zu(); neu(); }}, UI.symbol("ziel", 16), " " + v.text))),
      h("div", {class: "sp-knoepfe"}, h("button", {type: "button", class: "knopf geist", onclick: () => zu()}, "Später"))));
  }
  function neu(){ if (wurzel && wurzel.isConnected && !wurzel.hidden) zeigen(wurzel); }

  /* ---------- Aufwärmen: drei Mini-Karten (Lernmotor: fällige Fertigkeiten zuerst) ---------- */
  function aufwaermen(){
    const ziel = Spiel.HUB.AUFWAERMEN;
    const bereich = h("div", {class: "mk-dialog"}), stand = h("p", {class: "hb-fortschritt"}), fuss = h("div", {class: "sp-knoepfe"});
    let gezaehlt = 0;
    const zeichnen = () => {
      const n = Spiel.hub.stand().aufwaermen.erledigt;
      stand.textContent = n >= ziel ? "Aufgewärmt ✓ – jetzt sitzt der Kopf." : n ? `${n} von ${ziel} geschafft` : `${ziel} kurze Karten, etwa zwei Minuten`;
      fuss.replaceChildren(h("button", {type: "button", class: "knopf" + (n >= ziel ? " primaer" : " geist"), onclick: () => zu()}, n >= ziel ? "Fertig ✓" : "Später"));
    };
    const hoerer = d => { if (!d || !bereich.isConnected) return; gezaehlt++; Spiel.hub.aufgewaermt(); zeichnen(); };
    Bus.an("mini", hoerer);
    const zuOverlay = overlay(h("div", {class: "hb-aufwaermen"}, h("h2", {}, UI.symbol("kaffee", 20), " Aufwärmen"), stand, bereich, fuss));
    const zu = () => { Bus.aus("mini", hoerer); zuOverlay(); neu(); if (gezaehlt) UI.spiel.status(); };
    UI.karriere.miniZeichnen(bereich, {gross: true});
    zeichnen();
  }

  /* ---------- Tagesrätsel ---------- */
  function raetsel(){
    const r = Spiel.raetsel.heute();
    if (r.ergebnis) return raetselErgebnis(r.tag);
    const inst = Spiel.raetsel.starten();
    if (!inst) { UI.toast("Das Rätsel ließ sich heute nicht bauen – morgen gibt es ein neues.", "info"); return; }
    UI.spiel.oeffnen(inst.iid);
  }
  function raetselErgebnis(tag){
    const text = Spiel.raetsel.teilen(tag);
    if (!text) return;
    const zu = overlay(h("div", {class: "hb-raetsel"},
      h("h2", {}, UI.symbol("raetsel", 20), " Tagesrätsel"),
      h("pre", {class: "hb-teilen"}, text),
      h("p", {class: "sp-leise"}, "Alle mit demselben Niveau haben heute dasselbe Netz. Der Text verrät die Ursache nicht."),
      h("div", {class: "sp-knoepfe"},
        h("button", {type: "button", class: "knopf primaer", onclick: () => kopieren(text, "Ergebnis kopiert – einfach einfügen.")}, "Ergebnis kopieren"),
        h("button", {type: "button", class: "knopf geist", onclick: () => zu()}, "Schließen"))));
  }
  async function kopieren(text, ok){
    const r = await UI.kopieren(text);
    UI.toast(r ? ok : "Kopieren ging nicht – markier den Text und kopier ihn selbst.", r ? "ok" : "warn", {id: "kopieren", dauer: 3000});
    return r;
  }

  /* ---------- Fehlerdex (Abschnitt im Lernstand) ---------- */
  function dexOeffnen(){
    UI.app.ansicht("lernstand");
    requestAnimationFrame(() => document.getElementById("dex")?.scrollIntoView({block: "start", behavior: UI.bewegung() === "voll" ? "smooth" : "auto"}));
  }
  function dexAbschnitt(){
    const z = Spiel.dex.zaehlen();
    return h("section", {class: "dx-dex", id: "dex"},
      h("h3", {}, UI.symbol("dex", 18), " Fehlerdex ", h("small", {}, `${z.gesehen} gesehen · ${z.verstanden} verstanden · ${z.gesamt} Fehlerarten`)),
      h("p", {class: "sp-leise"}, "Jede Fehlerart, die du behebst, landet hier – ohne bezahlte Hilfe gelöst gilt sie als verstanden. Eine ganze Gruppe verstanden: Ehrentitel."),
      ...Spiel.dex.gruppen().map(g => h("div", {class: "dx-gruppe" + (g.fertig ? " fertig" : "")},
        h("h4", {}, g.titel, h("small", {}, ` ${g.verstanden}/${g.gesamt}`), g.fertig ? h("span", {class: "dx-titel"}, UI.symbol("trophae", 14), " " + g.ehrentitel) : null),
        h("div", {class: "dx-raster"}, g.eintraege.map(e => e.zustand === "unbekannt"
          ? h("div", {class: "dx-karte unbekannt", title: "Noch nicht begegnet"}, h("span", {class: "dx-sym", "aria-hidden": "true"}, "?"),
              h("span", {class: "dx-text"}, h("b", {}, "Unbekannt"), h("small", {}, `taucht ab Stufe ${e.ab} auf`)))
          : h("button", {type: "button", class: "dx-karte " + e.zustand, onclick: () => dexDetail(e)},
              h("span", {class: "dx-sym", "aria-hidden": "true"}, e.zustand === "verstanden" ? "✓" : "◐"),
              h("span", {class: "dx-text"}, h("b", {}, e.titel), h("small", {}, e.zustand === "verstanden" ? "verstanden" : "gesehen – mit Hilfe gelöst"))))))));
  }
  function dexDetail(e){
    UI.app.dialogOeffnen(e.titel, h("div", {class: "dx-detail"},
      h("p", {class: "dx-symptom"}, e.symptom),
      h("h3", {}, "Woran du es erkennst"), h("ul", {}, e.erkennen.map(t => h("li", {}, t))),
      h("h3", {}, "Was dahintersteckt"), h("p", {}, e.erklaerung),
      h("p", {class: "sp-leise"}, `${e.zustand === "verstanden" ? "Verstanden am " + datumDe(e.verstanden) : "Gesehen am " + datumDe(e.gesehen)} · Quelle: ${e.quelle || "–"}`)), "dialog-dex");
  }

  /* ---------- Spieltagebuch ---------- */
  function tagebuchAbschnitt(el){
    const tb = Spiel.tagebuch.daten();
    el.append(h("div", {class: "einst-zeile"},
      h("div", {class: "einst-text"}, h("strong", {}, "Auswertung kopieren"),
        h("span", {}, `Das Spiel notiert lokal Sitzungen und Aufträge (${tb.length} Einträge). Nichts verlässt den Rechner – außer du kopierst die Auswertung selbst.`)),
      h("div", {class: "einst-steuer"}, h("button", {type: "button", class: "knopf", onclick: () => tagebuchKopieren()}, "Kopieren"))));
  }
  function tagebuchKopieren(){
    const text = Spiel.tagebuch.auswertung();
    kopieren(text, "Auswertung kopiert – einfach in den Chat einfügen.");
    return text;
  }

  /* ---------- Anmeldung ---------- */
  (UI.startHaken ||= []).push(() => {
    UI.app.registrieren("heute", {titel: "Heute", symbol: "heute", zeigen, wieder: zeigen});
    UI.app.einstellungAbschnitt("Spieltagebuch", tagebuchAbschnitt);
  });
  Bus.an("zustand-geaendert", () => { if (UI.app.aktuell === "heute") neu(); });

  return {zeigen, aufwaermen, raetsel, raetselErgebnis, dexOeffnen, dexAbschnitt, dexDetail, tagebuchKopieren, kopieren};
})();
