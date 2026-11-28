"use strict";
/* ---------- Terminal im Dock (Plan – Ausbau 1.2, C1; Architektur § 9.5, Präfix tm-) ----------
   UI.terminal.oeffnen(geraetId, {eingabe?, notiz?})  Reiter „Terminal“ im Dock, eine Sitzung je Gerät (Reiterchen oben, × schließt);
     eingabe steht vorbereitet in der Zeile (Enter führt aus), notiz sagt, woher sie kommt
   UI.terminal.schliessen(geraetId)
   Öffnen: Doppelklick auf ein Gerät, Taste T oder C, Rechtsklick „Konsole öffnen“, Knopf im Inspektor-Kopf.
   Die Konsole selbst (Eingabe, Verlauf, Tab, ?) ist UI.konsole; deren Sitzungen leben je Netz weiter, auch wenn der
   Reiter wechselt. Befehle mit Aufzeichnung spielen das Paket auf der Fläche ab und bieten „Pakete ansehen ▸“. */
UI.terminal = (() => {
  const T = {netz: null, sitzungen: [], aktiv: null};
  const OS = {windows: "cmd", linux: "bash", ios: "IOS"};
  const netz = () => UI.labor.netz;
  /* Anfängerhilfe: Vorlagen mit Platzhaltern. Klick füllt die Eingabezeile, führt aber nichts aus –
     der Lernende sieht die Syntax und kann sie vor dem Enter prüfen. */
  const VORLAGEN = {
    windows: [
      {titel: "Adresse ansehen", text: "ipconfig /all", hinweis: "IP, Maske, Gateway und DNS des Rechners"},
      {titel: "Weg prüfen", text: "ping 192.168.1.1", hinweis: "Gateway anpingen – Zahl durch die eigene Gateway-Adresse ersetzen"},
      {titel: "Namen prüfen", text: "nslookup server.local", hinweis: "DNS-Auflösung testen"},
      {titel: "Port prüfen", text: "Test-NetConnection server.local -Port 445", hinweis: "TCP-Port 445 (SMB) testen"},
      {titel: "Route ansehen", text: "route print", hinweis: "Routingtabelle des Rechners"},
    ],
    linux: [
      {titel: "Adresse ansehen", text: "ip -c addr", hinweis: "IP, Maske und Zustand der Schnittstellen"},
      {titel: "Weg prüfen", text: "ping -c 4 192.168.1.1", hinweis: "Gateway anpingen"},
      {titel: "Namen prüfen", text: "dig server.local", hinweis: "DNS-Auflösung testen"},
      {titel: "Port prüfen", text: "ss -tln", hinweis: "offene TCP-Ports auf diesem Rechner"},
      {titel: "Route ansehen", text: "ip route", hinweis: "Routingtabelle des Rechners"},
    ],
    ios: [
      {titel: "Adresse setzen", text: "configure terminal\ninterface Gi0/0\nip address 192.168.1.10 255.255.255.0\nno shutdown\nend", hinweis: "Schnittstelle konfigurieren – Werte anpassen"},
      {titel: "Schnittstellen anzeigen", text: "show ip interface brief", hinweis: "Status und Adressen aller Schnittstellen"},
      {titel: "Routen anzeigen", text: "show ip route", hinweis: "Routingtabelle des Routers"},
      {titel: "VLAN anlegen", text: "configure terminal\nvlan 20\nname Gaeste\nexit\nend", hinweis: "VLAN 20 mit Namen anlegen"},
      {titel: "Trunk konfigurieren", text: "configure terminal\ninterface Gi0/1\nswitchport mode trunk\nswitchport trunk allowed vlan all\nend", hinweis: "Uplink als Trunk"},
    ],
  };
  function abgleichen(){
    const n = netz();
    if (T.netz !== n) { T.netz = n; T.sitzungen = []; T.aktiv = null; }
    if (n) T.sitzungen = T.sitzungen.filter(id => n.geraete[id]);
    if (!T.sitzungen.includes(T.aktiv)) T.aktiv = T.sitzungen[T.sitzungen.length - 1] || null;
  }
  function oeffnen(id, {eingabe, notiz} = {}){
    const n = netz(), g = n && n.geraete[id];
    if (!g || g.typ === "internet") { if (g) UI.toast("Das Internet ist Kulisse und hat keine Konsole.", "info", {dauer: 2600}); return; }
    abgleichen();
    if (!T.sitzungen.includes(id)) T.sitzungen.push(id);
    T.aktiv = id; T.frisch = true;
    UI.labor.terminalOeffnen?.();
    zeichnen({eingabe, notiz, fokus: true});
  }
  function schliessen(id){
    abgleichen();
    T.sitzungen = T.sitzungen.filter(x => x !== id);
    if (T.aktiv === id) T.aktiv = T.sitzungen[T.sitzungen.length - 1] || null;
    if (!T.sitzungen.length) { UI.labor.terminalSchliessen?.(); return; }
    zeichnen({fokus: true});
  }
  function zeichnen({eingabe, notiz, fokus = false} = {}){
    const c = UI.labor.el?.terminal, n = netz();
    if (!c || !n) return;
    abgleichen();
    if (!T.aktiv) { c.replaceChildren(h("p", {class: "tm-leer"}, "Doppelklick auf ein Gerät öffnet hier sein Terminal.")); return; }
    const reiter = h("div", {class: "tm-reiter", role: "tablist", "aria-label": "Terminal-Sitzungen"}, T.sitzungen.map(id => {
      const g = n.geraete[id], an = id === T.aktiv;
      return h("div", {class: "tm-tab" + (an ? " an" : "")},
        h("button", {type: "button", role: "tab", class: "tm-tab-name", "aria-selected": String(an), title: `${g.name} (${OS[Modell.osVon(g)] || ""})`,
          onclick: () => { T.aktiv = id; zeichnen({fokus: true}); }}, g.name, h("small", {class: "tm-os"}, OS[Modell.osVon(g)] || "")),
        h("button", {type: "button", class: "tm-tab-zu", title: "Sitzung schließen", "aria-label": `Sitzung ${g.name} schließen`, onclick: () => schliessen(id)}, "×"));
    }));
    const flaeche = h("div", {class: "tm-flaeche"});
    const os = Modell.osVon(n.geraete[T.aktiv]) || "windows";
    const vorlagen = (VORLAGEN[os] || []).map(v => h("button", {type: "button", class: "tm-vorlage",
      title: v.hinweis, onclick: () => zeichnen({eingabe: v.text, fokus: true})},
      h("b", {}, v.titel), h("small", {}, v.hinweis)));
    const hilfe = h("details", {class: "tm-hilfe", open: true},
      h("summary", {class: "tm-hilfe-kopf"}, UI.symbol("hilfe", 16), " Vorlagen für " + (OS[os] || os)),
      h("div", {class: "tm-vorlagen"}, vorlagen));
    c.replaceChildren(h("div", {class: "tm"}, T.sitzungen.length > 1 ? reiter : null, hilfe, flaeche));   /* Reiterleiste erst ab zwei Sitzungen */
    /* Den aktiven Reiter ins Bild holen. Gemessen von „menu-auditor“ am 06.10.2026
       (720 × 640): der dritte Reiter „PC-Kasse“ lag bei scrollWidth 388 in 249 px
       vollständig außerhalb und war nicht anklickbar. `scrollIntoView({inline:"nearest"})`
       allein genügte nicht — selbst gemessen: bei 1280 × 800 blieb der aktive Reiter
       rechts draußen (x 1146…1270 in einem Scrollfenster bis 1270, Rollbalken 10 px).
       Deshalb den Bildlauf ausdrücklich setzen; `Math.max(0, …)` fängt ab, dass der linke
       Rand vor den Inhalt rutscht (bei zwei Reitern in 239 px passiert: der erste Reiter
       stand auf x 466, also links außerhalb). */
    const aktiverReiter = reiter.querySelector(".tm-tab.an");
    if (aktiverReiter) {
      const links = aktiverReiter.offsetLeft, rechtsKante = links + aktiverReiter.offsetWidth;
      if (links < reiter.scrollLeft) reiter.scrollLeft = Math.max(0, links - 4);
      else if (rechtsKante > reiter.scrollLeft + reiter.clientWidth) reiter.scrollLeft = rechtsKante - reiter.clientWidth + 4;
    }
    UI.konsole.oeffnen(flaeche, n, T.aktiv, UI.labor.verlauf, {fokus, eingabe: eingabe || undefined, notiz});
  }
  Bus.an("labor-geladen", () => { T.netz = null; abgleichen(); });
  return {oeffnen, schliessen, zeichnen, get sitzungen(){ return T.sitzungen.slice(); }, get aktiv(){ return T.aktiv; }};
})();
