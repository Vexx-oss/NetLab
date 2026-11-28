"use strict";
/* ---------- Prüfungsmodus 4.0: AP1 und AP2 (FISI) ----------
   Eigene Datenform, unabhängig vom bestehenden Prüfungstag (DATEN.tickets bleibt unberührt):

     DATEN.pruefung40 = {
       ap1:  [Prüfung, …],          // 90 Minuten, 100 Punkte je Bogen
       ap2:  [Prüfung, …],          // zwei Teile à 90 Minuten, je 100 Punkte
       wiso: [Prüfung, …]           // 60 Minuten, gefüllt in daten/wiso.js
     }

   Prüfung  = {id, titel, art, teil?, minuten, punkte, quellen, aufgaben}
   Aufgabe  = {id, titel, punkte, bereich, typ, aufgabe, teilaufgaben, loesung, bewertung}

   typ: "ungebunden" | "gebunden" | "handlungsschritte" | "kalkulation" | "begruendung"
   teilaufgabe: {nr, punkte, art, aufgabe, loesung, kriterium, einheit?,
                 soll?/toleranz? (art "zahl"), optionen?/richtig? (art "auswahl")}
   art: "zahl" (automatisch prüfbar) | "auswahl" (automatisch prüfbar) | "text" (Selbsteinschätzung
        nach der Abgabe anhand der Musterantwort)

   `bewertung` und `punkte` werden aus den Teilaufgaben abgeleitet, damit Punktsummen nicht
   auseinanderlaufen. Quellen: IHK-Rahmenplan FISI, FIAusbV, einschlägige RFC/BSI-Dokumente.
   Keine Uhr, kein Zufall; alles ist reine, deterministische Anlage. */
(function(){
  const T = (nr, punkte, art, aufgabe, loesung, extra) =>
    Object.assign({nr, punkte, art, aufgabe, loesung}, extra || {});
  const text = (nr, punkte, aufgabe, kriterium, loesung) =>
    T(nr, punkte, "text", aufgabe, loesung, {kriterium});
  const zahl = (nr, punkte, aufgabe, soll, toleranz, kriterium, loesung, einheit) =>
    T(nr, punkte, "zahl", aufgabe, loesung, {soll, toleranz, kriterium, einheit: einheit || ""});
  const auswahl = (nr, punkte, aufgabe, optionen, richtig, kriterium, loesung) =>
    T(nr, punkte, "auswahl", aufgabe, loesung, {optionen, richtig, kriterium});

  /* Punkte und Bewertung EINER Aufgabe aus ihren Teilaufgaben ableiten. */
  function A(o){
    const teile = o.teilaufgaben || [];
    o.punkte = teile.reduce((n, t) => n + t.punkte, 0);
    o.bewertung = teile.map(t => ({kriterium: t.kriterium, punkte: t.punkte}));
    return o;
  }
  /* Punktsumme eines Bogens aus den Aufgaben ableiten. */
  function P(o){
    o.punkte = (o.aufgaben || []).reduce((n, a) => n + a.punkte, 0);
    return o;
  }

  /* ============================================================
     AP1 · Bogen 1: Netzmodernisierung einer Steuerkanzlei
     ============================================================ */
  const ap1_1 = P({
    id: "ap1-steuerkanzlei",
    titel: "AP1 – Netzmodernisierung einer Steuerkanzlei",
    art: "AP1",
    minuten: 90,
    quellen: ["IHK-Rahmenplan FISI, Lernfelder 1–5", "FIAusbV", "IEEE 802.1Q", "RFC 2131 (DHCP)"],
    aufgaben: [
      A({
        id: "ap1-1-a1",
        titel: "Ist-Zustand und Risiken",
        bereich: "Projektierung",
        typ: "ungebunden",
        aufgabe: "Die Steuerkanzlei Berger beschäftigt 22 Mitarbeitende auf einer Etage. Alle Geräte – Arbeitsplätze, zwei Drucker, ein NAS, der Gastzugang und die Kanzleisoftware – hängen an einem Router und zwei nicht verwalteten Switches im Netz 192.168.1.0/24. Der Gastzugang teilt sich diesen Adressbereich. Das NAS wird von Hand auf externe Festplatten kopiert. Analysieren Sie den Ist-Zustand. Nennen Sie zwei technische Risiken und je eine geeignete Gegenmaßnahme.",
        teilaufgaben: [
          text(1, 5, "Risiko 1 mit Begründung und Gegenmaßnahme",
            "Ein Risiko ist fachlich richtig benannt und die Gegenmaßnahme passt dazu.",
            "Ein einziges Broadcast-Netz für Kanzlei und Gäste: Broadcasts und Fehler wirken auf alle Geräte, Gäste können die Kanzleisoftware und das NAS erreichen. Gegenmaßnahme: getrennte VLANs für Verwaltung, Server und Gäste, dazwischen eine Firewall mit klaren Regeln."),
          text(2, 5, "Risiko 2 mit Begründung und Gegenmaßnahme",
            "Ein zweites, anderes Risiko ist fachlich richtig benannt und die Gegenmaßnahme passt dazu.",
            "Kein belastbares Backup: Das NAS wird nur von Hand kopiert, ein Brand, Diebstahl oder Verschlüsselungstrojaner zerstört Original und Kopie am selben Ort. Gegenmaßnahme: automatisiertes Backup nach der 3-2-1-Regel mit regelmäßigem Wiederherstellungstest. Alternativ: unmanaged Switches ohne VLAN, Monitoring und Port-Security; Gegenmaßnahme: managed Switches mit Dokumentation und Überwachung."),
        ],
        loesung: "Zwei eigenständige Risiken aus den Bereichen Segmentierung, Verfügbarkeit, Backup, Verkabelung oder Berechtigungen; je Risiko eine technisch passende, umsetzbare Gegenmaßnahme. Beispiele: fehlende Segmentierung → VLANs und Firewall; kein geprüftes Backup → 3-2-1-Backup mit Restore-Test; nicht verwaltete Switches → managed Switches mit Monitoring.",
      }),
      A({
        id: "ap1-1-a2",
        titel: "VLANs und Trunk einrichten",
        bereich: "Switching",
        typ: "handlungsschritte",
        aufgabe: "Auf einem neuen managed Switch werden die VLANs 10 (EMPFANG) und 20 (BERATUNG) eingerichtet. Der Router soll beide Netze über einen Trunk anbinden. Beschreiben Sie vier Handlungsschritte vom Anlegen der VLANs bis zur Prüfung.",
        teilaufgaben: [
          text(1, 5, "Schritt 1: VLANs anlegen",
            "Beide VLANs werden mit ID und Namen angelegt; der Unterschied zwischen VLAN-Datenbank und Portzuordnung ist richtig.",
            "Im Konfigurationsmodus `vlan 10` und `vlan 20` anlegen, benennen (`name EMPFANG`, `name BERATUNG`) und mit `exit` verlassen. Prüfen mit `show vlan brief`."),
          text(2, 5, "Schritt 2: Access-Ports zuweisen",
            "Die Ports werden als Access-Ports dem jeweiligen VLAN zugeordnet; Ports für Drucker und NAS werden passend eingeplant.",
            "Die Ports der Empfangs-Arbeitsplätze als Access-Ports konfigurieren (`switchport mode access`, `switchport access vlan 10`), die der Beratung entsprechend VLAN 20. Nicht genutzte Ports administratively shut down."),
          text(3, 5, "Schritt 3: Trunk zum Router",
            "Der Uplink wird als Trunk mit 802.1Q konfiguriert; native VLAN und erlaubte VLANs werden bedacht.",
            "Den Uplink als Trunk setzen (`switchport mode trunk`, `switchport trunk encapsulation dot1q`, erlaubte VLANs 10 und 20). Native VLAN auf einen ungenutzten Wert legen und dokumentieren."),
          text(4, 5, "Schritt 4: Router und Prüfung",
            "Subinterfaces mit IP-Adresse, Maske und VLAN-Tag werden genannt; eine Prüfung mit Befehl oder Ping ist enthalten.",
            "Auf dem Router zwei Subinterfaces anlegen (`interface Gi0/0.10`, `encapsulation dot1q 10`, IP 192.168.10.1/24; entsprechend VLAN 20). Danach `show ip interface brief`, `show interfaces trunk` und Ping aus beiden Netzen."),
        ],
        loesung: "Vier nachvollziehbare Schritte: VLANs anlegen, Access-Ports zuweisen, Trunk konfigurieren, Router-Subinterfaces einrichten und prüfen. Die Reihenfolge ist zwingend; die Prüfung gehört zum Handlungsschritt.",
      }),
      A({
        id: "ap1-1-a3",
        titel: "Angebot kalkulieren",
        bereich: "Wirtschaft",
        typ: "kalkulation",
        aufgabe: "Für die Modernisierung liegen folgende Nettopreise vor: 2 Switches à 189,00 €, 1 NAS für 899,00 €, Montage 12 Stunden à 68,00 €, Material (Patchkabel, Patchpanel) 240,00 €. Auf die Hardware (Switches und NAS) gibt es 5 % Rabatt. Die Umsatzsteuer beträgt 19 %. Berechnen Sie die vier Werte.",
        teilaufgaben: [
          zahl(1, 5, "Hardware vor Rabatt in Euro", 1277, 0.02, "Hardware-Summe korrekt addiert",
            "2 × 189,00 € + 899,00 € = 1.277,00 €.", "€"),
          zahl(2, 5, "Hardware nach 5 % Rabatt in Euro", 1213.15, 0.02, "Rabatt korrekt abgezogen",
            "1.277,00 € × 0,95 = 1.213,15 €.", "€"),
          zahl(3, 5, "Gesamtsumme netto in Euro", 2269.15, 0.02, "Montage und Material korrekt addiert",
            "Montage 12 × 68,00 € = 816,00 €. Netto: 1.213,15 € + 816,00 € + 240,00 € = 2.269,15 €.", "€"),
          zahl(4, 5, "Gesamtsumme brutto in Euro", 2700.29, 0.02, "Umsatzsteuer korrekt aufgeschlagen und gerundet",
            "2.269,15 € × 1,19 = 2.700,2885 €, kaufmännisch gerundet 2.700,29 €.", "€"),
        ],
        loesung: "1.277,00 € Hardware brutto vor Rabatt; 1.213,15 € nach Rabatt; 2.269,15 € netto gesamt; 2.700,29 € brutto. Der Rechenweg muss nachvollziehbar sein; Folgefehler werden nur einmal abgezogen.",
      }),
      A({
        id: "ap1-1-a4",
        titel: "Gebundene Aufgaben zu Adressierung und Diensten",
        bereich: "Adressierung",
        typ: "gebunden",
        aufgabe: "Beantworten Sie die vier gebundenen Aufgaben. Wählen Sie jeweils genau eine Antwort.",
        teilaufgaben: [
          auswahl(1, 4, "Welche maximale Länge ist für ein Kupferkabel der Kategorie 6 bei 1 Gbit/s nach IEEE 802.3 zulässig?",
            ["100 m", "185 m", "250 m", "500 m"], 0, "richtige Option",
            "100 m. Cat.6 ist für 1GBASE-T bis 100 m spezifiziert (IEEE 802.3ab)."),
          auswahl(2, 4, "Welche Ports nutzt ein DHCP-Server für die Kommunikation mit dem Client?",
            ["TCP 80 und 443", "UDP 67 und 68", "TCP 25 und 110", "UDP 53 und 123"], 1, "richtige Option",
            "UDP 67 (Server) und UDP 68 (Client); DHCP arbeitet verbindungslos (RFC 2131)."),
          auswahl(3, 4, "Welche der folgenden Adressen ist eine private IPv4-Adresse nach RFC 1918?",
            ["172.20.10.5", "172.32.10.5", "8.8.8.8", "203.0.113.9"], 0, "richtige Option",
            "172.16.0.0/12 umfasst 172.16.0.0 bis 172.31.255.255. 172.32.10.5 liegt außerhalb."),
          auswahl(4, 4, "Welche Aufgabe hat das Standardgateway eines Hosts?",
            ["Es vergibt IP-Adressen im LAN.", "Es löst Namen in IP-Adressen auf.", "Es leitet Pakete in andere Netze weiter.", "Es filtert MAC-Adressen am Switchport."], 2, "richtige Option",
            "Das Standardgateway ist der nächste Router für Ziele außerhalb des eigenen Netzes; DNS und DHCP sind eigene Dienste."),
        ],
        loesung: "1: 100 m · 2: UDP 67/68 · 3: 172.20.10.5 · 4: Pakete in andere Netze weiterleiten.",
      }),
      A({
        id: "ap1-1-a5",
        titel: "Begründung der Segmentierung",
        bereich: "Sicherheit",
        typ: "begruendung",
        aufgabe: "Die Kanzleileitung fragt, warum sie für die Trennung von Empfang und Beratung sowie für verwaltete Switches Geld ausgeben soll. Begründen Sie beide Entscheidungen fachlich.",
        teilaufgaben: [
          text(1, 7, "Warum VLAN-Trennung von Empfang und Beratung?",
            "Mindestens zwei sachlich richtige Gründe (z. B. Datenschutz, Broadcast-Begrenzung, Rechte, QoS) und ein Bezug zur Kanzlei.",
            "Mandantendaten der Beratung dürfen vom Empfangsbereich nicht erreichbar sein (Vertraulichkeit, § 203 StGB, DSGVO). Getrennte Broadcast-Domänen begrenzen Störungen und Last. Über eine Firewall lassen sich Freigaben (Drucker, Kanzleisoftware) gezielt steuern; QoS priorisiert die Telefonie."),
          text(2, 7, "Warum verwaltete statt nicht verwalteter Switches?",
            "Mindestens zwei technische Funktionen eines managed Switch und ein Nutzen für Betrieb oder Fehlersuche.",
            "Managed Switches beherrschen VLANs, 802.1Q-Trunks, Spanning Tree, Port-Security und Monitoring (SNMP, Portstatistik). Im Störfall lassen sich Ports, Fehlerzähler und VLAN-Zuordnung auslesen; unmanaged Switches bieten diese Möglichkeiten nicht."),
        ],
        loesung: "VLAN-Trennung schützt vertrauliche Mandantendaten, begrenzt Broadcasts und erlaubt gezielte Firewall-Regeln. Managed Switches liefern VLAN, Trunk, STP, Port-Security und Diagnose – die Voraussetzung für einen sicheren, wartbaren Betrieb.",
      }),
      A({
        id: "ap1-1-a6",
        titel: "Störungssuche: VLAN 20 erreicht VLAN 10 nicht",
        bereich: "Diagnose",
        typ: "handlungsschritte",
        aufgabe: "Ein Arbeitsplatz im VLAN 20 erreicht den Server im VLAN 10 nicht, der Internetzugang funktioniert. Beschreiben Sie vier Handlungsschritte einer systematischen Fehlersuche.",
        teilaufgaben: [
          text(1, 5, "Schritt 1: Endgerät prüfen",
            "IP-Adresse, Maske, Gateway und DNS werden geprüft; der Befehl ist genannt.",
            "`ipconfig /all` (Windows) bzw. `ip addr` (Linux) prüfen: Liegt die Adresse im VLAN-20-Netz, stimmen Maske und Gateway? Mit `ping <Gateway>` die lokale Strecke testen."),
          text(2, 5, "Schritt 2: Weg zum Ziel verfolgen",
            "Ping auf Gateway und Ziel sowie ein Traceroute sind genannt; die Deutung der Antwort ist richtig.",
            "Gateway anpingen, dann den Server (`ping 192.168.10.5`), danach `tracert`/`traceroute`. Antwortet das Gateway, aber nicht der Server, liegt der Fehler hinter dem Router (Routing, ACL, Firewall)."),
          text(3, 5, "Schritt 3: Switching und Routing prüfen",
            "VLAN-Zuordnung, Trunk und Router-Subinterface werden als Prüfpunkte genannt.",
            "Am Switch `show vlan brief` und `show interfaces trunk` prüfen: Ist der Port im VLAN 20, ist VLAN 10/20 auf dem Trunk erlaubt? Am Router `show ip interface brief` und die Subinterfaces kontrollieren."),
          text(4, 5, "Schritt 4: Filterregeln prüfen und Änderung testen",
            "ACL/Firewall-Regeln und ein abschließender Test sind genannt; die Dokumentation wird erwähnt.",
            "`show access-lists` bzw. die Firewall-Regeln für VLAN 20 → VLAN 10 prüfen, Trefferzähler und Logs auswerten. Korrektur nur mit Änderungsnachweis, danach Ping und Anwendungstest, Dokumentation aktualisieren."),
        ],
        loesung: "Vom Endgerät über die lokale Strecke und das Routing bis zu den Filterregeln – jede Ebene mit Befehl und erwarteter Antwort. Erst messen, dann ändern, danach testen und dokumentieren.",
      }),
    ],
  });

  /* ============================================================
     AP1 · Bogen 2: Schulnetz mit WLAN und IPv6
     ============================================================ */
  const ap1_2 = P({
    id: "ap1-schulnetz",
    titel: "AP1 – Schulnetz mit WLAN und IPv6",
    art: "AP1",
    minuten: 90,
    quellen: ["IHK-Rahmenplan FISI, Lernfelder 1–5", "IEEE 802.11/Wi-Fi Alliance WPA3", "IEEE 802.3af", "RFC 4291 (IPv6)"],
    aufgaben: [
      A({
        id: "ap1-2-a1",
        titel: "Anforderungen eines Schulnetzes",
        bereich: "Projektierung",
        typ: "ungebunden",
        aufgabe: "Ein Berufskolleg mit 400 Lernenden, 30 Klassenräumen und drei Gebäuden möchte ein flächendeckendes WLAN. Lehrkräfte, Lernende und Gäste sollen getrennt arbeiten; Prüfungsräume brauchen eine stabile Verbindung. Nennen Sie zwei technische Maßnahmen, die Sie vor der Ausschreibung empfehlen, und begründen Sie sie kurz.",
        teilaufgaben: [
          text(1, 5, "Maßnahme 1 mit Begründung",
            "Eine konkrete, technisch sinnvolle Maßnahme ist genannt und begründet.",
            "Verkabelung und Access-Point-Planung vor der Ausschreibung: pro Klassenraum ein AP oder ein versorgter Nachbarraum, PoE-fähige Switches, Messung der Funkabdeckung. Begründung: Nur so lassen sich Prüfungsräume zuverlässig versorgen und spätere Nachrüstkosten vermeiden."),
          text(2, 5, "Maßnahme 2 mit Begründung",
            "Eine zweite, andere Maßnahme ist genannt und begründet.",
            "Getrennte Netze über VLANs/SSIDs für Lehrkräfte, Lernende und Gäste mit Firewall-Regeln und Bandbreitenbegrenzung. Begründung: Datenschutz, Schutz vor gegenseitigen Angriffen und planbare Leistung in Prüfungen. Alternativ: zentrales Monitoring und ein WLAN-Controller für einheitliche Konfiguration."),
        ],
        loesung: "Zwei Maßnahmen aus Abdeckungsplanung, strukturierter Verkabelung, PoE, Segmentierung, zentralem Management oder Monitoring – jeweils mit Bezug zu einem der genannten Anforderungen.",
      }),
      A({
        id: "ap1-2-a2",
        titel: "Gebundene Aufgaben zu IPv6, WLAN und PoE",
        bereich: "Netztechnik",
        typ: "gebunden",
        aufgabe: "Wählen Sie je Aufgabe genau eine Antwort.",
        teilaufgaben: [
          auswahl(1, 5, "Welches Präfix verwendet eine IPv6-Link-Local-Adresse?",
            ["fe80::/8", "fe80::/10", "fc00::/7", "2001:db8::/32"], 1, "richtige Option",
            "Link-Local-Adressen liegen in fe80::/10 (RFC 4291). fc00::/7 ist Unique Local, 2001:db8::/32 ist Dokumentationsbereich."),
          auswahl(2, 5, "Welches Verfahren schützt WPA3-Personal gegen Offline-Wörterbuchangriffe?",
            ["TKIP", "WEP", "SAE (Simultaneous Authentication of Equals)", "PSK mit 64 Hexadezimalzeichen"], 2, "richtige Option",
            "WPA3-Personal nutzt SAE (Dragonfly-Handshake); ein abgehörtes Gespräch erlaubt keinen Offline-Angriff auf das Passwort."),
          auswahl(3, 5, "Wie viel Leistung stellt IEEE 802.3af (PoE) am Port mindestens bereit?",
            ["4,5 W", "15,4 W", "30 W", "60 W"], 1, "richtige Option",
            "802.3af liefert mindestens 15,4 W am Powered Device; 802.3at (PoE+) bis 30 W, 802.3bt bis 60/90 W."),
        ],
        loesung: "1: fe80::/10 · 2: SAE · 3: 15,4 W.",
      }),
      A({
        id: "ap1-2-a3",
        titel: "Gast-WLAN einrichten",
        bereich: "Sicherheit",
        typ: "handlungsschritte",
        aufgabe: "Richten Sie für das Kolleg ein offenes Gast-WLAN ein, das nur Internetzugang bietet. Beschreiben Sie vier Handlungsschritte.",
        teilaufgaben: [
          text(1, 5, "Schritt 1: eigenes Netz und eigene SSID",
            "Getrenntes VLAN bzw. eigenes Netz und eine eigene SSID sind genannt.",
            "Eigenes Gast-VLAN (z. B. VLAN 50) und eigene SSID `Gast-Kolleg` anlegen; die SSID wird nicht in das Verwaltungsnetz gebrückt."),
          text(2, 5, "Schritt 2: Adressen und Zugang",
            "DHCP für Gäste sowie eine Authentifizierung bzw. ein Portal sind genannt.",
            "Eigenen DHCP-Bereich im Gastnetz konfigurieren. Zugang über Captive Portal mit Zeitlimit oder Gastpasswort; Client-Isolation aktivieren, damit Gäste sich nicht gegenseitig erreichen."),
          text(3, 5, "Schritt 3: Firewall-Regeln",
            "Die Regel „Gast → Internet erlaubt, Gast → intern verboten“ ist ausdrücklich genannt.",
            "Firewall-Regel: VLAN 50 darf ins Internet, aber nicht in Verwaltungs-, Lern- oder Server-VLAN. DNS und DHCP nur über die dafür vorgesehenen Server; Logging der Verbindungen aktivieren."),
          text(4, 5, "Schritt 4: Prüfen und begrenzen",
            "Ein Test und eine Bandbreitenbegrenzung bzw. ein Monitoring sind genannt.",
            "Mit einem Gastgerät Internetzugang und die Sperre zu internen Zielen testen. Bandbreite je Client begrenzen, Verweildauer begrenzen und die Regelungen in der Nutzungsordnung dokumentieren."),
        ],
        loesung: "Vier Schritte: eigenes VLAN/SSID, eigener DHCP und Portal, strikte Firewall-Regeln, Test und Begrenzung. Entscheidend ist die vollständige Trennung vom Verwaltungsnetz.",
      }),
      A({
        id: "ap1-2-a4",
        titel: "WLAN-Investition kalkulieren",
        bereich: "Wirtschaft",
        typ: "kalkulation",
        aufgabe: "Geplant sind 6 Access-Points à 129,00 €, ein Controller für 480,00 € und 10 Montagestunden à 72,00 €. Auf die Hardware gibt es 8 % Rabatt, die Umsatzsteuer beträgt 19 %. Berechnen Sie die vier Werte.",
        teilaufgaben: [
          zahl(1, 5, "Hardware vor Rabatt in Euro", 1254, 0.02, "Hardware-Summe korrekt addiert",
            "6 × 129,00 € + 480,00 € = 1.254,00 €.", "€"),
          zahl(2, 5, "Hardware nach 8 % Rabatt in Euro", 1153.68, 0.02, "Rabatt korrekt abgezogen",
            "1.254,00 € × 0,92 = 1.153,68 €.", "€"),
          zahl(3, 5, "Gesamtsumme netto in Euro", 1873.68, 0.02, "Montage korrekt addiert",
            "Montage 10 × 72,00 € = 720,00 €. Netto: 1.153,68 € + 720,00 € = 1.873,68 €.", "€"),
          zahl(4, 5, "Gesamtsumme brutto in Euro", 2229.68, 0.02, "Umsatzsteuer korrekt aufgeschlagen und gerundet",
            "1.873,68 € × 1,19 = 2.229,6792 €, gerundet 2.229,68 €.", "€"),
        ],
        loesung: "1.254,00 € · 1.153,68 € · 1.873,68 € · 2.229,68 €. Rabatt nur auf Hardware, Umsatzsteuer auf den Nettobetrag.",
      }),
      A({
        id: "ap1-2-a5",
        titel: "Begründung von Gastnetz, WPA3 und Dual-Stack",
        bereich: "Sicherheit",
        typ: "begruendung",
        aufgabe: "Begründen Sie drei Entscheidungen für das neue Schulnetz.",
        teilaufgaben: [
          text(1, 5, "Warum ein getrenntes Gastnetz?",
            "Mindestens zwei Gründe, z. B. Schutz interner Systeme, Haftung, Bandbreite.",
            "Gäste dürfen keine internen Server oder Verwaltungsdaten erreichen; ein Angriff aus dem Gastnetz bleibt auf dieses Netz begrenzt. Zusätzlich lassen sich Bandbreite und Verweildauer steuern, ohne den Unterricht zu beeinträchtigen."),
          text(2, 5, "Warum WPA3 statt WPA2-Personal?",
            "SAE bzw. Schutz gegen Offline-Angriffe und der Stand der Technik sind genannt.",
            "WPA3-Personal verwendet SAE und schützt auch bei schwächeren Passwörtern gegen Offline-Wörterbuchangriffe; es ist der aktuelle Standard der Wi-Fi Alliance. WPA2 bleibt für ältere Geräte als Übergang, WEP/TKIP sind nicht mehr zulässig."),
          text(3, 5, "Warum IPv6 parallel (Dual-Stack)?",
            "Adressknappheit, Provider-Vorgaben und paralleler Betrieb sind als Gründe genannt.",
            "IPv4-Adressen sind knapp; Provider und öffentliche Dienste stellen zunehmend auf IPv6 um. Dual-Stack erlaubt den Betrieb beider Protokolle, bis alle Systeme IPv6 beherrschen, ohne die bestehende IPv4-Infrastruktur abzuschalten."),
        ],
        loesung: "Gastnetz: Isolation und Haftungsbegrenzung. WPA3: SAE, Schutz gegen Offline-Angriffe, Stand der Technik. Dual-Stack: Adressknappheit und sanfte Migration ohne Bruch.",
      }),
      A({
        id: "ap1-2-a6",
        titel: "WLAN-Client erhält keine Adresse",
        bereich: "Diagnose",
        typ: "handlungsschritte",
        aufgabe: "Ein Lernender meldet sich im Schul-WLAN an, erhält aber keine IP-Adresse und kommt nicht ins Internet. Beschreiben Sie vier Handlungsschritte.",
        teilaufgaben: [
          text(1, 5, "Schritt 1: Anmeldung und Verschlüsselung",
            "SSID, Passwort bzw. Zertifikat und der Authentifizierungsvorgang werden geprüft.",
            "Prüfen, ob das Gerät mit der richtigen SSID verbunden ist und die WPA3-Anmeldung erfolgreich war. Bei 802.1X die RADIUS-Logs und das Client-Zertifikat kontrollieren."),
          text(2, 5, "Schritt 2: DHCP und VLAN prüfen",
            "DHCP-Bereich, freie Adressen und die VLAN-Zuordnung am AP sind genannt.",
            "Am AP/Controller prüfen, welchem VLAN die SSID zugeordnet ist, und ob der DHCP-Bereich erreichbar ist bzw. freie Adressen hat. Mit einem zweiten Gerät gegenprüfen."),
          text(3, 5, "Schritt 3: Uplink und Gateway",
            "Trunk/Uplink und Gateway-Erreichbarkeit werden geprüft.",
            "Am Switchnachbarport `show interfaces trunk` prüfen, ob das Client-VLAN erlaubt ist, und ob der Uplink aktiv ist. Vom AP aus das Gateway anpingen."),
          text(4, 5, "Schritt 4: Funk und Protokoll",
            "Kanalauslastung/Interferenzen und Logs werden genannt; eine Maßnahme folgt.",
            "Kanalauslastung und Störquellen messen, Kanal wechseln, Sendeleistung prüfen. Controller- und DHCP-Logs auswerten, Treiber des Clients aktualisieren und die Lösung dokumentieren."),
        ],
        loesung: "Von der Anmeldung über DHCP/VLAN und den Uplink bis zu Funkstörungen – jede Ebene mit Prüfpunkt und Gegenprobe. Ohne Messung keine Änderung.",
      }),
    ],
  });

  /* ============================================================
     AP2 · Teil 1: Konzeption und Administration von IT-Systemen
     ============================================================ */
  const ap2_1 = P({
    id: "ap2-konzeption",
    titel: "AP2 Teil 1 – Konzeption und Administration von IT-Systemen",
    art: "AP2",
    teil: 1,
    minuten: 90,
    quellen: ["IHK-Rahmenplan FISI, Lernfelder 6–9", "BSI IT-Grundschutz (CON.3, OPS.1.2)", "RFC 2131", "ISO/IEC 27001"],
    aufgaben: [
      A({
        id: "ap2-1-a1",
        titel: "Serverkonzept für einen Mittelständler",
        bereich: "Betrieb",
        typ: "ungebunden",
        aufgabe: "Ein Fertigungsbetrieb mit 120 Mitarbeitenden betreibt Datei-, Druck- und Datenbankserver auf vier älteren Einzelmaschinen. Zwei Anwendungen sind nur während der Produktion erreichbar. Entwerfen Sie ein Serverkonzept mit Virtualisierung. Nennen Sie zwei wesentliche Entwurfsentscheidungen und begründen Sie sie.",
        teilaufgaben: [
          text(1, 5, "Entwurfsentscheidung 1 mit Begründung",
            "Eine tragfähige Entscheidung (z. B. zwei Virtualisierungshosts, getrennte Datenspeicher) ist begründet.",
            "Zwei Virtualisierungshosts mit gemeinsamem, redundant angebundenem Speicher (z. B. NAS mit iSCSI) betreiben. So können die virtuellen Maschinen bei Ausfall eines Hosts auf dem anderen starten; die vier Einzelmaschinen entfallen."),
          text(2, 5, "Entwurfsentscheidung 2 mit Begründung",
            "Eine zweite Entscheidung zu Backup, Netztrennung, Lizenzen oder Betrieb ist begründet.",
            "Server in ein eigenes VLAN stellen und nur die benötigten Dienste freigeben; ein zentrales Backup mit 3-2-1-Regel und regelmäßigem Restore-Test einplanen. Begründung: Angriffsfläche und Wiederanlaufzeit sinken, die Produktion bleibt erreichbar."),
        ],
        loesung: "Zwei Entscheidungen aus Hochverfügbarkeit (zwei Hosts, gemeinsamer Speicher), Segmentierung, Backup/Restore, Monitoring oder Lizenzierung – jeweils mit Bezug zum Produktionsbetrieb.",
      }),
      A({
        id: "ap2-1-a2",
        titel: "Domänencontroller, DNS und DHCP in Betrieb nehmen",
        bereich: "Dienste",
        typ: "handlungsschritte",
        aufgabe: "Ein neuer Windows-Server soll als erster Domänencontroller mit DNS und DHCP dienen. Beschreiben Sie vier Handlungsschritte bis zur Funktionsprüfung.",
        teilaufgaben: [
          text(1, 5, "Schritt 1: Vorbereitung",
            "Hostname, feste IP, Zeitzone und Rolleninstallation sind genannt.",
            "Hostnamen und feste IP-Adresse vergeben, DNS vor der Promotion auf sich selbst zeigen lassen, Zeitzone prüfen. Rolle `AD DS` und `DNS` installieren."),
          text(2, 5, "Schritt 2: Domäne anlegen",
            "Promotion, Domänenname und Neustart sind genannt; das DSRM-Passwort wird bedacht.",
            "Server zum ersten Domänencontroller einer neuen Gesamtstruktur heraufstufen, Domänennamen und DSRM-Kennwort setzen, Neustart abwarten und die Replikation prüfen."),
          text(3, 5, "Schritt 3: DHCP autorisieren",
            "Bereich, Optionen und Autorisierung im AD sind genannt.",
            "DHCP-Rolle installieren, Bereich mit Adresspool, Maske, Gateway, DNS und Lease-Dauer anlegen, den Server im AD autorisieren und eine Ausnahme für Server/Netzgeräte planen."),
          text(4, 5, "Schritt 4: Prüfen",
            "DNS-Auflösung, DHCP-Vergabe und Ereignisprotokolle werden geprüft.",
            "Mit `nslookup` bzw. `Resolve-DnsName` die Namensauflösung testen, einen Client eine Adresse beziehen lassen (`ipconfig /release` und `/renew`) und die Ereignisprotokolle auf Fehler prüfen."),
        ],
        loesung: "Vier Schritte: vorbereiten, promovieren, DHCP autorisieren, prüfen. Wichtig sind feste IP, funktionierendes DNS und die Autorisierung des DHCP-Servers.",
      }),
      A({
        id: "ap2-1-a3",
        titel: "Backup-Kapazität berechnen",
        bereich: "Betrieb",
        typ: "kalkulation",
        aufgabe: "Gesichert werden 2 TB Nutzdaten (1 TB = 1.024 GB). Täglich ändern sich 8 % der Daten (inkrementell). Aufbewahrt werden 12 monatliche Vollsicherungen und 30 tägliche Sicherungen. Kompression und Deduplizierung erreichen zusammen 2,5 : 1. Auf den Nettobedarf werden 20 % Reserve gerechnet. Berechnen Sie die vier Werte in GB.",
        teilaufgaben: [
          zahl(1, 5, "Tägliche Änderungsmenge in GB", 163.84, 0.1, "8 % von 2.048 GB korrekt berechnet",
            "2 TB = 2.048 GB; 8 % davon = 163,84 GB.", "GB"),
          zahl(2, 5, "Rohbedarf ohne Kompression in GB", 29491.2, 0.2, "12 Voll- und 30 Tagesstände korrekt addiert",
            "12 × 2.048 GB = 24.576 GB; 30 × 163,84 GB = 4.915,2 GB; zusammen 29.491,2 GB.", "GB"),
          zahl(3, 5, "Bedarf nach 2,5 : 1 in GB", 11796.48, 0.2, "Kompression korrekt angewandt",
            "29.491,2 GB ÷ 2,5 = 11.796,48 GB.", "GB"),
          zahl(4, 5, "Bedarf mit 20 % Reserve in GB", 14155.78, 0.2, "Reserve korrekt aufgeschlagen und gerundet",
            "11.796,48 GB × 1,2 = 14.155,776 GB, gerundet 14.155,78 GB (ca. 13,8 TiB).", "GB"),
        ],
        loesung: "163,84 GB pro Tag; 29.491,2 GB roh; 11.796,48 GB nach Kompression; 14.155,78 GB mit Reserve. Die Einheit und der Rechenweg zählen; Rundung erst am Ende.",
      }),
      A({
        id: "ap2-1-a4",
        titel: "Gebundene Aufgaben zu RAID, RPO und USV",
        bereich: "Betrieb",
        typ: "gebunden",
        aufgabe: "Wählen Sie je Aufgabe genau eine Antwort.",
        teilaufgaben: [
          auswahl(1, 5, "Wie viele Festplatten benötigt RAID 5 mindestens?",
            ["2", "3", "4", "5"], 1, "richtige Option",
            "RAID 5 braucht mindestens drei Platten; die Kapazität einer Platte dient als Parity."),
          auswahl(2, 5, "Was beschreibt die Recovery Point Objective (RPO)?",
            ["Die maximal tolerierbare Ausfallzeit.", "Den maximal tolerierbaren Datenverlust, gemessen in Zeit.", "Die Anzahl der Backup-Bänder pro Woche.", "Die Geschwindigkeit der Wiederherstellung."], 1, "richtige Option",
            "Die RPO sagt, wie weit der letzte wiederherstellbare Stand zurückliegen darf – also wie viel Datenverlust tolerierbar ist. Die Ausfallzeit beschreibt die RTO."),
          auswahl(3, 5, "Wozu dient eine unterbrechungsfreie Stromversorgung (USV) im Serverraum?",
            ["Sie ersetzt die Netzteile der Server.", "Sie überbrückt kurze Stromausfälle und ermöglicht ein geordnetes Herunterfahren.", "Sie erhöht die Netzwerkbandbreite.", "Sie kühlt den Serverraum."], 1, "richtige Option",
            "Eine USV überbrückt Spannungseinbrüche und kurze Ausfälle; bei längerem Ausfall fahren die Systeme geordnet herunter, Daten bleiben konsistent."),
        ],
        loesung: "1: 3 Platten · 2: maximaler Datenverlust in Zeit · 3: überbrücken und geordnet herunterfahren.",
      }),
      A({
        id: "ap2-1-a5",
        titel: "Begründung von Monitoring, Backup und Rechten",
        bereich: "Sicherheit",
        typ: "begruendung",
        aufgabe: "Begründen Sie drei Betriebsentscheidungen für den neuen Serververbund.",
        teilaufgaben: [
          text(1, 5, "Warum zentrales Monitoring?",
            "Früherkennung, Messbarkeit und kürzere Ausfallzeiten sind genannt.",
            "Monitoring überwacht Verfügbarkeit, Speicher, Temperatur und Dienste und meldet Abweichungen, bevor Anwender arbeiten können. Es liefert die Messwerte für Kapazitätsplanung und den Nachweis der vereinbarten Verfügbarkeit."),
          text(2, 5, "Warum 3-2-1-Backup?",
            "Drei Kopien, zwei Medien, ein externer Ort sowie ein Restore-Test sind genannt.",
            "Drei Kopien auf zwei unterschiedlichen Medien, davon eine außer Haus, schützen gegen Hardwarefehler, Diebstahl, Brand und Verschlüsselungstrojaner. Ein Backup zählt erst, wenn die Wiederherstellung regelmäßig getestet wurde."),
          text(3, 5, "Warum Least-Privilege?",
            "Minimale Rechte, Trennung von Aufgaben und Protokollierung sind genannt.",
            "Jedes Konto erhält nur die Rechte, die für seine Aufgabe nötig sind. Das begrenzt Schäden bei Fehlbedienung oder kompromittierten Konten, trennt Administrations- und Benutzerkonten und macht Änderungen nachvollziehbar."),
        ],
        loesung: "Monitoring macht Störungen früh sichtbar. 3-2-1 schützt gegen mehrere Ausfallarten und braucht einen Restore-Test. Least-Privilege begrenzt Schäden und erleichtert die Nachvollziehbarkeit.",
      }),
      A({
        id: "ap2-1-a6",
        titel: "Wiederanlauf nach Verschlüsselungstrojaner",
        bereich: "Betrieb",
        typ: "handlungsschritte",
        aufgabe: "Am Montagmorgen sind Dateien auf dem Fileserver verschlüsselt, eine Erpressernachricht liegt vor. Beschreiben Sie vier Handlungsschritte bis zur Rückkehr in den Betrieb.",
        teilaufgaben: [
          text(1, 5, "Schritt 1: Eindämmen und Beweise sichern",
            "Isolieren vom Netz, keine Löschung, Beweise/Logs sichern und Meldung sind genannt.",
            "Betroffene Systeme sofort vom Netz trennen, aber nicht ausschalten oder löschen. Logs und Speicherabbilder sichern, Vorfall nach dem internen Notfallplan melden; bei personenbezogenen Daten die DSGVO-Fristen prüfen."),
          text(2, 5, "Schritt 2: Sauberen Stand bestimmen",
            "Backup-Zeitpunkt, Integritätsprüfung und der Ausschluss kompromittierter Sicherungen sind genannt.",
            "Anhand der Logs den letzten sauberen Stand bestimmen. Backups auf Malware prüfen und in einer isolierten Umgebung testen; nur nachweislich saubere Sicherungen verwenden."),
          text(3, 5, "Schritt 3: Wiederherstellen und prüfen",
            "Wiederherstellung in einer isolierten Umgebung, Prüfung der Dienste und der Daten sind genannt.",
            "Zuerst in einer isolierten Testumgebung wiederherstellen, Datenintegrität und Dienste prüfen, dann kontrolliert in den Betrieb übernehmen. Reihenfolge und Abhängigkeiten (DNS, AD, Datei-, Datenbankdienste) beachten."),
          text(4, 5, "Schritt 4: Ursache und Schutz",
            "Ursachenanalyse, Passwortwechsel/Patching und Härtung sind genannt; die Dokumentation wird erwähnt.",
            "Eintrittspunkt und Ursache analysieren, alle Konten und Passwörter wechseln, Patches einspielen, Rechte prüfen und die Sicherung verbessern. Vorfall und Maßnahmen dokumentieren, Verantwortliche informieren."),
        ],
        loesung: "Eindämmen, sauberen Stand verifizieren, isoliert wiederherstellen und prüfen, Ursache beheben und härten. Jede Phase wird dokumentiert; ein Restore ohne Test ist kein Wiederanlauf.",
      }),
    ],
  });

  /* ============================================================
     AP2 · Teil 2: Analyse und Entwicklung von Netzwerken
     ============================================================ */
  const ap2_2 = P({
    id: "ap2-analyse",
    titel: "AP2 Teil 2 – Analyse und Entwicklung von Netzwerken",
    art: "AP2",
    teil: 2,
    minuten: 90,
    quellen: ["IHK-Rahmenplan FISI, Lernfelder 6–9", "RFC 2328 (OSPFv2)", "IEEE 802.1D/802.1Q/802.3ad", "BSI IT-Grundschutz (NET.1)"],
    aufgaben: [
      A({
        id: "ap2-2-a1",
        titel: "Netzanalyse dreier Standorte",
        bereich: "Netzanalyse",
        typ: "ungebunden",
        aufgabe: "Ein Produktionsbetrieb hat drei Standorte, die über zwei Providerleitungen und ein VPN verbunden sind. Der Kern ist redundant aufgebaut, intern läuft OSPF. Seit der Erweiterung um eine Halle melden Anwender morgens lange Antwortzeiten. Analysieren Sie die Situation. Nennen Sie zwei mögliche Ursachen und je eine Messung, die sie bestätigt oder widerlegt.",
        teilaufgaben: [
          text(1, 5, "Ursache 1 mit passender Messung",
            "Eine plausible Ursache (z. B. Überlast, Asymmetrie, OSPF-Kosten) ist mit einer konkreten Messung verbunden.",
            "Überlast auf dem Uplink zur neuen Halle: Interface-Zähler, Auslastung und Fehlerraten am Uplink messen, dazu Ping-Latenz und Jitter zu Stoßzeiten. Bestätigt wird die Ursache durch hohe Auslastung und Warteschlangen am Interface."),
          text(2, 5, "Ursache 2 mit passender Messung",
            "Eine zweite, andere Ursache ist mit einer konkreten Messung verbunden.",
            "Ungünstige OSPF-Kosten oder ein asymmetrischer Pfad: `show ip ospf neighbor`, `show ip route` und Traceroute in beide Richtungen vergleichen. Eine Messung der Pfade und der Nachbarschaften zeigt, ob der Verkehr über die langsamere Leitung läuft."),
        ],
        loesung: "Zwei Ursachen aus Last, Routing/OSPF, Duplex/Fehlern, VPN oder DNS; je Ursache eine Messung, die die Vermutung falsifizieren kann. Die Morgenstunde deutet auf Lastspitzen oder Backup-/Anmeldeverkehr hin.",
      }),
      A({
        id: "ap2-2-a2",
        titel: "OSPFv2 einrichten und prüfen",
        bereich: "Routing",
        typ: "handlungsschritte",
        aufgabe: "Auf zwei Core-Routern soll OSPFv2 die internen Netze verteilen. Beschreiben Sie vier Handlungsschritte von der Aktivierung bis zur Prüfung.",
        teilaufgaben: [
          text(1, 5, "Schritt 1: Prozess und Router-ID",
            "Prozess, Router-ID und der Unterschied zu Netzwerkbefehlen sind richtig.",
            "`router ospf 1` aktivieren und eine eindeutige Router-ID setzen (`router-id 10.0.0.1`). Die Router-ID sollte eine stabile Loopback-Adresse sein."),
          text(2, 5, "Schritt 2: Netze bekanntgeben",
            "Network-Befehle mit Wildcard-Maske bzw. Interface-Aktivierung sind genannt; passive Interfaces werden bedacht.",
            "Die internen Netze mit `network <Netz> <Wildcard> area 0` bekanntgeben oder OSPF direkt am Interface aktivieren. Zugangs- und Endgeräte-Interfaces als `passive-interface` markieren."),
          text(3, 5, "Schritt 3: Nachbarschaft und Routen prüfen",
            "Nachbarschaftsstatus und Routentabelle werden mit Befehl genannt.",
            "`show ip ospf neighbor` prüfen (Status FULL), `show ip route ospf` und `show ip protocols` kontrollieren. Bei Problemen Hello-/Dead-Timer, Area und MTU vergleichen."),
          text(4, 5, "Schritt 4: Absichern und dokumentieren",
            "Authentifizierung, Kosten und Dokumentation sind genannt.",
            "OSPF-Authentifizierung (SHA) einrichten, Kosten bzw. Bandbreiten prüfen und die Konfiguration samt Netzplan dokumentieren. Änderungen nur mit Änderungsfenster und Rückfallplan."),
        ],
        loesung: "Vier Schritte: Prozess/Router-ID, Netze, Prüfung der Nachbarschaft, Absicherung/Doku. Ohne FULL-Nachbarschaft entstehen keine OSPF-Routen.",
      }),
      A({
        id: "ap2-2-a3",
        titel: "Adressplan berechnen",
        bereich: "Adressierung",
        typ: "kalkulation",
        aufgabe: "Aus dem Netz 10.20.0.0/16 sind vier Subnetze zu planen: 500, 120, 60 und 25 nutzbare Hosts. Die Subnetze werden fortlaufend vergeben; das erste beginnt bei 10.20.0.0. Berechnen Sie die vier Werte.",
        teilaufgaben: [
          zahl(1, 5, "Präfixlänge für 500 Hosts (nur die Zahl, z. B. 24)", 23, 0, "kleinstes ausreichendes Präfix",
            "/23 bietet 510 nutzbare Adressen (2^9 − 2) und ist damit das kleinste passende Präfix für 500 Hosts.", ""),
          zahl(2, 5, "Nutzbare Hosts in einem /25", 126, 0, "2^7 − 2 korrekt berechnet",
            "Ein /25 hat 7 Hostbits: 2^7 − 2 = 126 nutzbare Adressen.", ""),
          zahl(3, 5, "Broadcast-Adresse des Netzes 10.20.2.0/26 als letztes Oktett (nur die Zahl)", 63, 0, "Blockgröße und Broadcast korrekt bestimmt",
            "Ein /26 hat 64 Adressen; 10.20.2.0 bis 10.20.2.63, Broadcast ist 10.20.2.63.", ""),
          zahl(4, 5, "Nutzbare Hosts in einem /27", 30, 0, "2^5 − 2 korrekt berechnet",
            "Ein /27 hat 5 Hostbits: 2^5 − 2 = 30 nutzbare Adressen.", ""),
        ],
        loesung: "/23 für 500 Hosts · 126 nutzbare Hosts im /25 · Broadcast 10.20.2.63 im /26 · 30 nutzbare Hosts im /27. Erst Hostbedarf, dann Präfix, dann Netz- und Broadcastadresse.",
      }),
      A({
        id: "ap2-2-a4",
        titel: "Gebundene Aufgaben zu STP, LACP und MTU",
        bereich: "Switching",
        typ: "gebunden",
        aufgabe: "Wählen Sie je Aufgabe genau eine Antwort.",
        teilaufgaben: [
          auswahl(1, 5, "Wozu dient Spanning Tree (STP/RSTP) in einem vermaschten Switching-Netz?",
            ["Zur Vergabe von IP-Adressen.", "Zur Verhinderung von Schleifen durch Blockieren redundanter Pfade.", "Zur Verschlüsselung von VLAN-Trunks.", "Zur Priorisierung von VoIP-Paketen."], 1, "richtige Option",
            "STP/RSTP blockiert redundante Ports, sodass ein schleifenfreier Baum entsteht; bei Ausfall wird ein blockierter Pfad aktiv."),
          auswahl(2, 5, "Welcher Standard beschreibt das Bündeln mehrerer Links (Link Aggregation)?",
            ["IEEE 802.1Q", "IEEE 802.3ad (LACP)", "IEEE 802.1X", "IEEE 802.3af"], 1, "richtige Option",
            "IEEE 802.3ad bzw. LACP bündelt mehrere physische Links zu einem logischen Link; 802.1Q ist VLAN-Tagging, 802.1X ist Port-Authentifizierung."),
          auswahl(3, 5, "Welche Standard-MTU gilt für Ethernet-Frames ohne Jumbo Frames?",
            ["576 Byte", "1.024 Byte", "1.500 Byte", "9.000 Byte"], 2, "richtige Option",
            "Die Standard-MTU von Ethernet beträgt 1.500 Byte Nutzlast; 9.000 Byte sind Jumbo Frames und müssen auf allen Geräten im Pfad unterstützt werden."),
        ],
        loesung: "1: Schleifen verhindern · 2: 802.3ad/LACP · 3: 1.500 Byte.",
      }),
      A({
        id: "ap2-2-a5",
        titel: "Begründung von DMZ, Zonen und Redundanz",
        bereich: "Sicherheit",
        typ: "begruendung",
        aufgabe: "Begründen Sie drei Architekturentscheidungen für das Standortnetz.",
        teilaufgaben: [
          text(1, 5, "Warum eine DMZ für öffentlich erreichbare Dienste?",
            "Trennung vom LAN, kontrollierte Freigaben und Schadensbegrenzung sind genannt.",
            "Ein Webserver in der DMZ ist vom Internet erreichbar, aber nicht direkt ins interne LAN. Wird er kompromittiert, bleibt der Angreifer in einer kontrollierten Zone; Zugriffe ins LAN werden über eigene Firewall-Regeln freigegeben."),
          text(2, 5, "Warum getrennte Firewall-Zonen?",
            "Mindestfreigaben, Nachvollziehbarkeit und unterschiedliche Schutzbedarfe sind genannt.",
            "Zonen (Internet, DMZ, Verwaltung, Produktion, Gäste) setzen den Grundsatz der minimalen Freigabe um. Regeln lassen sich je Zone prüfen, protokollieren und ändern, ohne das ganze Netz anzufassen."),
          text(3, 5, "Warum redundante Kern- und Uplink-Pfade?",
            "Ausfallzeit, Produktion und Wiederanlauf sind genannt; ein Mechanismus wird beispielhaft benannt.",
            "Die Produktion darf bei Ausfall eines Switches oder Kabels nicht stehen. Redundante Pfade mit STP/RSTP oder LACP und zwei Providern verkürzen die Unterbrechung; die RTO wird planbar und die Verfügbarkeit steigt."),
        ],
        loesung: "DMZ begrenzt Schäden öffentlich erreichbarer Dienste. Zonen erzwingen minimale Freigaben und prüfbare Regeln. Redundanz macht Ausfälle kurz und planbar.",
      }),
      A({
        id: "ap2-2-a6",
        titel: "Paketverlust zwischen zwei Standorten",
        bereich: "Diagnose",
        typ: "handlungsschritte",
        aufgabe: "Zwischen Zentrale und Außenstelle treten Paketverluste und kurze Aussetzer auf. Beschreiben Sie vier Handlungsschritte einer systematischen Analyse.",
        teilaufgaben: [
          text(1, 5, "Schritt 1: Baseline messen",
            "Ping, Jitter und ein Langzeit-MTR sind genannt; die Messrichtung wird bedacht.",
            "Über mindestens 15 Minuten Ping mit Zeitstempel, Jitter und `mtr`/`traceroute` in beide Richtungen messen. So werden Muster (stoßweise, dauerhaft, richtungsabhängig) sichtbar."),
          text(2, 5, "Schritt 2: Pfad eingrenzen",
            "Hop-für-Hop-Messung und Vergleich der Providerstrecke sind genannt.",
            "Mit MTR je Hop Verlust und Latenz vergleichen. Steigt der Verlust ab einem bestimmten Router, liegt die Ursache dahinter; auf der letzten Meile den Provider und die VPN-Gegenstelle einbeziehen."),
          text(3, 5, "Schritt 3: Schnittstellen prüfen",
            "Fehlerzähler, Duplex, Auslastung und QoS werden genannt.",
            "Interface-Zähler (`show interfaces`, `ethtool -S`) auf CRC-, Runts- und Drop-Fehler prüfen. Duplex, Geschwindigkeit, MTU und Auslastung kontrollieren; QoS-Warteschlangen und Policing ansehen."),
          text(4, 5, "Schritt 4: Routing und Logs",
            "OSPF-Nachbarschaft, Pfadwechsel und Gerätelogs sind genannt; die Dokumentation folgt.",
            "`show ip ospf neighbor`, Routen und Ereignislogs prüfen: Wechselt der Pfad, flappt eine Nachbarschaft? Änderungen zeitlich mit den Aussetzern vergleichen. Ergebnis und Maßnahme dokumentieren, danach erneut messen."),
        ],
        loesung: "Messen, Pfad eingrenzen, Schnittstellen prüfen, Routing/Logs abgleichen. Wichtig ist eine Baseline und eine Gegenmessung nach der Änderung.",
      }),
    ],
  });

  DATEN.pruefung40 = {
    ap1: [ap1_1, ap1_2],
    ap2: [ap2_1, ap2_2],
    wiso: (DATEN.pruefung40 && DATEN.pruefung40.wiso) || [],
  };
})();
