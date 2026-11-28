"use strict";
/* ---------- Daten: OSPFv2 (Architektur § 29) ----------
   Hier liegen die beiden handgeschriebenen OSPF-Aufträge und die Terminal-Hilfe.

   Warum in einer eigenen Datei: Die Tickets betreffen zwei Router und eine Standleitung; sie
   benutzen die bestehende Vorlage „standorte“ (zwei Router, zwei LANs, /30-Strecke) und bauen
   sie im `umbau` auf OSPF um. Der Fehler steckt in der OSPF-Konfiguration, nicht in einem neuen
   Injektor – § 29.6 nennt für die Welle keinen neuen Injektor, die Zähl-Tests bleiben bei 55.

   Training und Wiki-Abschnitt stehen in ihren Eigentümerdateien (src/daten/trainings.js,
   src/daten/wiki.js): „OSPF: Nachbarn, LSDB, SPF“ hängt an der Seite lab.route. */

/* Ein OSPF-Netz aus der Vorlage „standorte“: beide Router, statische Routen zwischen den
   Standorten entfernt, Standard-Route ins Internet bleibt auf R-Zentrale. */
(() => {
  const wildcard = maske => {
    const n = IP.zuZahl(maske);
    return n == null ? "0.0.0.255" : IP.zuText((~n) >>> 0);
  };
  function ospfStandorte(n, rollen, fehler){
    const m = rollen.maske, T = rollen.transfer, A = rollen.netzA, B = rollen.netzB;
    const r1 = n.geraete.r1, r2 = n.geraete.r2;
    if (!r1 || !r2) return;
    const def = (r1.running.routen || []).find(x => x.netz === "0.0.0.0");
    Modell.setzen(n, "r1", "routen", def ? [def] : []);
    Modell.setzen(n, "r2", "routen", []);
    Modell.setzen(n, "r2", "if.Gi0/1.ospf", null);
    Modell.setzen(n, "r1", "ospf", {
      prozess: 1, routerId: "1.1.1.1", passive: [], defaultOriginate: true,
      netze: [{netz: A, wc: wildcard(m), area: 0}, {netz: T, wc: "0.0.0.3", area: 0}],
    });
    const transferArea = fehler === "area" ? 1 : 0;
    Modell.setzen(n, "r2", "ospf", {
      prozess: 1, routerId: "2.2.2.2", passive: fehler === "passive" ? ["Gi0/1"] : [], defaultOriginate: false,
      netze: [{netz: B, wc: wildcard(m), area: 0}, {netz: T, wc: "0.0.0.3", area: transferArea}],
    });
  }

  const T = DATEN.ticketSpec;
  const t = spec => DATEN.tickets.push(T(spec));
  const ziel = {typ: "erreichbar", von: "werkstatt", nach: "srv", proto: "icmp",
    text: "Die Filiale erreicht den Server in der Zentrale"};

  /* ---- 1 · Nachbar bleibt down: passive-interface auf der Standleitung ---- */
  t({id: "autohaus-ospf-01", reihe: 21, kunde: "autohaus", karriere: 4, stufe: "AP2", vorlage: "standorte", vSeed: 61, minuten: 11,
    injektoren: [], skills: ["lab.route", "lab.ping"],
    umbau(n, rollen){ ospfStandorte(n, rollen, "passive"); },
    zieleFn: () => [ziel],
    loesungFn: () => [{geraet: "r2", setzen: {"ospf.passive": []},
      text: "R-Filiale: „passive-interface“ auf der Standleitung entfernen – die Schnittstelle darf Hellos senden und den Nachbarn bilden."}],
    hilfen: {frage: ["Beide Router haben OSPF, die Leitung ist up – und trotzdem bleibt der Nachbar down. Welche Schnittstelle ist in der OSPF-Konfiguration als passiv markiert?"],
      bereich: [{geraet: "r2"}, {geraet: "r1"}],
      konkret: ["Auf R-Filiale steht die Standleitung Gi0/1 unter „passive-interface“. Passiv heißt: Das Netz wird beworben, aber es gehen keine Hellos hinaus und keine Nachbarschaft entsteht."]},
    titel: "Filiale ohne OSPF-Nachbar",
    briefing: "Hallo,\nseit der Umstellung auf OSPF erreicht die Filiale den Server in der Zentrale nicht mehr. Der Dienstleister sagt, an der Leitung sei alles in Ordnung. Bitte sehen Sie nach.\n\nTimo Brenner",
    symptom: "Guten Tag, wir haben die Standleitung zwischen Zentrale und Filiale auf OSPF umgestellt. Seitdem kommt die Werkstatt nicht mehr an die Auftragsdaten in der Zentrale, der Server selbst läuft. Die Leitung ist up, die IP-Adressen stimmen. Ich habe auf beiden Routern „show ip ospf neighbor“ eingegeben, die Liste ist leer.",
    erklaerung: "OSPF bildet Nachbarschaften nur auf Schnittstellen, die nicht passiv sind. Eine passive Schnittstelle wird zwar in die LSDB aufgenommen und beworben, sendet aber keine Hellos und beantwortet keine – der Nachbar bleibt auf Down, es gibt keine OSPF-Routen. Richtig ist „passive-interface“ nur dort, wo kein Router sitzt (Endgeräte-LAN), nicht auf der Router-zu-Router-Strecke.",
    quelle: "RFC 2328 (OSPF Version 2, Hello und Nachbarschaft) · Cisco IOS IP Routing: OSPF Configuration Guide (passive-interface) · Fragen – Netzwerke planen (Routing)",
    lohn: {euro: 120, ruf: 3}});

  /* ---- 2 · Route fehlt: falsche Area auf der Standleitung ---- */
  t({id: "autohaus-ospf-02", reihe: 22, kunde: "autohaus", karriere: 4, stufe: "AP2", vorlage: "standorte", vSeed: 62, minuten: 12,
    injektoren: [], skills: ["lab.route", "lab.ttl"],
    umbau(n, rollen){ ospfStandorte(n, rollen, "area"); },
    zieleFn: () => [ziel],
    loesungFn: (n, rollen) => [{geraet: "r2", setzen: {"ospf.netze": [
        {netz: rollen.netzB, wc: wildcard(rollen.maske), area: 0},
        {netz: rollen.transfer, wc: "0.0.0.3", area: 0}]},
      text: "R-Filiale: die Standleitung in Area 0 legen (statt Area 1)."}],
    hilfen: {frage: ["„show ip ospf neighbor“ bleibt leer, obwohl beide Seiten Hellos senden. Vergleiche die Area der Standleitung auf beiden Routern – OSPF verlangt auf einem Link dieselbe Area."],
      bereich: [{geraet: "r2"}, {geraet: "r1"}],
      konkret: ["Auf R-Filiale steht die Standleitung Gi0/1 in Area 1, die Zentrale erwartet Area 0. Die Hello-Pakete werden mit „Area mismatch“ verworfen; eine Nachbarschaft entsteht nie."]},
    titel: "Filiale verliert den Weg zur Zentrale",
    briefing: "Hallo,\nseit dem Umbau auf OSPF fehlt in der Filiale der Weg zur Zentrale. Die Router sehen sich angeblich, aber es kommt nichts an. Bitte prüfen Sie das.\n\nTimo Brenner",
    symptom: "Guten Tag, wir haben die statischen Einträge zwischen Zentrale und Filiale durch OSPF ersetzt. Die Werkstatt kommt nicht mehr an den Server, und auf dem Filialrouter fehlt die Zeile zum Netz der Zentrale. Die Standleitung ist up, beide Router senden Hellos. Ich habe die Kabel geprüft und beide Router neu gestartet, ohne Erfolg.",
    erklaerung: "OSPF bildet eine Nachbarschaft nur, wenn beide Seiten auf demselben Link dieselbe Area verwenden. Steht eine Seite in Area 1 und die andere in Area 0, werden die Hellos mit „Area mismatch“ verworfen – der Nachbar bleibt down, die LSDB bleibt leer und es entsteht keine OSPF-Route. Die Lösung ist die gleiche Area auf beiden Seiten des Links, nicht eine neue statische Route.",
    quelle: "RFC 2328 (OSPF Version 2, Areas und Hello) · Cisco IOS IP Routing: OSPF Configuration Guide (network … area) · Network – Lernfassung (Routing)",
    lohn: {euro: 130, ruf: 4}});
})();

/* ---------- Terminal-Hilfe: OSPF-Nachbarn prüfen (Architektur § 29.4) ---------- */
if (DATEN.hilfen && Array.isArray(DATEN.hilfen.VORSCHLAEGE)) {
  DATEN.hilfen.VORSCHLAEGE.push(
    {id: "route-ios-ospf-nachbarn", bereich: "route", skills: ["lab.route"], nurTyp: ["router"],
     befehl: "show ip ospf neighbor", syntax: "show ip ospf neighbor",
     erklaerung: "Zeigt die OSPF-Nachbarn mit Zustand: Erst FULL trägt Routen. Bleibt die Liste leer, prüfe Area, passive-interface und die Netzliste.",
     geraet: "ios", modus: ["priv"], ebene: 2, art: "pruefen"});
}
