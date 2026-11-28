"use strict";
/* ---------- Konsole (Konzept § 6, Architektur § 6) ----------
   UI.konsole.oeffnen(container, netz, geraetId, verlauf, {eingabe?, fokus?})
     Terminal für ein Gerät: IOS-ähnlich (Switch, Router, Firewall), Windows-artig (PC) bzw. Linux-artig (Server, NAS – je nach Betriebssystem).
     Rechnen, Parsen und Ändern macht CLI (CLI.eingabe → Modell/Verlauf = eine Quelle der Wahrheit);
     hier nur Anzeige und Bedienung: Ausgabe scrollt, Prompt aus CLI, Verlauf ↑/↓, Tab → CLI.tab,
     „?“ sofort wie IOS, Strg+C/Strg+Z, mehrzeiliges Einfügen, Rückfragen (copy run start, reload) als Dialog.
     Einstieg (Niveau E): Zeile „Vorschlag: …“ aus CLI.vorschlag zum Anklicken.
     eingabe: Befehlsblock aus dem Inspektor („In Konsole übernehmen“); Modus-Befehle werden passend ergänzt.
   UI.konsole.zuruecksetzen(netz, geraetId, text?)  Sitzung neu beginnen (nach Neustart/Strom aus aus der GUI).
   Sitzungen liegen im Speicher je Netz (WeakMap netz → Map geraetId → Sitzung), solange das Netz dasselbe ist. */
UI.konsole = (() => {
  const SITZ = new WeakMap();
  const OFFEN = new Set();               /* sichtbare Terminals (für zuruecksetzen) */
  const KZ = new WeakMap();              /* container → Terminal-Zustand */
  /* Terminal-Hilfe (Baustein B, Vertrag § 4.1): Der Vorschlagsstreifen hängt als K.hilfeEl unter dem
     Schirm, UI.hilfe.aktualisieren wird nach JEDER ausgeführten Zeile gerufen, und der Einstiegs-
     Vorschlag (ko-vorschlag) hat genau eine Quelle: Spiel.hilfe.passend. */
  const MAX_BLOECKE = 800, MAX_VERLAUF = 100;

  const niveau = () => (store.get("einst", {}) || {}).niveau || "E";
  const cli = () => (typeof CLI !== "undefined" && CLI && typeof CLI.eingabe === "function") ? CLI : null;
  /* Bildungsstand (Vertrag § 1/§ 2): Baustein A liefert Spiel.stufe. Fehlt er noch, gilt „azubi" –
     dieselben Zahlen wie in Spiel.hilfe, damit Terminal, Vorschlag und Streifen nie auseinanderlaufen. */
  const STUFE_RUECKFALL = {
    "azubi":      {einstieg: true,  tipps: "alle"},
    "azubi-plus": {einstieg: true,  tipps: "fehler"},
    "geselle":    {einstieg: false, tipps: "fehler"},
    "meister":    {einstieg: false, tipps: "keine"},
  };
  function stufeFeld(frage, rueckfall){
    try {
      const s = typeof Spiel !== "undefined" && Spiel.stufe;
      if (s && typeof s.kann === "function") { const w = s.kann(frage); if (w != null) return w; }
    } catch (e) { /* Baustein A fehlt oder klemmt – Rückfall */ }
    return rueckfall;
  }
  function stufeKennwerte(){
    try {
      const s = typeof Spiel !== "undefined" && Spiel.stufe;
      if (s && typeof s.id === "function") { const id = s.id(); if (id && STUFE_RUECKFALL[id]) return STUFE_RUECKFALL[id]; }
    } catch (e) { /* Rückfall */ }
    return STUFE_RUECKFALL[(store.get("einst", {}) || {}).stufe] || STUFE_RUECKFALL.azubi;
  }
  /* § 2, Zeile „Konsole (CLI): einstieg, Tipps": azubi/azubi-plus mit Einstieg, geselle/meister ohne. */
  function sitzungStufe(){
    const k = stufeKennwerte();
    const tipps = String(stufeFeld("tipps", k.tipps));
    const einstieg = !!stufeFeld("einstieg", k.einstieg) && tipps !== "keine";
    return {einstieg, tipps};
  }

  function sitzungHolen(netz, id, verlauf){
    let m = SITZ.get(netz); if (!m) SITZ.set(netz, m = new Map());
    let S = m.get(id);
    if (!S) m.set(id, S = {id, bloecke: [], hist: [], histPos: null, entwurf: "", sitzung: null, frage: null, verlauf: null});
    if (verlauf) S.verlauf = verlauf;
    const c = cli();
    if (c && !S.sitzung && typeof c.sitzung === "function") {
      const st = sitzungStufe();
      try { S.sitzung = c.sitzung(netz, id, {verlauf: S.verlauf, einstieg: st.einstieg, tipps: st.tipps}); S.fehler = null; }
      catch (e) { console.error("CLI.sitzung", e); S.fehler = String(e && e.message || e); }
    }
    return S;
  }

  function promptText(K){
    const S = K.S;
    if (S.frage != null) return S.frage;
    const c = cli();
    if (c && S.sitzung && typeof c.prompt === "function") { try { return c.prompt(S.sitzung); } catch (e) { console.error(e); } }
    const g = K.netz.geraete[K.id];
    return K.host ? "C:\\>" : `${g ? g.name : "Gerät"}>`;
  }

  /* ---------- Terminal-Hilfe (Baustein B, Vertrag § 4.1) ---------- */
  function hilfeStreifen(K, letzterFehler){
    if (!K || !K.hilfeEl || typeof UI.hilfe === "undefined" || !UI.hilfe || typeof UI.hilfe.aktualisieren !== "function") return;
    try {
      UI.hilfe.aktualisieren(K, {
        letzterFehler: letzterFehler !== undefined ? letzterFehler : K.S.letzterFehler,
        text: K.S.letzteZeile,
        ausfuehren: befehl => {
          if (K.eingabeEl.disabled) return;
          K.eingabeEl.value = K.S.entwurf = "";
          ausfuehren(K, befehl);
          try { if (K.eingabeEl.isConnected) K.eingabeEl.focus({preventScroll: true}); } catch (e) { /* Bedienkomfort */ }
        },
      });
    } catch (e) { console.error("UI.hilfe.aktualisieren", e); }
  }
  function hilfeUndVorschlag(K, letzterFehler){ vorschlag(K, letzterFehler); hilfeStreifen(K, letzterFehler); }

  /* ---------- Aufbau ---------- */
  function oeffnen(container, netz, id, verlauf, opt = {}){
    if (!container || !netz) return;
    const g = netz.geraete[id];
    let K = KZ.get(container);
    if (!K) { K = {container}; KZ.set(container, K); }
    K.netz = netz; K.id = id; K.host = !!(g && Modell.HOST[g.typ]); K.linux = !!(g && Modell.osVon(g) === "linux");
    container.classList.add("ko-huelle");
    container.classList.toggle("ko-host", K.host);   /* Eingabeaufforderung bricht lange Zeilen um wie Windows */
    container.replaceChildren();
    if (!g) { container.append(h("p", {class: "ko-leer"}, "Dieses Gerät gibt es nicht mehr.")); return; }
    K.S = sitzungHolen(netz, id, verlauf || UI.labor?.verlauf || null);

    K.gruppen = []; K.offeneGruppe = null; K.nurFehler = false;
    K.ausgabeEl = h("div", {class: "ko-ausgabe"});
    K.leerEl = h("p", {class: "ko-kein-treffer", hidden: true}, "Keine Zeile passt zum Filter.");
    K.promptEl = h("span", {class: "ko-prompt"});
    K.eingabeEl = h("textarea", {class: "ko-eingabe", rows: "1", spellcheck: "false", autocomplete: "off", autocapitalize: "off",
      "aria-label": K.linux ? "Befehl für das Terminal" : K.host ? "Befehl für die Eingabeaufforderung" : "IOS-Befehl eingeben", wrap: "off"});
    K.notizEl = h("div", {class: "ko-notiz", hidden: true});
    K.schirmEl = h("div", {class: "ko-schirm", role: "log", "aria-label": `Konsole ${g.name}`, tabindex: "-1"},
      K.ausgabeEl, K.leerEl, K.notizEl, h("div", {class: "ko-zeile"}, K.promptEl, K.eingabeEl));
    K.werkzeugeEl = werkzeuge(K);
    K.vorschlagEl = h("div", {class: "ko-vorschlag", hidden: true});
    K.hilfeEl = h("div", {class: "hl-huelle", hidden: true});          /* Streifen: UI.hilfe zeichnet hinein */
    const kopf = h("div", {class: "ko-kopf"},
      h("span", {class: "ko-titel"}, K.linux ? `Terminal · ${g.name}` : K.host ? `Eingabeaufforderung · ${g.name}` : `Konsole · ${g.name}`, h("span", {class: "ko-art"}, K.linux ? "Linux-artig (bash)" : K.host ? "Windows-artig" : "IOS-ähnlich")),
      h("button", {type: "button", class: "ko-knopf", title: "Bildschirm leeren (Verlauf bleibt)", onclick: () => { K.S.bloecke = []; K.ausgabeEl.replaceChildren(); K.gruppen = []; K.offeneGruppe = null; filterAnwenden(K); K.eingabeEl.focus(); }}, "Leeren"));
    container.append(kopf, K.werkzeugeEl, K.schirmEl, K.vorschlagEl, K.hilfeEl, hilfeDetails(K));

    if (K.S.bloecke.length) ausgabeZeichnen(K);
    else begruessung(K, g);

    K.eingabeEl.value = K.S.entwurf || "";
    K.eingabeEl.addEventListener("keydown", e => taste(K, e));
    K.eingabeEl.addEventListener("input", () => { K.S.entwurf = K.eingabeEl.value; K.S.histPos = null; groesse(K); });
    K.eingabeEl.addEventListener("paste", e => einfuegen(K, e));
    K.schirmEl.addEventListener("mouseup", () => {
      const s = window.getSelection && window.getSelection();
      if ((!s || s.isCollapsed) && !K.eingabeEl.disabled) K.eingabeEl.focus({preventScroll: true});
    });

    if (!K.abmelden) K.abmelden = Bus.an("netz-geaendert", () => {
      if (!container.isConnected) { K.abmelden?.(); K.abmelden = null; OFFEN.delete(K); return; }
      zustand(K); hilfeUndVorschlag(K);
    });
    OFFEN.add(K);
    zustand(K);
    if (opt.eingabe) {
      const block = blockVorbereiten(K, String(opt.eingabe));
      K.eingabeEl.value = K.S.entwurf = block;
      K.notizEl.hidden = false;
      K.notizEl.replaceChildren(h("span", {class: "ko-sym", "aria-hidden": "true"}, "↳"),
        (opt.notiz || "Aus dem Inspektor übernommen.") + " ", h("kbd", {}, "Enter"), " führt alle Zeilen aus, ", h("kbd", {}, "Esc"), " verwirft.");
    }
    groesse(K); hilfeUndVorschlag(K); runter(K);
    if (opt.fokus !== false && !K.eingabeEl.disabled) setTimeout(() => { if (K.eingabeEl.isConnected) { K.eingabeEl.focus({preventScroll: true}); const n = K.eingabeEl.value.length; K.eingabeEl.setSelectionRange(n, n); } }, 0);
  }

  function begruessung(K, g){
    if (!cli()) { block(K, "info", "Die Konsole ist in dieser Fassung noch nicht verfügbar."); return; }
    if (K.S.fehler) { block(K, "fehler", "% Die Sitzung ließ sich nicht starten: " + K.S.fehler); return; }
    if (K.host && UI.labor?.fern === K.id) return;          /* Fernwartung: das Sitzungsfenster links sagt schon, wo man ist */
    block(K, "info", K.host
      ? `${K.linux ? "Terminal" : "Eingabeaufforderung"} von ${g.name}.`        /* Beispielbefehle stehen in der Hilfezeile darunter, im Einstieg zusätzlich als Vorschlag */
      : `Konsolenkabel an ${g.name} angeschlossen. Drücke Enter oder tippe einen Befehl.${niveau() === "E" ? " Mit „?“ siehst du jederzeit, was geht." : ""}`);
  }

  /* Gerät an/aus, Prompt (z. B. nach hostname aus der GUI) */
  function zustand(K){
    const g = K.netz.geraete[K.id];
    const aus = !g || !g.an;
    K.eingabeEl.disabled = aus;
    K.container.classList.toggle("ist-aus", aus);
    K.promptEl.textContent = aus ? "" : promptText(K);
    if (aus && !K.ausHinweis) { K.ausHinweis = true; K.offeneGruppe = null; block(K, "info", g ? "Das Gerät ist ausgeschaltet. Schalte es im Inspektor ein (Übersicht)." : "Das Gerät gibt es nicht mehr."); }
    if (!aus) K.ausHinweis = false;
  }

  /* ---------- Werkzeuge über der Ausgabe: suchen, nur Fehler, kopieren, ans Ende ------- */
  function werkzeuge(K){
    K.sucheEl = h("input", {type: "search", class: "ko-suche", placeholder: "Ausgabe durchsuchen …",
      "aria-label": "Ausgabe der Konsole durchsuchen", autocomplete: "off", spellcheck: "false"});
    K.sucheEl.addEventListener("input", () => filterAnwenden(K, null, true));
    K.sucheEl.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;                                       /* Esc im Suchfeld = Filter weg, zurück zur Eingabe */
      e.preventDefault();
      K.sucheEl.value = ""; filterAnwenden(K);
      K.eingabeEl.focus({preventScroll: true});
    });
    const fehlerKnopf = h("button", {type: "button", class: "ko-knopf", "aria-pressed": "false",
      title: "Nur Befehle mit Fehlern zeigen",
      onclick: e => {
        K.nurFehler = !K.nurFehler;
        fehlerKnopf.setAttribute("aria-pressed", String(K.nurFehler));
        filterAnwenden(K);
        if (e.detail) K.eingabeEl.focus({preventScroll: true});   /* Mausklick: weiter tippen wie gewohnt */
      }}, "Nur Fehler");
    K.kopierKnopf = h("button", {type: "button", class: "ko-knopf", title: "Sichtbare Ausgabe kopieren",
      onclick: e => { kopieren(K); if (e.detail) K.eingabeEl.focus({preventScroll: true}); }}, "Kopieren");
    const endeKnopf = h("button", {type: "button", class: "ko-knopf", title: "Zum Ende der Ausgabe springen",
      "aria-label": "Zum Ende der Ausgabe springen", onclick: () => { runter(K); K.eingabeEl.focus({preventScroll: true}); }}, "Ans Ende");
    return h("div", {class: "ko-werkzeuge", role: "group", "aria-label": "Werkzeuge der Konsole"},
      K.sucheEl, fehlerKnopf, K.kopierKnopf, endeKnopf);
  }
  async function kopieren(K){
    const text = K.gruppen.filter(g => !g.hidden).map(g => String(g._text || "").replace(/^\n+|\n+$/g, "")).filter(Boolean).join("\n\n");
    const knopf = K.kopierKnopf;
    if (!text) knopf.textContent = "Nichts zu kopieren";
    else knopf.textContent = (typeof UI.kopieren === "function" && await UI.kopieren(text)) ? "Kopiert ✓" : "Kopieren fehlgeschlagen";
    clearTimeout(K.kopierZeit);
    K.kopierZeit = setTimeout(() => { if (knopf.isConnected) knopf.textContent = "Kopieren"; }, 1600);
  }
  /* Ruhige, einklappbare Hilfezeile (Beispiele/Vorlagen stehen im Dock-Terminal, terminal.js). */
  function hilfeDetails(K){
    const inhalt = [h("kbd", {}, "Enter"), " führt aus · ", h("kbd", {}, "↑"), h("kbd", {}, "↓"), " Verlauf · ",
      h("kbd", {}, "Tab"), " ergänzt"];
    if (K.host) inhalt.push(" · ", h("kbd", {}, "Strg"), "+", h("kbd", {}, "C"), " bricht ab");
    else inhalt.push(" · ", h("kbd", {}, "?"), " zeigt Befehle · ", h("kbd", {}, "Strg"), "+", h("kbd", {}, "Z"), " verlässt die Konfiguration");
    return h("details", {class: "ko-hilfe"},
      h("summary", {class: "ko-hilfe-kopf"}, "So funktioniert’s"),
      h("p", {class: "ko-hilfe-text"}, inhalt));
  }

  /* ---------- Ausgabe: je Befehl eine Gruppe (Kopf = Befehlszeile, darunter die Ausgabe) ------- */
  const SYSLOG = /^\s*%[A-Z0-9_]+-\d-[A-Z0-9_]+:/;
  function blockEl(b){
    if (b.art === "pakete") return h("div", {class: "ko-pakete"}, h("button", {type: "button", class: "ko-pakete-knopf", title: "Die Aufzeichnung dieses Befehls in der Simulation ansehen",
      onclick: () => { UI.labor.zeigeTrace?.(b.trace, {quelle: "terminal", abspielen: false}); UI.labor.simOeffnen?.(); }}, "Pakete ansehen ▸"));
    const el = h("pre", {class: "ko-block " + b.art});
    let vorherZeile = false;
    for (const [i, z] of String(b.text || "").split("\n").entries()) {
      /* „   IPv4-Adresse  . . . . . . : 192.168.1.10“: eigene Zeile, deren Punkte im schmalen Terminal schrumpfen (Design § 20) */
      const p = b.art === "aus" && PUNKTE.exec(z);
      if (p) { el.append(h("span", {class: "ko-pz"}, h("span", {class: "ko-pz-name"}, p[1]), h("span", {class: "ko-pz-punkte", "aria-hidden": "true"}, p[2]), h("span", {class: "ko-pz-wert"}, p[3]))); vorherZeile = true; continue; }
      if (i && !vorherZeile) el.append("\n");
      vorherZeile = false;
      /* %SYS-5-CONFIG_I: … ist eine Protokollmeldung, kein Fehler – eigene, ruhigere Farbe */
      el.append(SYSLOG.test(z) ? h("span", {class: "ko-syslog"}, z) : /^\s*%/.test(z) ? h("span", {class: "ko-fehlerzeile"}, z) : z);
    }
    return el;
  }
  const PUNKTE = /^(\s*[^.:\s][^.:]*?\s?)((?:\. ?){2,})(:.*)$/;
  function textVonBlock(b){
    if (!b) return "";
    if (b.art === "echo") return (b.prompt || "") + b.text;
    if (b.art === "pakete") return "";
    return String(b.text || "");
  }
  function fehlerBlock(b){
    if (!b || b.art === "echo" || b.art === "info" || b.art === "pakete") return false;
    if (b.art === "fehler") return true;
    return String(b.text || "").split("\n").some(z => /^\s*%/.test(z) && !SYSLOG.test(z));
  }
  /* Ein Befehl beginnt eine Gruppe; Hinweise ohne Befehl (Begrüßung, Neustart) stehen in einer ruhigen Systemgruppe. */
  function gruppeNeu(K, b){
    const abschnitt = h("section", {class: "ko-gruppe" + (b ? "" : " ko-gruppe-system")});
    const ausgabe = h("div", {class: "ko-gruppe-ausgabe"});
    abschnitt._ausgabe = ausgabe;
    abschnitt._anzahl = b ? 1 : 0;
    abschnitt._text = b ? textVonBlock(b) : "";
    if (b) {
      abschnitt._status = h("span", {class: "ko-status"}, "ok");
      abschnitt.append(h("details", {class: "ko-gruppe-details", open: true},
        h("summary", {class: "ko-gruppe-kopf", title: "Befehl und Ausgabe ein- oder ausklappen",
          onclick: e => e.stopPropagation(), onmouseup: e => e.stopPropagation()},
          h("span", {class: "ko-chevron", "aria-hidden": "true"}, "▸"),
          h("span", {class: "ko-echo"}, h("span", {class: "ko-echo-prompt"}, b.prompt), b.text),
          abschnitt._status),
        ausgabe));
    } else abschnitt.append(ausgabe);
    return abschnitt;
  }
  function fehlerMarkieren(g){
    if (!g || g.classList.contains("ist-fehler")) return;
    g.classList.add("ist-fehler");
    if (g._status) g._status.textContent = "Fehler";
  }
  function blockAnzeigen(K, b){
    if (b.art === "echo") {
      K.offeneGruppe = gruppeNeu(K, b);
      K.gruppen.push(K.offeneGruppe);
      K.ausgabeEl.append(K.offeneGruppe);
      if (b.fehler) fehlerMarkieren(K.offeneGruppe);
    } else {
      if (!K.offeneGruppe) {
        K.offeneGruppe = gruppeNeu(K, null);
        K.gruppen.push(K.offeneGruppe);
        K.ausgabeEl.append(K.offeneGruppe);
      }
      const el = blockEl(b);
      K.offeneGruppe._ausgabe.append(el);
      K.offeneGruppe._anzahl++;
      K.offeneGruppe._text += "\n" + textVonBlock(b);
      if (fehlerBlock(b)) fehlerMarkieren(K.offeneGruppe);
    }
    if (!K.replay) filterAnwenden(K, K.offeneGruppe);
  }
  function filterAnwenden(K, nur, aufklappen){
    const text = String(K.sucheEl ? K.sucheEl.value : "").trim().toLowerCase();
    for (const g of K.gruppen) {
      if (nur && g !== nur) continue;
      const an = (!K.nurFehler || g.classList.contains("ist-fehler")) && (!text || String(g._text || "").toLowerCase().includes(text));
      g.hidden = !an;
      if (aufklappen && text) { const d = g.querySelector("details"); if (d && an) d.open = true; }   /* Treffer aufklappen, Zugeklapptes bleibt zu */
    }
    if (K.leerEl) K.leerEl.hidden = !(K.gruppen.length && K.gruppen.every(g => g.hidden));
  }
  function ausgabeZeichnen(K){
    K.ausgabeEl.replaceChildren(); K.gruppen = []; K.offeneGruppe = null; K.replay = true;
    for (const b of K.S.bloecke) blockAnzeigen(K, b);
    K.replay = false;
    filterAnwenden(K);
  }
  function block(K, art, text, prompt){
    const b = art === "echo" ? {art, text, prompt} : art === "pakete" ? {art, trace: text} : {art, text: String(text).replace(/\n$/, "")};
    K.S.bloecke.push(b);
    blockAnzeigen(K, b);
    /* Älteste Gruppen fallen weg, solange der Puffer zu groß ist (die Gruppe zählt ihre Blöcke mit). */
    while (K.S.bloecke.length > MAX_BLOECKE && K.gruppen.length > 1) {
      const alt = K.gruppen.shift();
      K.S.bloecke.splice(0, Math.max(0, alt._anzahl || 0));
      alt.remove();
    }
    return b;
  }
  const runter = K => { K.schirmEl.scrollTop = K.schirmEl.scrollHeight; };
  function groesse(K){
    const n = Math.min(10, (K.eingabeEl.value.match(/\n/g) || []).length + 1);
    K.eingabeEl.rows = n;
  }

  /* ---------- Ausführen ---------- */
  function ausfuehren(K, zeile){
    const c = cli(), S = K.S;
    const echo = block(K, "echo", zeile, promptText(K));
    if (!c) { block(K, "info", "Die Konsole ist in dieser Fassung noch nicht verfügbar."); hilfeStreifen(K, null); return; }
    if (!S.sitzung) { sitzungHolen(K.netz, K.id, S.verlauf); if (!S.sitzung) { block(K, "fehler", "% Keine Sitzung: " + (S.fehler || "unbekannter Fehler")); hilfeStreifen(K, null); return; } }
    if (zeile.trim() && S.frage == null && S.hist[S.hist.length - 1] !== zeile) { S.hist.push(zeile); if (S.hist.length > MAX_VERLAUF) S.hist.shift(); }
    S.histPos = null;
    let r;
    try { r = c.eingabe(S.sitzung, zeile); }
    catch (e) { console.error("CLI.eingabe", e); block(K, "fehler", "% Interner Fehler der Konsole: " + (e && e.message || e)); S.frage = null; S.letzterFehler = {fehler: true, befehl: zeile}; hilfeStreifen(K, S.letzterFehler); return; }
    S.frage = null;
    let aus = r && r.ausgabe != null ? String(r.ausgabe) : "";
    /* Rückfrage (z. B. „Destination filename [startup-config]?“): kein Prompt, letzte Zeile ohne Zeilenende */
    if (r && !r.prompt && aus && !/\n$/.test(aus)) {
      const i = aus.lastIndexOf("\n");
      S.frage = aus.slice(i + 1); aus = aus.slice(0, i + 1);
    }
    if (aus.replace(/\n+$/, "")) block(K, "aus", aus);
    if (r && r.fehler) { echo.fehler = true; fehlerMarkieren(K.offeneGruppe); }   /* Status im Gruppenkopf, auch nach Neuöffnen */
    /* Phase C: Paket auf der Fläche abspielen (die Simulation frischt sich nur auf), Link zur Aufzeichnung, Beweis für die Akte */
    if (r && r.trace && UI.labor.netz === K.netz) { try { UI.labor.zeigeTrace(r.trace, {quelle: "terminal", wechseln: false}); } catch (e) { console.error(e); } block(K, "pakete", r.trace); }
    if (r && zeile.trim()) Bus.senden("befehl", {netz: K.netz, id: K.id, befehl: zeile.trim(), ergebnis: r});
    S.letzteZeile = zeile;                                     /* für die Syntax-Brücke */
    S.letzterFehler = (r && r.fehler) ? r : null;              /* geselle sieht den Streifen nur nach Fehlern */
    hilfeStreifen(K, r);                                       /* UI.hilfe.aktualisieren(K, {letzterFehler: r}) – nach JEDER Zeile */
  }
  function ausfuehrenAlles(K, text){
    const zeilen = String(text).replace(/\r/g, "").split("\n");
    if (zeilen.length > 1 && zeilen[zeilen.length - 1] === "") zeilen.pop();
    for (const z of zeilen) ausfuehren(K, z);
    K.eingabeEl.value = K.S.entwurf = "";
    K.notizEl.hidden = true;
    groesse(K); zustand(K); hilfeUndVorschlag(K); runter(K);
  }

  function taste(K, e){
    const el = K.eingabeEl, wert = el.value, S = K.S;
    const strg = e.ctrlKey || e.metaKey;
    if (!(strg && (e.key === "k" || e.key === "K"))) e.stopPropagation();     /* Tasten gehören dem Terminal, nicht dem Editor */
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ausfuehrenAlles(K, wert); return; }
    if (e.key === "ArrowUp" && !wert.slice(0, el.selectionStart).includes("\n")) { e.preventDefault(); blaettern(K, -1); return; }
    if (e.key === "ArrowDown" && !wert.slice(el.selectionEnd).includes("\n")) { e.preventDefault(); blaettern(K, +1); return; }
    if (e.key === "Tab" && !e.shiftKey && wert.trim() && S.frage == null) { e.preventDefault(); ergaenzen(K); return; }
    if (e.key === "?" && !K.host && S.frage == null && !strg) { e.preventDefault(); fragezeichen(K); return; }
    if (strg && (e.key === "c" || e.key === "C") && !e.shiftKey) {
      if (el.selectionStart !== el.selectionEnd) return;                  /* markierten Text kopieren lassen */
      e.preventDefault(); abbrechen(K, "^C"); return;
    }
    if (strg && (e.key === "z" || e.key === "Z") && !K.host && !e.shiftKey) { e.preventDefault(); abbrechen(K, "^Z"); return; }
    if (e.key === "Escape") {
      e.preventDefault();
      if (wert) { el.value = S.entwurf = ""; K.notizEl.hidden = true; groesse(K); }
      else K.schirmEl.focus();
    }
  }
  function blaettern(K, d){
    const S = K.S; if (!S.hist.length) return;
    if (S.histPos == null) { if (d > 0) return; S.entwurfVorVerlauf = K.eingabeEl.value; S.histPos = S.hist.length; }
    S.histPos += d;
    if (S.histPos < 0) S.histPos = 0;
    if (S.histPos >= S.hist.length) { S.histPos = null; K.eingabeEl.value = S.entwurfVorVerlauf || ""; }
    else K.eingabeEl.value = S.hist[S.histPos];
    S.entwurf = K.eingabeEl.value; groesse(K);
    const n = K.eingabeEl.value.length; K.eingabeEl.setSelectionRange(n, n);
  }
  function ergaenzen(K){
    const c = cli(); if (!c || typeof c.tab !== "function" || !K.S.sitzung) return;
    const zeile = K.eingabeEl.value;
    let r; try { r = c.tab(K.S.sitzung, zeile); } catch (e) { console.error(e); return; }
    if (!r) return;
    if (r.zeile != null && r.zeile !== zeile) { K.eingabeEl.value = K.S.entwurf = r.zeile; }
    else if (r.vorschlaege && r.vorschlaege.length > 1) {
      block(K, "echo", zeile, promptText(K));
      block(K, "aus", r.vorschlaege.join("  "));
      runter(K);
    }
    const n = K.eingabeEl.value.length; K.eingabeEl.setSelectionRange(n, n);
  }
  function fragezeichen(K){
    const c = cli(), zeile = K.eingabeEl.value;
    block(K, "echo", zeile + "?", promptText(K));
    if (!c || !K.S.sitzung) { block(K, "info", "Die Konsole ist in dieser Fassung noch nicht verfügbar."); runter(K); return; }
    let r; try { r = c.eingabe(K.S.sitzung, zeile + "?"); } catch (e) { console.error(e); block(K, "fehler", "% Interner Fehler: " + (e && e.message || e)); return; }
    if (r && r.ausgabe) block(K, "aus", r.ausgabe);
    zustand(K); runter(K);                                                 /* Zeile bleibt stehen, wie bei IOS */
  }
  function abbrechen(K, zeichen){
    const S = K.S, zeile = K.eingabeEl.value, p = promptText(K);
    block(K, "echo", zeile + zeichen, p);
    K.eingabeEl.value = S.entwurf = ""; K.notizEl.hidden = true; groesse(K);
    if (S.frage != null) {                                                  /* Rückfrage abgebrochen – auch in der CLI-Sitzung, */
      S.frage = null;                                                       /* sonst schluckt sie die nächste Zeile als Antwort */
      try { const c = cli(); if (c && S.sitzung && typeof c.abbrechen === "function") c.abbrechen(S.sitzung); } catch (e) { console.error(e); }
    }
    else if (/\(config[^)]*\)#\s*$/.test(p) && cli() && S.sitzung) {       /* Strg+C/Strg+Z im Konfig-Modus = end */
      try { const r = cli().eingabe(S.sitzung, "end"); if (r && r.ausgabe) block(K, "aus", r.ausgabe); } catch (e) { console.error(e); }
    }
    zustand(K); hilfeUndVorschlag(K); runter(K);
  }
  function einfuegen(K, e){
    const text = (e.clipboardData || window.clipboardData)?.getData("text") || "";
    if (!/\r?\n/.test(text)) return;
    e.preventDefault();
    const el = K.eingabeEl, vorher = el.value.slice(0, el.selectionStart), nachher = el.value.slice(el.selectionEnd);
    const zeilen = (vorher + text + nachher).replace(/\r/g, "").split("\n");
    const rest = zeilen.pop();                                              /* letzte Zeile ohne Zeilenende bleibt in der Eingabe */
    for (const z of zeilen) ausfuehren(K, z);
    el.value = K.S.entwurf = rest; K.notizEl.hidden = true;
    groesse(K); zustand(K); hilfeUndVorschlag(K); runter(K);
  }

  /* Befehlsblock aus dem Inspektor: nötige Moduswechsel davor, „end“ danach (IOS) */
  function blockVorbereiten(K, code){
    code = code.replace(/\s+$/, "");
    if (K.host) return code;
    const p = promptText(K);
    const konfig = /\(config[^)]*\)#\s*$/.test(p), user = />\s*$/.test(p), priv = !konfig && /#\s*$/.test(p);
    const exec = /^(copy|write|wr|reload|clear|show|sh|ping|traceroute|delete|erase|enable|configure|conf)\b/i.test(code.trim());
    if (exec) return (konfig ? "end\n" : user ? "enable\n" : "") + code;
    return (user ? "enable\nconfigure terminal\n" : priv ? "configure terminal\n" : "") + code + "\nend";
  }

  /* Der Einstiegs-Vorschlag hat EINE Quelle: Spiel.hilfe.passend (Baustein B). Nur wenn dieser
     Baustein fehlt (Testfassung ohne Daten), greift CLI.vorschlag als Rückfall. */
  function vorschlag(K, letzterFehler){
    const c = cli(), el = K.vorschlagEl;
    el.hidden = true; el.replaceChildren();
    if (!c || !K.S.sitzung || K.eingabeEl.disabled) return;
    const S = K.S;
    const ausSpielHilfe = typeof Spiel !== "undefined" && Spiel.hilfe && typeof Spiel.hilfe.passend === "function" &&
      typeof DATEN !== "undefined" && DATEN && DATEN.hilfen;
    let v = null;
    if (ausSpielHilfe) {
      let p = null;
      try {
        p = Spiel.hilfe.passend({netz: K.netz, id: K.id, modus: S.sitzung.modus, verlauf: S.hist,
          letzterFehler: letzterFehler !== undefined ? letzterFehler : S.letzterFehler, max: 1});
      } catch (e) { console.error("Spiel.hilfe.passend", e); }
      if (p && p.length) v = {befehl: p[0].befehl, text: p[0].erklaerung || p[0].warum};
    } else if (typeof c.vorschlag === "function") {
      try { v = c.vorschlag(S.sitzung); } catch (e) { console.error(e); return; }
    }
    if (!v) return;
    const befehl = typeof v === "string" ? v : v.befehl, text = typeof v === "string" ? null : (v.text || v.erklaerung);
    if (!befehl) return;
    el.hidden = false;
    el.append(h("span", {class: "ko-vorschlag-titel"}, "Vorschlag:"),
      h("button", {type: "button", class: "ko-vorschlag-knopf", title: "In die Eingabe übernehmen – Enter führt ihn aus",
        onclick: () => { K.eingabeEl.value = K.S.entwurf = befehl; groesse(K); K.eingabeEl.focus(); const n = befehl.length; K.eingabeEl.setSelectionRange(n, n); }},
        h("code", {}, befehl)),
      text ? h("span", {class: "ko-vorschlag-text"}, text) : null);
  }

  function zuruecksetzen(netz, id, text){
    const S = SITZ.get(netz)?.get(id); if (!S) return;
    S.sitzung = null; S.frage = null; S.histPos = null;
    const nachricht = text || "— Sitzung neu gestartet —";
    S.bloecke.push({art: "info", text: nachricht});
    for (const K of OFFEN) if (K.netz === netz && K.id === id && K.container.isConnected) {
      K.offeneGruppe = null;                       /* eigene Hinweisgruppe, nicht Ausgabe des letzten Befehls */
      blockAnzeigen(K, {art: "info", text: nachricht});
      sitzungHolen(netz, id, S.verlauf);
      zustand(K); hilfeUndVorschlag(K); runter(K);
    }
  }

  return {oeffnen, zuruecksetzen};
})();
