# ToDo – 4.2 „Arbeitsplatz und Einstieg“

Stand 30.11.2026. Reihenfolge = Nutzerwirkung, nicht Technik.

## Erledigt in dieser Runde

- [x] **Simulation raus aus der 300-px-Spalte.** Großes In-App-Overlay (Flugschreiber) mit
      Ereignisliste, Detailspalte, Filter und Transport; erster Ping öffnet es sofort.
- [x] **Terminal raus aus dem Dock.** Eigenes Gerätefenster (ca. 1020 px), geöffnet aus dem
      Inspektor; Vorlagen für Windows/Linux/IOS mit „Einfügen“.
- [x] **Inspektor zeigt Konfiguration zuerst.** PC/Notebook starten im Reiter „Adresse“;
      IP, Maske, Gateway, DNS, DHCP und IPv6 stehen direkt sichtbar. Der Analyse-Leitfaden ist
      eine eingeklappte Hilfe darunter.
- [x] **Topbar statt Seitenleiste.** Primäre Punkte direkt, „Lernen“/„Mehr“ als Gruppen; bei
      ≤ 1100 px ein Menü-Knopf mit allen Ansichten.
- [x] **Heute aufgeräumt.** „Letzte Sitzung“ und „Klassenraum“ entfernt; zweispaltiges Raster,
      Lagebild über die volle Breite, mehr Höhe statt Leerraum.
- [x] **Lehrkraft getrennt.** Eigener Menüpunkt nur im Lehrkraftmodus (Einstellungen);
      kein Klassenraum-Code mehr auf der Startseite.
- [x] **Kurzauftrag im Labor.** Zugeklappt eine Zeile (Symptom), aufgeklappt Ziel und erster
      OSI-Schritt; ausblendbar – kein Blindstart, aber auch keine Dauerwerbung.
- [x] **Inspector entrümpelt.** Doppelter „Inspektor“-Titel entfernt; Portzeilen sind
      zugeklappt (nur Zustand/VLAN-Chips) und öffnen per Klick die Felder; Adressfelder stehen
      im schmalen Dock untereinander. Vorbild: Progressive Disclosure (NN/g) und Inspector-Panels
      in Design-Werkzeugen.
- [x] **Hilfen zurückgenommen.** Fernwartungsschritte und Kurzauftrag sind Disclosure-Elemente;
      der Analyse-Leitfaden bleibt eine eingeklappte Hilfe am Ende.
- [x] **Recherche als Grundlage.** NN/g „Progressive Disclosure“ (wenige Kernoptionen zuerst,
      Rest auf Anfrage) und „Accordions“ (nur für selten gebrauchte Details, nicht für den
      Hauptweg) sind die Leitplanken für die nächsten Umbauten.
- [x] **Fernwartung entschärft.** Kein verdecktes Netz mehr; ein Streifen unter dem Auftrag nennt
      Gerät, Freigabe und Symptom, zeigt drei Schritte und öffnet Terminal oder Inspektor.

## Offen / als Nächstes

- [ ] **Fernwartung: Feinschliff.** Der Streifen steht; offen ist die Einbindung in die Akte
      (Sitzungsprotokoll, Kundenfreigabe) und ein kurzer Abschluss-Check nach der Abnahme.
- [ ] **Konsolenansicht weiter beruhigen.** Gruppen je Befehl, Suche, „Nur Fehler“, Kopieren
      und einklappbare Hilfe sind gebaut; offen sind Syntaxhervorhebung und ein fester
      „Nächster Befehl“-Streifen.
- [ ] **Geräte-GUI vollständig.** Router: Schnittstellen, statische Route und DHCP-Pool sind
      Formulare; Switch: Ports/VLAN/Trunk. Offen bleiben ACL-Regeln und NAT als komfortable
      Formulare sowie eine geführte Erstkonfiguration je Gerät.
- [ ] **Onboarding pro Auftrag.** Der Kurzauftrag ist zugeklappt da; zusätzlich ein einmaliger,
      kurzer „So arbeitest du“-Dialog beim ersten Auftrag jeder Stufe (nicht bei jedem Ticket).
- [ ] **Tests für die neue Oberfläche.** Overlay öffnen/schließen, Topbar-Menü bei 720,
      Lehrkraftmodus, Kurzauftrag ausblenden.
- [ ] **Tastatur und Screenreader** für Overlay, Terminalfenster und Topbar-Menü prüfen.
