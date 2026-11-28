"use strict";
/* ---------- Projektmappe 4.0 (FISI) ----------
   Der vollständige Projektweg: Lastenheft → Pflichtenheft → Nutzwertanalyse →
   Kalkulation/Angebot → Umsetzung → Doku → 15-min-Präsentation → 20-min-Fachgespräch.

     DATEN.projekt = {
       titel, fachrichtung, hinweis, quellen,
       phasen: [Phase, …],              // acht Phasen, zusammen 100 Punkte
       rubrik: {gesamtPunkte, zeilen},  // aus den Phasen abgeleitet
       vorlagen: [Vorlage, …]           // mindestens eine vollständige Projektvorlage
     }

   Phase = {id, nr, titel, punkte, bereich, typ, minuten, aufgabe, artefakt,
            loesung, bewertung:[{kriterium, punkte}]}
   Die Musterantworten (`loesung`) und die Vorlage sind Lösungen: Die Spielschicht zeigt
   sie erst nach dem Abschluss der Projektmappe. Deterministisch, ohne Uhr. */
(function(){
  const phase = (nr, id, titel, punkte, bereich, typ, minuten, artefakt, aufgabe, loesung, bewertung) =>
    ({nr, id, titel, punkte, bereich, typ, minuten, artefakt, aufgabe, loesung, bewertung});

  const phasen = [
    phase(1, "lastenheft", "Lastenheft", 10, "Projektierung", "ungebunden", 60,
      "Lastenheft mit Muss-/Kann-Kriterien und Abnahmekriterien",
      "Die Musterwerk GmbH betreibt zwei Standorte (Zentrale mit 90, Werk mit 30 Arbeitsplätzen). Die Standorte sind heute nur über eine unsichere Einzelverbindung verbunden; Server stehen dezentral, ein zentrales Backup fehlt. Erstellen Sie das Lastenheft: Ausgangslage, Ziele, Muss- und Kann-Kriterien sowie messbare Abnahmekriterien. Das Lastenheft beschreibt das WAS, nicht das WIE.",
      "Ausgangslage: zwei Standorte, 120 Arbeitsplätze, gewachsene Einzelverbindung, vier ältere Server, kein geprüftes Backup. Ziele: sichere Standortvernetzung, zentrale Datei- und Druckdienste, Verfügbarkeit 99,5 % während der Produktionszeit, Wiederanlaufzeit (RTO) 4 Stunden, Datenverlust (RPO) höchstens 1 Stunde, DSGVO-konforme Verarbeitung. Muss-Kriterien: 1-Gbit/s-Access, 10-Gbit/s-Core, getrennte Netze für Verwaltung/Produktion/Gäste, verschlüsselte Standortverbindung, zentrales Backup mit Restore-Test, Monitoring, Dokumentation. Kann-Kriterien: WLAN in Besprechungsräumen, VoIP-Bereitschaft, redundante Providerleitung. Abnahmekriterien: vier Wochen Pilotbetrieb ohne schwerwiegende Störung, alle Muss-Kriterien im Abnahmetest nachgewiesen, ein Restore innerhalb der RTO erfolgreich, Doku übergeben und abgenommen.",
      [
        {kriterium: "Ausgangslage, Ziele und Muss-Kriterien sind vollständig, widerspruchsfrei und prüfbar formuliert.", punkte: 5},
        {kriterium: "Abnahmekriterien sind messbar (Verfügbarkeit, RTO/RPO, Testverfahren) und nicht als Lösung formuliert.", punkte: 5},
      ]),
    phase(2, "pflichtenheft", "Pflichtenheft", 15, "Netzanalyse", "handlungsschritte", 90,
      "Pflichtenheft mit Topologie, Adress- und VLAN-Plan, Komponenten und Schnittstellen",
      "Leiten Sie aus dem Lastenheft das Pflichtenheft ab. Beschreiben Sie die technische Lösung: Topologie beider Standorte, Core und Access, Redundanz, VLAN- und IP-Plan, Server- und Backup-Konzept, Schnittstellen zu Provider und Firewall sowie den Abnahmetest. Das Pflichtenheft beschreibt das WIE und muss jedes Muss-Kriterium abdecken.",
      "Topologie: je Standort ein Core-Switch-Paar (Stack, LACP), Access-Switches mit 1 Gbit/s, Firewall-Paar, zwei Provideranschlüsse mit VPN/IPsec. Zentrale: zwei Virtualisierungshosts und ein NAS als gemeinsamer Speicher, Backup auf NAS und externen Speicher. VLANs: 10 Management, 20 Verwaltung, 30 Produktion, 40 Telefonie, 50 Gäste, 60 Server. IP-Plan: 10.10.0.0/16, je Standort ein /20, darin je VLAN ein /24; Management und Server mit statischen Adressen. Routing: OSPF im internen Netz, statische Default-Route zum Provider. Firewall-Zonen: Internet, DMZ, Verwaltung, Produktion, Gäste; Freigaben nur nach Bedarf. Schnittstellen: Provider-Übergabe (L3, /30), VPN-Tunnel zwischen den Firewalls, NAS per iSCSI. Abnahmetest: Durchgang aller Muss-Kriterien, Lasttest, Failover-Test, Restore-Test, Doku-Review.",
      [
        {kriterium: "Die technische Lösung deckt jedes Muss-Kriterium des Lastenhefts nachvollziehbar ab.", punkte: 5},
        {kriterium: "Topologie, Adress-/VLAN-Plan, Redundanz und Schnittstellen sind konkret und konsistent.", punkte: 5},
        {kriterium: "Der Abnahmetest ist beschrieben und prüft die vereinbarten Kriterien.", punkte: 5},
      ]),
    phase(3, "nutzwertanalyse", "Nutzwertanalyse", 15, "Wirtschaft", "kalkulation", 60,
      "Nutzwertanalyse mit Kriterien, Gewichten, Alternativen und gewichtetem Ergebnis",
      "Vergleichen Sie drei Varianten: A) Ist-Zustand erweitern und absichern, B) je Standort eigene Server mit VPN, C) zentrale Server und Standortvernetzung über VPN/SD-WAN. Legen Sie mindestens fünf Kriterien mit Gewichten fest, bewerten Sie die Varianten (1–5) und berechnen Sie den gewichteten Nutzwert. Begründen Sie die Empfehlung.",
      "Kriterien und Gewichte: Verfügbarkeit 30 %, Sicherheit 25 %, Betriebskosten 20 %, Skalierbarkeit 15 %, Umsetzungsaufwand 10 %. Bewertung A: 2/2/4/2/5 → 2,70. B: 4/4/3/3/3 → 3,55. C: 5/4/3/5/2 → 4,05. Variante C gewinnt: höchste Verfügbarkeit und Skalierbarkeit bei vertretbarem Aufwand. Die höheren Anlaufkosten werden durch geringere Betriebskosten und die zentrale Administration ausgeglichen; das Risiko wird über einen Pilotbetrieb und einen Rückfallplan begrenzt.",
      [
        {kriterium: "Kriterien und Gewichte sind begründet, vollständig und summieren sich zu 100 %.", punkte: 5},
        {kriterium: "Alle Alternativen sind anhand derselben Skala nachvollziehbar bewertet.", punkte: 5},
        {kriterium: "Das gewichtete Ergebnis ist korrekt berechnet und die Empfehlung daraus begründet.", punkte: 5},
      ]),
    phase(4, "kalkulation", "Kalkulation und Angebot", 15, "Wirtschaft", "kalkulation", 60,
      "Kostenschätzung und Angebot mit Positionen, Preis, Zahlungsbedingungen und Gewährleistung",
      "Kalkulieren Sie die Variante C. Bilden Sie Positionen für Hardware, Dienstleistungen und Material, berechnen Sie Netto- und Bruttosumme (19 % USt.) und erstellen Sie ein kurzes Angebot mit Lieferzeit, Zahlungsbedingungen und Gewährleistung.",
      "Hardware: 2 Core-Switches à 2.400 € = 4.800 €; 8 Access-Switches à 620 € = 4.960 €; 2 Firewalls à 1.850 € = 3.700 €; 2 Server à 4.200 € = 8.400 €; NAS 3.600 €; 12 Access-Points à 140 € = 1.680 €; 2 USV à 900 € = 1.800 €; Material 1.500 €. Hardware gesamt 30.440 €. Dienstleistungen: Planung 24 h × 95 € = 2.280 €; Installation 60 h × 75 € = 4.500 €; Migration 16 h × 95 € = 1.520 €; Schulung 8 h × 95 € = 760 €; Doku 12 h × 75 € = 900 €; Dienstleistungen 9.960 €. Zwischensumme 40.400 €, 3 % Rabatt auf Hardware (913,20 €) → netto 39.486,80 €. USt. 19 % = 7.502,49 €; brutto 46.989,29 €. Angebot: Lieferzeit 6 Wochen, Zahlung 14 Tage mit 2 % Skonto oder 30 Tage netto, Gewährleistung 24 Monate, Abnahme nach Pflichtenheft.",
      [
        {kriterium: "Die Positionen sind vollständig, plausibel und den Gewerken zugeordnet.", punkte: 5},
        {kriterium: "Netto-, Rabatt- und Bruttorechnung sind korrekt und nachvollziehbar.", punkte: 5},
        {kriterium: "Das Angebot enthält Lieferzeit, Zahlungsbedingungen, Gewährleistung und Abnahmebezug.", punkte: 5},
      ]),
    phase(5, "umsetzung", "Umsetzung", 15, "Betrieb", "handlungsschritte", 90,
      "Umsetzungsplan mit Arbeitspaketen, Meilensteinen, Migration und Rückfallplan",
      "Planen Sie die Umsetzung in Arbeitspaketen mit Meilensteinen. Beschreiben Sie die Migration der Standorte, den Test- und Abnahmebetrieb, die Schulung der Mitarbeitenden und einen Rückfallplan bei einem Scheitern der Migration.",
      "Arbeitspakete: 1) Bestandsaufnahme und Detailplanung (2 Wochen), 2) Beschaffung und Aufbau der Zentrale (3 Wochen), 3) Aufbau Werk und VPN (2 Wochen), 4) Migration Verwaltung (1 Woche), 5) Migration Produktion in einem Wartungsfenster (1 Woche), 6) Test- und Abnahmebetrieb (4 Wochen), 7) Schulung und Übergabe (1 Woche). Meilensteine: Core steht, VPN steht, alle Clients migriert, Abnahmetest bestanden, Doku übergeben. Migration: je Abteilung mit vorbereiteten Profilen, Altgeräte bleiben eine Woche als Rückfall, Änderungen außerhalb der Produktionszeit. Rückfallplan: alte Verbindung und alte Server bleiben bis zur Abnahme betriebsbereit; definierte Entscheidungspunkte und ein Verantwortlicher. Schulung: Kurzworkshop je Standort, Kurzanleitung, Ansprechpartner.",
      [
        {kriterium: "Arbeitspakete, Abhängigkeiten und Meilensteine sind vollständig und realistisch.", punkte: 5},
        {kriterium: "Migration, Testbetrieb und Abnahme sind schrittweise und ohne Produktionsausfall geplant.", punkte: 5},
        {kriterium: "Ein belastbarer Rückfallplan mit Entscheidungspunkten ist beschrieben.", punkte: 5},
      ]),
    phase(6, "doku", "Dokumentation", 10, "Betrieb", "ungebunden", 60,
      "As-built-Dokumentation, Betriebshandbuch und Backup-/Restore-Nachweis",
      "Erstellen Sie die Gliederung der Projekt- und Betriebsdokumentation. Nennen Sie die Inhalte, die für einen dauerhaften Betrieb und eine Übergabe an Kollegen erforderlich sind, und beschreiben Sie den Nachweis eines erfolgreichen Restore-Tests.",
      "Gliederung: 1) Netzplan (Topologie, Standorte, Redundanz), 2) VLAN- und IP-Adressplan mit Reservierungen, 3) Geräte- und Komponentenliste mit Seriennummern und Garantie, 4) Konfigurationsstände und Backup der Konfigurationen, 5) Serverrollen und Dienste, 6) Firewall-Regeln und Zonen, 7) Backup-Konzept und Restore-Anleitung, 8) Monitoring und Alarmierung, 9) Änderungs- und Störungsprozess, 10) Übergabeprotokoll. Restore-Nachweis: Datum, Quelle, Ziel, Wiederherstellungszeit, Integritätsprüfung, verantwortliche Person, Abweichungen und Maßnahmen.",
      [
        {kriterium: "Die Gliederung deckt Netz, Adressen, Geräte, Konfigurationen, Dienste, Sicherheit und Betrieb ab.", punkte: 5},
        {kriterium: "Der Restore-Test ist mit Datum, Dauer, Prüfung und Verantwortlichkeit nachweisbar beschrieben.", punkte: 5},
      ]),
    phase(7, "praesentation", "Präsentation (15 Minuten)", 10, "Projektierung", "begruendung", 45,
      "15-minütige Präsentation mit Agenda, Medien und Schlussfolgerung",
      "Strukturieren Sie die 15-minütige Präsentation Ihrer Projektmappe. Legen Sie die Zeitanteile fest, nennen Sie die Medien und bereiten Sie eine Schlussfolgerung mit Ausblick vor. Beachten Sie, dass die Präsentation das Ergebnis zeigt, nicht die gesamte Projektgeschichte.",
      "Agenda (15 min): 0–2 min Anlass und Ziele; 2–6 min Anforderungen und Lösung; 6–10 min Nutzwertanalyse und Wirtschaftlichkeit; 10–13 min Umsetzung, Risiken und Abnahme; 13–15 min Ergebnis, Ausblick und Fragen. Medien: Foliensatz mit Netzplan, Nutzwerttabelle und Terminplan; ein Live-Demo oder Screenshot des Monitoring-Dashboards; Handout mit Kennzahlen. Schluss: Variante C ist wirtschaftlich und erfüllt die Muss-Kriterien; offene Punkte sind WLAN-Ausbau und VoIP-Migration. Probfolien: maximal 12 Folien, eine Kernaussage je Folie, Zeitpuffer von einer Minute.",
      [
        {kriterium: "Die Agenda passt zu 15 Minuten, hat klare Zeitanteile und eine nachvollziehbare Dramaturgie.", punkte: 5},
        {kriterium: "Medien und Schlussfolgerung stützen die Kernaussage; Ergebnis und Ausblick sind genannt.", punkte: 5},
      ]),
    phase(8, "fachgespraech", "Fachgespräch (20 Minuten)", 10, "Sicherheit", "begruendung", 60,
      "Vorbereitung auf das 20-minütige Fachgespräch mit Begründungen und Alternativen",
      "Bereiten Sie das 20-minütige Fachgespräch vor. Wählen Sie vier Fragen, die ein Prüfer zu Ihrer Projektmappe stellen könnte (Entscheidung, Risiko, Alternative, Wirtschaftlichkeit), und formulieren Sie belastbare Antworten mit Begründung und Quellenbezug.",
      "Frage 1 – Warum Variante C und nicht B? Zentrale Administration, höhere Verfügbarkeit und Skalierbarkeit; die Mehrkosten werden durch geringere Betriebskosten und kürzere Wiederanlaufzeit ausgeglichen. Frage 2 – Welches Risiko ist am größten? Die Migration der Produktion; Gegenmaßnahme: Wartungsfenster, Rückfallplan, Pilottest. Frage 3 – Welche Alternative hätten Sie bei kleinerem Budget gewählt? Variante B mit schrittweiser Zentralisierung; dann wäre die Verfügbarkeit geringer und der Betriebsaufwand höher. Frage 4 – Wie weisen Sie Wirtschaftlichkeit und Sicherheit nach? Nutzwertanalyse, Angebotskalkulation, Restore-Test, Monitoring-Berichte und Abnahmeprotokoll; Quellen: IHK-Rahmenplan, BSI IT-Grundschutz, Herstellerdokumentation. Im Gespräch: ruhig bleiben, Annahmen offenlegen, Grenzen der eigenen Lösung benennen.",
      [
        {kriterium: "Die Antworten begründen Entscheidungen, nennen Risiken und Alternativen und bleiben fachlich korrekt.", punkte: 5},
        {kriterium: "Quellen, Kennzahlen und Grenzen der Lösung werden nachvollziehbar benannt.", punkte: 5},
      ]),
  ];

  const rubrikZeilen = phasen.map(p => ({phaseId: p.id, titel: p.titel, punkte: p.punkte, kriterien: p.bewertung}));
  const gesamtPunkte = phasen.reduce((n, p) => n + p.punkte, 0);

  const vorlage = {
    id: "musterwerk-standortnetz",
    titel: "Musterprojekt: Standortvernetzung und Serverkonsolidierung der Musterwerk GmbH",
    kontext: "Zwei Standorte, 120 Arbeitsplätze, vier ältere Server, keine belastbare Standortverbindung und kein geprüftes Backup. Ziel ist ein sicheres, zentral administriertes Netz mit planbarer Wiederanlaufzeit.",
    phasen: {
      lastenheft: phasen[0].loesung,
      pflichtenheft: phasen[1].loesung,
      nutzwertanalyse: {
        kriterien: [
          {name: "Verfügbarkeit", gewicht: 30},
          {name: "Sicherheit", gewicht: 25},
          {name: "Betriebskosten", gewicht: 20},
          {name: "Skalierbarkeit", gewicht: 15},
          {name: "Umsetzungsaufwand", gewicht: 10},
        ],
        varianten: [
          {name: "A – Ist-Zustand erweitern", werte: [2, 2, 4, 2, 5], nutzwert: 2.70},
          {name: "B – Server je Standort mit VPN", werte: [4, 4, 3, 3, 3], nutzwert: 3.55},
          {name: "C – Zentrale Server, VPN/SD-WAN", werte: [5, 4, 3, 5, 2], nutzwert: 4.05},
        ],
        empfehlung: "Variante C: höchste Verfügbarkeit und Skalierbarkeit bei vertretbarem Aufwand; Pilotbetrieb und Rückfallplan begrenzen das Migrationsrisiko.",
      },
      kalkulation: {
        positionen: [
          {position: "2 Core-Switches", menge: 2, einzelpreis: 2400, summe: 4800},
          {position: "8 Access-Switches", menge: 8, einzelpreis: 620, summe: 4960},
          {position: "2 Firewalls", menge: 2, einzelpreis: 1850, summe: 3700},
          {position: "2 Server", menge: 2, einzelpreis: 4200, summe: 8400},
          {position: "NAS", menge: 1, einzelpreis: 3600, summe: 3600},
          {position: "12 Access-Points", menge: 12, einzelpreis: 140, summe: 1680},
          {position: "2 USV", menge: 2, einzelpreis: 900, summe: 1800},
          {position: "Material", menge: 1, einzelpreis: 1500, summe: 1500},
          {position: "Planung", menge: 24, einzelpreis: 95, summe: 2280},
          {position: "Installation", menge: 60, einzelpreis: 75, summe: 4500},
          {position: "Migration", menge: 16, einzelpreis: 95, summe: 1520},
          {position: "Schulung", menge: 8, einzelpreis: 95, summe: 760},
          {position: "Dokumentation", menge: 12, einzelpreis: 75, summe: 900},
        ],
        zwischensumme: 40400,
        rabatt: 913.2,
        netto: 39486.8,
        umsatzsteuer: 7502.49,
        brutto: 46989.29,
        angebot: "Lieferzeit 6 Wochen; Zahlung 14 Tage mit 2 % Skonto oder 30 Tage netto; Gewährleistung 24 Monate; Abnahme nach Pflichtenheft.",
      },
      umsetzung: phasen[4].loesung,
      doku: phasen[5].loesung,
      praesentation: {
        minuten: 15,
        agenda: [
          {von: 0, bis: 2, inhalt: "Anlass, Ziele, Auftrag"},
          {von: 2, bis: 6, inhalt: "Anforderungen und technische Lösung"},
          {von: 6, bis: 10, inhalt: "Nutzwertanalyse und Wirtschaftlichkeit"},
          {von: 10, bis: 13, inhalt: "Umsetzung, Risiken, Abnahme"},
          {von: 13, bis: 15, inhalt: "Ergebnis, Ausblick, Fragen"},
        ],
        medien: ["Foliensatz mit Netzplan", "Nutzwerttabelle", "Terminplan", "Monitoring-Screenshot", "Handout mit Kennzahlen"],
        kernaussage: "Variante C erfüllt alle Muss-Kriterien wirtschaftlich; offene Punkte sind WLAN-Ausbau und VoIP-Migration.",
      },
      fachgespraech: {
        minuten: 20,
        fragen: [
          {frage: "Warum Variante C und nicht B?", antwort: "Zentrale Administration, höhere Verfügbarkeit und Skalierbarkeit; Mehrkosten werden durch geringere Betriebskosten und kürzere Wiederanlaufzeit ausgeglichen."},
          {frage: "Welches Risiko ist am größten?", antwort: "Die Migration der Produktion; Gegenmaßnahmen sind Wartungsfenster, Pilottest und Rückfallplan."},
          {frage: "Welche Alternative bei kleinerem Budget?", antwort: "Variante B mit schrittweiser Zentralisierung; geringere Verfügbarkeit und höherer Betriebsaufwand."},
          {frage: "Wie weisen Sie Wirtschaftlichkeit und Sicherheit nach?", antwort: "Nutzwertanalyse, Angebotskalkulation, Restore-Test, Monitoring-Berichte und Abnahmeprotokoll; Quellen: IHK-Rahmenplan, BSI IT-Grundschutz."},
        ],
        hinweis: "Annahmen offenlegen, Grenzen der eigenen Lösung benennen und Quellen nennen.",
      },
    },
  };

  DATEN.projekt = {
    titel: "Projektmappe FISI – vom Lastenheft bis zum Fachgespräch",
    fachrichtung: "Fachinformatiker Systemintegration",
    hinweis: "Acht Phasen, zusammen 100 Punkte. Die Musterantworten und die vollständige Vorlage erscheinen erst nach dem Abschluss der eigenen Projektmappe.",
    quellen: ["IHK-Rahmenplan FISI", "FIAusbV", "BSI IT-Grundschutz", "DIN 69901 (Projektmanagement)", "VOB/B bzw. BGB bei Werkverträgen"],
    phasen,
    rubrik: {gesamtPunkte, zeilen: rubrikZeilen},
    vorlagen: [vorlage],
  };
})();
