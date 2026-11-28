"use strict";
/* ---------- WLAN-Lite: zwei Handtickets und eine Terminal-Hilfe (Architektur § 33) ----------
   Die Funkstrecke ist ein Kabel notebook.wlan0 ↔ ap.wlan0; der AP taggt die SSID auf ihren Trunk.
   Beide Tickets bauen ihr Netz aus der Praxis-Vorlage (drei VLANs, Router-on-a-Stick, Gäste-ACL)
   und ergänzen Access Point + Notebook im `umbau`. Kein neuer Injektor: der Fehler steckt in der
   WLAN-Konfiguration selbst (falsche PSK bzw. falsches VLAN der Gast-SSID).
   Stil: docs/entwicklung/Stilfaden – Auftragstexte.md (Symptom 180–420 Zeichen, 2–4 Sätze,
   keine Ursachenwörter). Keine neue Datenform. */
(() => {
  const T = DATEN.ticketSpec;
  const t = spec => DATEN.tickets.push(T(spec));
  const m = "255.255.255.0";

  /* Ein Empfangs-AP am Switch (Trunk) und ein Notebook an seiner Funkseite.
     o.gast = zusätzliche SSID „Gast“; o.gastVlan = ihr VLAN (Fehlerfall: das Firmen-VLAN).
     o.dhcp = Router verteilt Adressen für Firmen- und Gastnetz. */
  function wlanBauen(n, rollen, o = {}){
    const {verwaltung: v1, gaeste: v3} = rollen.vlans;
    const net = v => `192.168.${v}.`;
    const srv = net(v1) + "5";
    Modell.geraet(n, "ap", {id: "ap1", name: "AP-Empfang", x: 700, y: 330});
    Modell.geraet(n, "notebook", {id: "nb1", name: "Notebook", skin: "laptop", x: 620, y: 520});
    Modell.verbinden(n, {geraet: "ap1", port: "wlan0"}, {geraet: "nb1", port: "wlan0"});
    Modell.verbinden(n, {geraet: "ap1", port: "Gi0/0"}, {geraet: "sw1", port: "Fa0/5"});
    Modell.setzen(n, "sw1", "ports.Fa0/5", {modus: "trunk", accessVlan: 1, trunkErlaubt: "all", nativeVlan: 1,
      shutdown: false, beschreibung: "Uplink AP Empfang", portSecurity: null});
    const ssids = [{name: "Firma", vlan: v1, security: "wpa2-psk", psk: "empfang-2026"}];
    if (o.gast) ssids.push({name: "Gast", vlan: o.gastVlan == null ? v3 : o.gastVlan, security: "wpa2-psk", psk: "gast-2026"});
    Modell.setzen(n, "ap1", "wlan", {uplink: "Gi0/0", ssids});
    if (o.dhcp) Modell.setzen(n, "r1", "dhcp", {an: true, ausgeschlossen: [], pools: [
      {name: "FIRMA", netz: net(v1) + "0", maske: m, gw: net(v1) + "1", dns: srv, start: net(v1) + "100", anzahl: 40},
      {name: "GAST", netz: net(v3) + "0", maske: m, gw: net(v3) + "1", dns: "198.51.100.53", start: net(v3) + "100", anzahl: 20},
    ]});
    return {v1, v3, net, srv};
  }

  /* ===== WLAN-Lite (lab.wlan, AP1, Karriere-Stufe 5): Laptop verbindet nicht – PSK ===== */
  t({id: "wlan-03", reihe: 14, kunde: "mittelstand", karriere: 5, stufe: "AP1", vorlage: "praxis", vSeed: 85, minuten: 7,
    injektoren: [], skills: ["lab.wlan", "lab.vlan"],
    umbau(n, rollen){
      const b = wlanBauen(n, rollen);
      Modell.setzen(n, "nb1", "wlan", {ssid: "Firma", psk: "empfang-2025"});
      Modell.setzen(n, "nb1", "if.wlan0", {an: true, dhcp: false, ip: b.net(b.v1) + "60", maske: m,
        gw: b.net(b.v1) + "1", dns: b.srv, ip6: [], ip6auto: false});
    },
    ziele: [{typ: "erreichbar", von: "nb1", nach: "srv", proto: "tcp", port: 445,
      text: "Das Empfangs-Notebook öffnet die Patientenakten auf dem Server"}],
    loesungFn(){
      return [{geraet: "nb1", setzen: {"wlan.psk": "empfang-2026"},
        text: "PSK im Notebook auf das Passwort der SSID „Firma“ setzen."}];
    },
    hilfen: {frage: ["Das Notebook sieht das WLAN, kommt aber nicht hinein. Welche zwei Angaben müssen auf beiden Seiten zusammenpassen?"],
      bereich: [{geraet: "nb1"}, {geraet: "ap1"}],
      konkret: ["Vergleiche im Inspektor die SSID und die PSK des Notebooks mit den SSIDs des Access Points. Erst wenn beide gleich sind, steht die Funkstrecke."]},
    titel: "Das Empfangs-Notebook kommt nicht ins WLAN",
    briefing: "Hallo,\nunser neues Notebook im Empfang findet das Firmen-WLAN, kommt aber nicht hinein. Bitte heute nachsehen – die Kollegin braucht die Akten.\n\nDr. Ines Kessler",
    symptom: "Guten Tag, seit gestern steht im Empfang ein neues Notebook. Es zeigt unser Firmen-WLAN in der Liste an, verlangt auch ein Passwort, verbindet sich aber nicht. Das alte Gerät lief an derselben Stelle ohne Probleme, und den Rechner haben wir schon neu gestartet. Die Kollegin kommt so nicht an die Patientenakten.",
    erklaerung: "Die Assoziation braucht auf beiden Seiten dieselbe SSID und dieselbe PSK. Das Notebook kennt den Netznamen, die PSK passt aber nicht zu der des Access Points – deshalb bleibt der Funklink unten (WLAN_AUTH), und ohne Link geht kein DHCP, kein ARP und kein Ping. Das ist Schicht 2, lange bevor eine IP-Adresse ins Spiel kommt.",
    quelle: "IEEE 802.11 (WLAN, Assoziation) · IEEE 802.11i (WPA2-PSK)",
    lohn: {euro: 145, ruf: 3}});

  /* ===== WLAN-Lite (lab.wlan, AP2, Karriere-Stufe 5): Gast-WLAN landet im Firmennetz – VLAN ===== */
  t({id: "wlan-04", reihe: 15, kunde: "mittelstand", karriere: 5, stufe: "AP2", vorlage: "praxis", vSeed: 86, minuten: 8,
    injektoren: [], skills: ["lab.wlan", "lab.vlan", "lab.trunk"],
    umbau(n, rollen){
      /* Fehler: Die Gast-SSID zeigt auf das Firmen-VLAN statt auf das Gäste-VLAN. */
      const b = wlanBauen(n, rollen, {gast: true, gastVlan: rollen.vlans.verwaltung, dhcp: true});
      Modell.setzen(n, "nb1", "wlan", {ssid: "Gast", psk: "gast-2026"});
      Modell.setzen(n, "nb1", "if.wlan0", {an: true, dhcp: true, ip: "", maske: "", gw: "", dns: "", ip6: [], ip6auto: false});
      void b;
    },
    alleZiele: true,
    ziele: [
      {typ: "blockiert", von: "nb1", nach: "srv", proto: "tcp", port: 445,
        text: "Der Gast-Laptop kommt NICHT an die Patientenakten"},
      {typ: "erreichbar", von: "nb1", nach: "198.51.100.10", proto: "http",
        text: "Der Gast-Laptop kommt ins Internet"},
    ],
    loesungFn(n, rollen){
      return [
        {geraet: "ap1", setzen: {"wlan.ssids.1.vlan": rollen.vlans.gaeste},
          text: "Gast-SSID dem Gäste-VLAN zuordnen, damit ihre Frames getaggt dort landen."},
        {geraet: "nb1", setzen: {"if.wlan0.dhcp": false}, nurLesen: true, text: "Alte Lease verwerfen (DHCP kurz aus)."},
        {geraet: "nb1", setzen: {"if.wlan0.dhcp": true}, nurLesen: true, text: "Adresse neu per DHCP holen – jetzt aus dem Gästenetz."},
      ];
    },
    hilfen: {frage: ["Das Gast-WLAN funktioniert – aber wo landet ein Gast? Verfolge die SSID bis zu ihrem VLAN und vergleiche es mit dem Firmennetz."],
      bereich: [{geraet: "ap1"}, {geraet: "sw1"}],
      konkret: ["Im Inspektor des Access Points steht bei jeder SSID ein VLAN. Die Gast-SSID muss ein eigenes VLAN haben; nur dann greift die Gäste-Regel am Router."]},
    titel: "Gast-WLAN kommt an die Firmendaten",
    briefing: "Hallo,\nunser Gäste-WLAN ist eingerichtet, aber ein Gast kam gestern an eine Freigabe im Firmennetz. Bitte sofort prüfen – die Geschäftsführung fragt.\n\nDr. Ines Kessler",
    symptom: "Guten Tag, wir haben im Empfang ein Gäste-WLAN eingerichtet. Ein Besucher hat sich gestern damit verbunden und konnte danach eine Freigabe auf unserem Server öffnen, die nur für Mitarbeiter gedacht ist. Ich habe den Gast-Laptop neu gestartet und die Einstellungen am Access Point angesehen, ohne Erfolg. Seitdem bleibt die Arbeit liegen, wir brauchen eine verlässliche Trennung.",
    erklaerung: "Eine SSID gehört zu genau einem VLAN. Steht die Gast-SSID im Firmen-VLAN, bekommen Gäste Adressen aus dem Firmennetz – die Gäste-Regel am Router greift nie, weil der Verkehr das Gäste-Subinterface gar nicht passiert. Erst mit eigenem VLAN, eigenem Adressbereich und der Regel am Gäste-Gateway bleiben Firmendaten unerreichbar, während das Internet offen bleibt.",
    quelle: "IEEE 802.1Q (VLAN-Tagging) · IEEE 802.11 (WLAN) · BSI IT-Grundschutz-Kompendium, NET.2.1 WLAN-Betrieb",
    lohn: {euro: 175, ruf: 4}});

  /* Lehrtexte zu den drei WLAN-Gründen (Architektur § 33.3). Sie stehen hier, weil die WLAN-Welle
     die Datei daten/lehrtexte.js nicht anfassen darf; die Form ist dieselbe wie dort. */
  Object.assign(DATEN.lehrtexte, {
    WLAN_SSID: {
      titel: "WLAN-SSID nicht gefunden", skill: "lab.wlan",
      E: "Das Notebook sucht ein Funknetz mit einem Namen, den dieser Access Point nicht anbietet. Der Link bleibt unten, bevor überhaupt eine Anmeldung oder eine IP-Adresse ins Spiel kommt. Prüf auf beiden Seiten denselben Namen: Groß- und Kleinschreibung zählen, ein zusätzliches Leerzeichen auch.",
      AP1: "Die SSID ist der Netzname der Funkzelle. Client und AP müssen exakt dieselbe SSID verwenden; sonst kommt keine Assoziation zustande (Grund WLAN_SSID).",
      AP2: "Windows: „Netzwerk nicht verfügbar“ / SSID fehlt in der Liste · AP: SSID-Liste im WLAN-Reiter · beide Seiten vergleichen",
      quelle: "IEEE 802.11 (WLAN, SSID/Assoziation) · BSI IT-Grundschutz-Kompendium, NET.2.1 WLAN-Betrieb",
    },
    WLAN_AUTH: {
      titel: "WLAN-Anmeldung fehlgeschlagen", skill: "lab.wlan",
      E: "Die SSID ist bekannt, aber die PSK passt nicht zu der des Access Points. Der AP weist die Anmeldung zurück, der Funklink bleibt unten – ohne Link gibt es kein DHCP, kein ARP und keinen Ping. Vergleiche das Passwort Zeichen für Zeichen; bei einer offenen SSID wird jede PSK angenommen.",
      AP1: "WPA2-PSK und WPA3-PSK prüfen ein gemeinsames Passwort. Weicht die PSK ab, scheitert die Assoziation (Grund WLAN_AUTH); bei security „open“ entfällt die Prüfung.",
      AP2: "Windows: „Das Netzwerksicherheitsschlüssel ist nicht korrekt“ · AP: Anmeldung abgelehnt · PSK auf beiden Seiten gleich setzen",
      quelle: "IEEE 802.11i (WPA2-PSK) · Wi-Fi Alliance: WPA3 Specification · BSI IT-Grundschutz-Kompendium, NET.2.1 WLAN-Betrieb",
    },
    WLAN_VLAN: {
      titel: "WLAN-VLAN am Uplink nicht erlaubt", skill: "lab.wlan",
      E: "Die SSID ist angemeldet, aber ihr VLAN kommt am Uplink des Access Points nicht durch. Entweder ist das VLAN auf dem Trunk nicht erlaubt, oder der Port ist ein Access-Port und nimmt keine getaggten Frames an. Prüf am Switch die Trunk-Konfiguration und die VLAN-Datenbank; ohne durchlässiges VLAN erreicht kein Funk-Client sein Netz.",
      AP1: "Der AP taggt jede SSID mit ihrer VLAN-ID und schickt sie über den Trunk. Fehlt das VLAN in „switchport trunk allowed vlan“ oder ist der Uplink Access, wird der Frame verworfen (Grund WLAN_VLAN).",
      AP2: "show interfaces trunk: VLAN nicht in der erlaubten Liste · show vlan brief: VLAN fehlt · Trunk erlauben bzw. Port als Trunk setzen",
      quelle: "IEEE 802.1Q (VLAN-Tagging) · Cisco IOS VLAN Configuration Guide (trunk allowed vlan) · BSI IT-Grundschutz-Kompendium, NET.2.1 WLAN-Betrieb",
    },
  });

  /* Eine Terminal-Hilfe für das Notebook: zeigt die WLAN-Adresse im echten Befehlssatz.
     Kein neuer Befehl – `ipconfig /all` läuft auf jedem Windows-Host (auch auf dem Notebook). */
  if (DATEN.hilfen && Array.isArray(DATEN.hilfen.VORSCHLAEGE)) {
    DATEN.hilfen.VORSCHLAEGE.push({
      id: "wlan-notebook-ipconfig", bereich: "link", skills: ["lab.wlan", "lab.ip"],
      befehl: "ipconfig /all", syntax: "ipconfig /all",
      erklaerung: "Zeigt auch den WLAN-Adapter mit Adresse, Gateway und DHCP-Server – die erste Messung, ob die Funkstrecke eine Adresse bekommen hat.",
      geraet: "host-windows", modus: [], ebene: 1, art: "pruefen",
    });
  }
})();
