"use strict";
/* ---------- Daten: Spanning Tree und EtherChannel (Architektur § 30) ----------
   Drei handgeschriebene Aufträge, die die neue Funktion wirklich auslösen:
   1. Eine Doppelverbindung ohne STP endet im Broadcast-Sturm; STP einzuschalten heilt sie.
   2. Root Guard blockiert den Uplink, weil dahinter eine bessere Wurzel auftaucht.
   3. BPDU Guard schaltet einen PortFast-Uplink ab, an dem ein Switch BPDUs sendet.

   Die Netze bauen auf der Vorlage „standorte“ auf (zwei LANs, zwei Router, zwei Switches).
   Kein neuer Injektor: Die Fälle entstehen im `umbau` des Auftrags, die Zähl-Tests bleiben
   bei 55 Injektoren. Training und Wiki-Abschnitt stehen in ihren Eigentümerdateien
   (src/daten/trainings.js, src/daten/wiki.js). */
(() => {
  const T = DATEN.ticketSpec;
  const t = spec => DATEN.tickets.push(T(spec));

  /* Zusätzliche Leitung zwischen den beiden Switches; freie Ports der Vorlage standorte. */
  const leitung = (n, a, b) => {
    const r = Modell.verbinden(n, {geraet: "sw1", port: a}, {geraet: "sw2", port: b});
    if (r && r.fehler) throw new Error("stp-Leitung: " + r.fehler);
    return r;
  };
  const stpSetzen = (id, prio, modus) => ({geraet: id,
    setzen: {stp: {modus: modus || "rapid-pvst", prioritäten: prio == null ? {} : {"1": prio}}},
    text: `${id === "sw1" ? "SW-Zentrale" : "SW-Filiale"}: Spanning Tree einschalten (${modus || "rapid-pvst"}${prio == null ? "" : `, Priorität ${prio}`}) – damit blockiert der Switch den redundanten Weg, statt Broadcasts im Kreis zu schicken.`});

  /* ---- 1 · Doppelverbindung ohne STP: Broadcast-Sturm ---- */
  t({id: "stp-01", reihe: 23, kunde: "autohaus", karriere: 4, stufe: "AP2", vorlage: "standorte", vSeed: 231, minuten: 9,
    injektoren: [], skills: ["lab.stp", "lab.switch"],
    umbau(n){ leitung(n, "Fa0/3", "Fa0/3"); leitung(n, "Fa0/4", "Fa0/4"); },
    zieleFn: () => [{typ: "erreichbar", von: "verkauf", nach: "srv", proto: "icmp",
      text: "Der Verkauf erreicht den Server in der Zentrale"}],
    loesungFn: () => [stpSetzen("sw1", 4096), stpSetzen("sw2", 8192)],
    hilfen: {frage: ["Zwei Switches, mehrere Kabel dazwischen – und das Netz wird immer langsamer. Wer verhindert, dass Frames im Kreis laufen?"],
      bereich: [{geraet: "sw1"}, {geraet: "sw2"}],
      konkret: ["Zwischen SW-Zentrale und SW-Filiale liegen zwei zusätzliche Leitungen, aber kein Spanning Tree. Ein Broadcast läuft im Kreis, bis die Simulation mit „Broadcast-Sturm“ abbricht. Schalte STP auf beiden Switches ein."]},
    titel: "Das Netz erstickt an zwei Kabeln",
    briefing: "Hallo,\nseit dem Verkabeln im Lager ist unser Netz kaum noch benutzbar. Bitte sehen Sie heute noch nach.\n\nTimo Brenner",
    symptom: "Guten Tag, seit dem Verkabeln im Lager wird unser Netz immer langsamer und fällt zeitweise ganz aus. Ein Kollege hat zwei freie Anschlüsse mit Kabeln verbunden, weil angeblich noch Ports frei waren. Der Server ist erreichbar, aber die Verbindung bricht nach wenigen Sekunden ab. Ohne die Auftragsdaten kann der Verkauf nicht arbeiten.",
    erklaerung: "Zwei Wege zwischen zwei Switches sind ohne Spanning Tree eine Schleife: Broadcasts werden an beiden Enden geflutet, kommen zurück und vervielfachen sich (Broadcast-Sturm). Ethernet-Frames haben keine TTL. STP wählt eine Wurzel und blockiert einen der redundanten Ports; der zweite Weg bleibt als Reserve. Mit „spanning-tree mode rapid-pvst“ auf beiden Switches beruhigt sich das Netz, ohne dass ein Kabel gezogen werden muss.",
    quelle: "IEEE 802.1D · IEEE 802.1w · Cisco Catalyst Software Configuration Guide: Configuring Spanning Tree Protocol",
    lohn: {euro: 180, ruf: 4}});

  /* ---- 2 · Root Guard blockiert den Uplink zur besseren Wurzel ---- */
  t({id: "stp-02", reihe: 24, kunde: "autohaus", karriere: 4, stufe: "AP2", vorlage: "standorte", vSeed: 232, minuten: 10,
    injektoren: [], skills: ["lab.stp", "lab.switch", "lab.link"],
    umbau(n){
      /* Server wandert an die Filiale; die beiden Switches bekommen eine gemeinsame L2-Strecke. */
      const k = Modell.kabelAn(n, "srv", "eth0"); if (k) Modell.trennen(n, k.kabel.id);
      Modell.verbinden(n, {geraet: "srv"}, {geraet: "sw2", port: "Fa0/3"});
      leitung(n, "Fa0/4", "Fa0/4");
      Modell.setzen(n, "sw1", "stp", {modus: "rapid-pvst", prioritäten: {"1": 4096}});
      Modell.setzen(n, "sw2", "stp", {modus: "rapid-pvst", prioritäten: {"1": 8192}});
      Modell.setzen(n, "sw2", "ports.Fa0/4.stp", {rootguard: true});
    },
    zieleFn: () => [{typ: "erreichbar", von: "verkauf", nach: "srv", proto: "icmp",
      text: "Der Verkauf erreicht den Server in der Filiale"}],
    loesungFn: () => [{geraet: "sw2", setzen: {"ports.Fa0/4.stp": null},
      text: "SW-Filiale: Root Guard am Uplink zu SW-Zentrale entfernen – die Zentrale ist die gewollte Wurzel, der Port darf wieder Root-Port sein."}],
    hilfen: {frage: ["Der Server steht jetzt in der Filiale, die Zentrale ist die Wurzel. Warum kommt der Verkauf trotzdem nicht an ihn?"],
      bereich: [{geraet: "sw2", port: "Fa0/4"}, {geraet: "sw1"}],
      konkret: ["Am Uplink von SW-Filiale (Fa0/4) steht Root Guard. Weil die Zentrale die bessere Wurzel anbietet, blockiert der Switch diesen Port (root-inconsistent) – der Server hängt damit ohne Weg zur Zentrale."]},
    titel: "Server in der Filiale nicht erreichbar",
    briefing: "Hallo,\nunser Server steht jetzt in der Filiale und ist von der Zentrale aus nicht mehr zu erreichen. Bitte prüfen Sie das.\n\nTimo Brenner",
    symptom: "Guten Tag, wir haben den Server in die Filiale umgestellt und dort an den Switch angeschlossen. Seitdem erreicht der Verkauf in der Zentrale den Server nicht mehr. Der Server antwortet in der Filiale, die Switches sind über eine neue Leitung verbunden. Ich habe die Kabel geprüft und beide Switches neu gestartet, ohne Erfolg.",
    erklaerung: "Root Guard schützt die gewollte Wurzel: Taucht an einem dafür markierten Port eine bessere Bridge-ID auf, blockiert der Switch den Port (root-inconsistent), statt die neue Wurzel zu übernehmen. Ist der Port aber der einzige Weg zur Zentrale, trennt er genau den Server ab. Richtig ist Root Guard nur an Ports, an denen kein besserer Switch die Wurzel werden darf – hier gehört die Zentrale mit der niedrigeren Priorität zur Wurzel, der Uplink bleibt normal.",
    quelle: "IEEE 802.1D · Cisco Catalyst Software Configuration Guide: Spanning Tree Protocol (Root Guard, PortFast)",
    lohn: {euro: 190, ruf: 4}});

  /* ---- 3 · BPDU Guard schaltet den PortFast-Uplink ab ---- */
  t({id: "stp-03", reihe: 25, kunde: "autohaus", karriere: 4, stufe: "AP2", vorlage: "standorte", vSeed: 233, minuten: 9,
    injektoren: [], skills: ["lab.stp", "lab.switch", "lab.portsec"],
    umbau(n){
      const k = Modell.kabelAn(n, "srv", "eth0"); if (k) Modell.trennen(n, k.kabel.id);
      Modell.verbinden(n, {geraet: "srv"}, {geraet: "sw2", port: "Fa0/3"});
      leitung(n, "Fa0/4", "Fa0/4");
      Modell.setzen(n, "sw1", "stp", {modus: "rapid-pvst", prioritäten: {"1": 4096}});
      Modell.setzen(n, "sw2", "stp", {modus: "rapid-pvst", prioritäten: {"1": 8192}});
      Modell.setzen(n, "sw2", "ports.Fa0/4.stp", {portfast: true, bpduguard: true});
    },
    zieleFn: () => [{typ: "erreichbar", von: "verkauf", nach: "srv", proto: "icmp",
      text: "Der Verkauf erreicht den Server in der Filiale"}],
    loesungFn: () => [
      {aktion: "errdisable", geraet: "sw2", port: "Fa0/4",
       text: "SW-Filiale: den durch BPDU Guard abgeschalteten Port Fa0/4 zurücksetzen (shutdown / no shutdown)."},
      {geraet: "sw2", setzen: {"ports.Fa0/4.stp": null},
       text: "SW-Filiale: BPDU Guard am Uplink entfernen – dort hängt ein Switch, kein Endgerät."}],
    hilfen: {frage: ["Ein Port, der eben noch lief, ist plötzlich „err-disabled“. Was hat den Switch dazu gebracht, ihn abzuschalten?"],
      bereich: [{geraet: "sw2", port: "Fa0/4"}],
      konkret: ["Am Uplink Fa0/4 von SW-Filiale sind PortFast und BPDU Guard aktiv. Die Zentrale schickt dort BPDUs – BPDU Guard hält das für ein fremdes Gerät und schaltet den Port ab."]},
    titel: "Uplink nach Umbau plötzlich abgeschaltet",
    briefing: "Hallo,\nseit der Umstellung in der Filiale ist der Server dort nicht mehr erreichbar, und am Switch leuchtet ein Port nicht mehr. Bitte prüfen Sie das.\n\nTimo Brenner",
    symptom: "Guten Tag, seit wir den Server in die Filiale umgestellt und die Switches neu verbunden haben, ist der Server von der Zentrale aus nicht erreichbar. Am Switch in der Filiale ist der Uplink dunkel, obwohl das Kabel steckt. Der Kollege hat den Port schon einmal ab- und wieder eingeschaltet, kurz darauf war er wieder aus. Die Zentrale selbst kommt ins Internet, nur der Server fehlt.",
    erklaerung: "BPDU Guard ist für Endgeräte-Ports gedacht: Sobald dort eine BPDU ankommt, schaltet IOS den Port ab (err-disabled), damit niemand einen Switch an die Dose steckt. Auf einem Uplink zu einem anderen Switch ist das falsch – die BPDUs sind dort normal. Der Port bleibt aus, bis die Ursache behoben und der Port mit „shutdown“ / „no shutdown“ zurückgesetzt ist. Danach den BPDU Guard am Uplink entfernen.",
    quelle: "IEEE 802.1D · Cisco Catalyst Software Configuration Guide: Spanning Tree Protocol (PortFast, BPDU Guard) · Fragen – Netzwerke planen (Wozu STP?)",
    lohn: {euro: 185, ruf: 4}});
})();

/* ---------- Terminal-Hilfe: Spanning Tree anzeigen (Architektur § 30.4) ---------- */
if (DATEN.hilfen && Array.isArray(DATEN.hilfen.VORSCHLAEGE)) {
  DATEN.hilfen.VORSCHLAEGE.push(
    {id: "link-ios-stp", bereich: "link", skills: ["lab.stp"], nurTyp: ["switch"],
     befehl: "show spanning-tree", syntax: "show spanning-tree",
     erklaerung: "Zeigt je VLAN die Wurzel (Root ID), die eigene Bridge-ID und jeden Port mit Rolle (Root/Desg/Altn) und Zustand (FWD/BLK). Blockierte Ports verhindern die Schleife.",
     geraet: "ios", modus: ["priv"], ebene: 2, art: "pruefen", vorrang: 1});
}
