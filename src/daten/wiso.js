"use strict";
/* ---------- WiSo 4.0: drei vollständige Prüfungssätze à 20 Fragen ----------
   Wirtschafts- und Sozialkunde für FISI, 60 Minuten je Satz, 100 Punkte.
   Sechs Bereiche (IHK-Rahmenplan / KMK-Rahmenlehrplan):
     B1 Berufsbildung und Arbeitsrecht
     B2 Betriebsorganisation
     B3 Sicherheit und Gesundheitsschutz
     B4 Umweltschutz
     B5 Wirtschaft und Soziales
     B6 Markt und Kunden

   Datenform wie DATEN.pruefung40.ap1/ap2: jede Aufgabe trägt
   id, titel, punkte, bereich, typ, aufgabe, teilaufgaben, loesung, bewertung.
   Jede Frage ist eine gebundene Aufgabe mit vier Antwortoptionen; `richtig` ist der
   0-basierte Index der richtigen Option. Quellen stehen in der Lösung (BBiG, ArbSchG,
   BetrVG, KrWG, DSGVO, HGB, IHK-Rahmenplan). Deterministisch, ohne Uhr. */
(function(){
  const BEREICHE = [
    "Berufsbildung und Arbeitsrecht",
    "Betriebsorganisation",
    "Sicherheit und Gesundheitsschutz",
    "Umweltschutz",
    "Wirtschaft und Soziales",
    "Markt und Kunden",
  ];
  const f = (bereich, aufgabe, optionen, richtig, loesung) => ({bereich, aufgabe, optionen, richtig, loesung});
  function A(o){
    o.punkte = o.teilaufgaben.reduce((n, t) => n + t.punkte, 0);
    o.bewertung = o.teilaufgaben.map(t => ({kriterium: t.kriterium, punkte: t.punkte}));
    return o;
  }
  function satz(id, titel, fragen){
    const aufgaben = fragen.map((q, i) => A({
      id: id + "-f" + String(i + 1).padStart(2, "0"),
      titel: "Frage " + (i + 1),
      bereich: q.bereich,
      typ: "gebunden",
      aufgabe: q.aufgabe,
      teilaufgaben: [{
        nr: 1, punkte: 5, art: "auswahl", aufgabe: q.aufgabe,
        optionen: q.optionen, richtig: q.richtig, kriterium: "richtige Antwort",
        loesung: q.loesung,
      }],
      loesung: q.loesung,
    }));
    return {id, titel, art: "WiSo", minuten: 60, punkte: aufgaben.reduce((n, a) => n + a.punkte, 0), bereiche: BEREICHE.slice(), aufgaben};
  }

  /* ============================================================
     Satz 1
     ============================================================ */
  const s1 = satz("wiso-satz-1", "WiSo – Prüfungssatz 1", [
    f(BEREICHE[0], "Wie lange darf die Probezeit in einem Ausbildungsverhältnis nach BBiG höchstens dauern?",
      ["1 Monat", "3 Monate", "4 Monate", "6 Monate"], 2,
      "Höchstens vier Monate (§ 20 BBiG). Die Probezeit kann verkürzt, aber nicht verlängert werden."),
    f(BEREICHE[0], "In welcher Form muss der Berufsausbildungsvertrag vor Beginn der Ausbildung vorliegen?",
      ["Mündlich genügt.", "In Textform, spätestens vor Beginn der Ausbildung.", "Erst nach der Probezeit schriftlich.", "Nur als notarielle Urkunde."], 1,
      "Der wesentliche Inhalt ist spätestens vor Beginn der Ausbildung in Textform niederzulegen (§ 11 BBiG); die Eintragung in das Verzeichnis erfolgt bei der zuständigen Stelle."),
    f(BEREICHE[0], "Mit welcher Frist kann ein Auszubildender nach der Probezeit ordentlich kündigen?",
      ["Zwei Wochen", "Vier Wochen", "Drei Monate", "Nur fristlos"], 1,
      "Auszubildende können nach der Probezeit mit einer Frist von vier Wochen kündigen (§ 22 Abs. 2 BBiG); die Kündigung muss schriftlich erfolgen und den Grund nennen."),
    f(BEREICHE[0], "Auf welcher gesetzlichen Grundlage werden Jugend- und Auszubildendenvertretungen (JAV) gebildet?",
      ["BBiG", "BetrVG", "ArbGG", "HGB"], 1,
      "Die JAV ist im Betriebsverfassungsgesetz geregelt (§§ 60 ff. BetrVG). Sie vertritt die Interessen der jugendlichen Beschäftigten und Auszubildenden."),
    f(BEREICHE[1], "Was umfasst eine Prokura?",
      ["Nur die Annahme von Waren.", "Eine umfassende handelsrechtliche Vollmacht für alle Rechtsgeschäfte des Handelsgewerbes.", "Nur die Vertretung vor Gericht.", "Die Befugnis, Arbeitsverträge zu kündigen."], 1,
      "Die Prokura ist eine umfassende, im Handelsregister eingetragene Vollmacht (§§ 48–53 HGB). Sie umfasst alle Rechtsgeschäfte, die der Betrieb eines Handelsgewerbes mit sich bringt."),
    f(BEREICHE[1], "Was regelt die Aufbauorganisation eines Betriebes?",
      ["Den zeitlichen Ablauf von Arbeitsprozessen.", "Aufgaben, Stellen und Weisungsbeziehungen.", "Nur die Höhe der Löhne.", "Die Buchführung des Unternehmens."], 1,
      "Die Aufbauorganisation legt Aufgaben, Stellen, Abteilungen und Weisungsbeziehungen fest. Die Ablauforganisation regelt dagegen die zeitliche und räumliche Reihenfolge der Arbeit."),
    f(BEREICHE[1], "Welche Aussage zur GmbH ist richtig?",
      ["Die Gesellschafter haften unbeschränkt mit ihrem Privatvermögen.", "Die Haftung ist grundsätzlich auf das Gesellschaftsvermögen beschränkt; das Mindeststammkapital beträgt 25.000 €.", "Eine GmbH braucht mindestens sieben Gesellschafter.", "Die GmbH ist keine juristische Person."], 1,
      "Die GmbH ist eine juristische Person mit beschränkter Haftung; das Mindeststammkapital beträgt 25.000 € (§ 5 GmbHG). Für die Gründung genügt eine Person."),
    f(BEREICHE[2], "Was muss der Arbeitgeber nach dem Arbeitsschutzgesetz vor Tätigkeiten mit Gefährdungen erstellen?",
      ["Eine Gewinnprognose", "Eine Gefährdungsbeurteilung", "Ein Handelsregisterauszug", "Eine Bilanz"], 1,
      "Der Arbeitgeber muss die mit der Arbeit verbundenen Gefährdungen beurteilen und daraus Schutzmaßnahmen ableiten (§ 5 ArbSchG). Die Beurteilung ist regelmäßig zu überprüfen."),
    f(BEREICHE[2], "Wie sind Flucht- und Rettungswege zu behandeln?",
      ["Sie dürfen mit Material belegt werden, wenn genug Platz bleibt.", "Sie müssen frei, deutlich gekennzeichnet und jederzeit nutzbar sein.", "Sie werden nur bei einer Brandschutzprüfung freigeräumt.", "Sie dürfen verschlossen werden, wenn der Schlüssel aushängt."], 1,
      "Flucht- und Rettungswege müssen ständig frei, gut sichtbar gekennzeichnet und im Notfall nutzbar sein. Verstellte oder verschlossene Wege gefährden Menschen und verstoßen gegen den Brandschutz."),
    f(BEREICHE[2], "Wohin wird ein Arbeitsunfall mit mehr als drei Tagen Arbeitsunfähigkeit gemeldet?",
      ["An das Finanzamt", "An die zuständige Berufsgenossenschaft bzw. den Unfallversicherungsträger", "An das Handelsregister", "An die Verbraucherzentrale"], 1,
      "Der Arbeitgeber erstattet eine Unfallanzeige an den zuständigen Unfallversicherungsträger; bei tödlichen Unfällen oder mehreren Verletzten gelten kürzere Fristen. Grundlage ist das SGB VII."),
    f(BEREICHE[3], "Wie sind ausgediente Elektrogeräte zu entsorgen?",
      ["Über den Restmüll", "Getrennt sammeln und über die Rücknahme bzw. Sammelstelle entsorgen", "Über die Toilette", "Zerkleinert im Biomüll"], 1,
      "Elektro- und Elektronikaltgeräte gehören nicht in den Restmüll. Hersteller und Handel sind zur Rücknahme verpflichtet; die getrennte Sammlung ermöglicht Recycling und verhindert Schadstoffeinträge (ElektroG)."),
    f(BEREICHE[3], "In welcher Reihenfolge ist Abfall nach dem Kreislaufwirtschaftsgesetz zu behandeln?",
      ["Beseitigen, Verbrennen, Recyceln, Vermeiden", "Vermeiden, Wiederverwendung vorbereiten, Recycling, sonstige Verwertung, Beseitigen", "Recyceln, Vermeiden, Beseitigen, Wiederverwenden", "Sammeln, Verbrennen, Deponieren, Vermeiden"], 1,
      "Die Abfallhierarchie (§ 6 KrWG): Vermeidung, Vorbereitung zur Wiederverwendung, Recycling, sonstige Verwertung, Beseitigung. Die Beseitigung steht am Ende."),
    f(BEREICHE[3], "Welche Maßnahme senkt den Energieverbrauch eines Serverraums am wirksamsten?",
      ["Mehr Geräte im selben Raum unterbringen", "Kühlluft gezielt führen (Kalt-/Warmgang) und bedarfsgerecht kühlen", "Die Kühlung dauerhaft auf Maximum stellen", "Alle Lüfter abschalten"], 1,
      "Getrennte Kalt- und Warmgänge sowie eine bedarfsgerechte Regelung vermeiden Kühlluftverluste und senken den Strombedarf. Dauerhaft maximale Kühlung erhöht den Verbrauch."),
    f(BEREICHE[4], "Welche Beiträge werden bei einem sozialversicherungspflichtigen Beschäftigten vom Bruttolohn abgezogen?",
      ["Nur die Einkommensteuer", "Arbeitnehmeranteile zur Sozialversicherung und Lohnsteuer", "Nur der Arbeitgeberanteil", "Nur die Beiträge zur Unfallversicherung"], 1,
      "Vom Bruttolohn werden Lohnsteuer und der Arbeitnehmeranteil zur Sozialversicherung abgezogen; der Arbeitgeber trägt einen eigenen Anteil. Die Unfallversicherung zahlt allein der Arbeitgeber."),
    f(BEREICHE[4], "Wer schließt einen Tarifvertrag ab?",
      ["Einzelne Arbeitnehmer und der Arbeitgeber", "Gewerkschaften und Arbeitgeber bzw. Arbeitgeberverbände", "Nur der Betriebsrat", "Die Industrie- und Handelskammer"], 1,
      "Tarifverträge werden zwischen Gewerkschaften und Arbeitgebern bzw. Arbeitgeberverbänden geschlossen (§ 2 TVG). Sie regeln Mindestarbeitsbedingungen."),
    f(BEREICHE[4], "Was bedeutet eine Inflation für Verbraucher?",
      ["Die Kaufkraft des Geldes steigt.", "Die Kaufkraft des Geldes sinkt, weil Güter teurer werden.", "Die Löhne sinken automatisch.", "Die Zinsen bleiben immer gleich."], 1,
      "Bei Inflation steigt das Preisniveau; für denselben Geldbetrag lassen sich weniger Güter kaufen. Die Kaufkraft sinkt, wenn die Löhne nicht im gleichen Maß steigen."),
    f(BEREICHE[4], "Welche Versicherung gehört nicht zu den fünf Säulen der gesetzlichen Sozialversicherung?",
      ["Krankenversicherung", "Pflegeversicherung", "Private Haftpflichtversicherung", "Rentenversicherung"], 2,
      "Die fünf Säulen sind Kranken-, Pflege-, Renten-, Arbeitslosen- und Unfallversicherung. Die private Haftpflichtversicherung ist keine gesetzliche Sozialversicherung."),
    f(BEREICHE[5], "Was kennzeichnet ein Oligopol?",
      ["Viele Anbieter und viele Nachfrager", "Wenige Anbieter stehen vielen Nachfragern gegenüber", "Nur ein Anbieter beherrscht den Markt", "Es gibt keinen Wettbewerb und keine Preise"], 1,
      "Im Oligopol teilen sich wenige Anbieter den Markt; ihr Verhalten beeinflusst den Preis stark. Ein einziger Anbieter wäre ein Monopol."),
    f(BEREICHE[5], "Was bedeutet die Zahlungsbedingung „2 % Skonto bei Zahlung innerhalb von 10 Tagen, netto 30 Tage“?",
      ["2 % Aufschlag bei späterer Zahlung", "2 % Rabatt bei Zahlung innerhalb von 10 Tagen, sonst voller Betrag nach 30 Tagen", "10 % Rabatt bei Zahlung nach 30 Tagen", "Verzugszinsen ab dem ersten Tag"], 1,
      "Skonto ist ein Preisnachlass für schnelle Zahlung: 2 % Abzug bei Zahlung binnen 10 Tagen; ohne Abzug ist der Rechnungsbetrag nach 30 Tagen fällig."),
    f(BEREICHE[5], "Was ist das Ziel von Customer-Relationship-Management (CRM)?",
      ["Kundenbeziehungen langfristig und profitabel zu gestalten", "Die Lagerhaltung zu minimieren", "Nur die Lohnbuchhaltung zu vereinfachen", "Produkte ohne Marktforschung zu entwickeln"], 0,
      "CRM bündelt Kundendaten und -prozesse, um Beziehungen zu pflegen, Kunden zu binden und Verkäufe zu verbessern. Es ist keine Lager- oder Lohnsoftware."),
  ]);

  /* ============================================================
     Satz 2
     ============================================================ */
  const s2 = satz("wiso-satz-2", "WiSo – Prüfungssatz 2", [
    f(BEREICHE[0], "Wer stellt Auszubildende für den Berufsschulunterricht frei?",
      ["Die Berufsschule selbst", "Der Ausbildende", "Die IHK", "Die Krankenkasse"], 1,
      "Der Ausbildende hat Auszubildende für die Teilnahme am Berufsschulunterricht freizustellen (§ 15 BBiG). Die Freistellung ist Teil der Ausbildungspflicht."),
    f(BEREICHE[0], "Was gilt für den schriftlichen oder elektronischen Ausbildungsnachweis?",
      ["Er ist freiwillig.", "Er ist regelmäßig zu führen und der Ausbildende muss ihn prüfen.", "Er wird nur am Ende der Ausbildung einmal ausgefüllt.", "Er ersetzt das Berufsschulzeugnis."], 1,
      "Auszubildende führen den Ausbildungsnachweis regelmäßig; der Ausbildende prüft ihn (§ 13 Nr. 7 BBiG). Der Nachweis dokumentiert den Ausbildungsverlauf."),
    f(BEREICHE[0], "Welche Pflicht hat der Ausbildende nach § 14 BBiG?",
      ["Er muss dem Auszubildenden ein eigenes Büro stellen.", "Er muss dafür sorgen, dass die Ausbildung planmäßig und fachlich geordnet erfolgt.", "Er darf nur Personen mit Hochschulabschluss ausbilden.", "Er muss die Berufsschulnoten selbst festlegen."], 1,
      "Der Ausbildende muss die Ausbildungsinhalte planmäßig, zeitlich und sachlich geordnet vermitteln und die nötigen Mittel bereitstellen (§ 14 BBiG). Dazu gehört auch die Fürsorgepflicht."),
    f(BEREICHE[0], "Wann hat der Betriebsrat bei einer Einstellung mitzubestimmen?",
      ["Nie", "Vor der Einstellung, wenn ein Betriebsrat besteht und die gesetzlichen Voraussetzungen vorliegen", "Erst nach Ablauf der Probezeit", "Nur bei Führungskräften"], 1,
      "Der Betriebsrat ist vor einer Einstellung zu unterrichten und kann unter den Voraussetzungen des § 99 BetrVG die Zustimmung verweigern. Das Mitbestimmungsrecht besteht unabhängig von der Probezeit."),
    f(BEREICHE[1], "Worin unterscheidet sich die Handlungsvollmacht von der Prokura?",
      ["Sie ist enger begrenzt und umfasst nur die üblichen Geschäfte eines Handlungszweigs.", "Sie ist immer umfassender als die Prokura.", "Sie gilt nur für den Inhaber selbst.", "Sie muss notariell beurkundet werden."], 0,
      "Die Handlungsvollmacht (§ 54 HGB) erlaubt die gewöhnlichen Geschäfte eines Handlungszweigs; die Prokura ist die umfassende Vollmacht und wird im Handelsregister eingetragen."),
    f(BEREICHE[1], "Was beschreibt die Leitungsspanne?",
      ["Die Anzahl der unterstellten Mitarbeitenden einer Führungskraft", "Die Anzahl der Produkte im Sortiment", "Die Höhe des Umsatzes je Abteilung", "Die Dauer einer Betriebsversammlung"], 0,
      "Die Leitungsspanne gibt an, wie viele Mitarbeitende eine Führungskraft direkt führt. Eine zu große Spanne kann zu Überlastung und Kontrollverlust führen."),
    f(BEREICHE[1], "Welche Kosten sind fixe Kosten?",
      ["Materialkosten, die mit der Produktionsmenge steigen", "Miete für eine Halle, die unabhängig von der Produktionsmenge anfällt", "Stromkosten je gefertigtem Stück", "Provisionen für verkaufte Geräte"], 1,
      "Fixe Kosten fallen unabhängig von der Beschäftigung an, z. B. Hallenmiete oder Versicherungen. Variable Kosten ändern sich mit der Menge, z. B. Material oder Provisionen."),
    f(BEREICHE[2], "Was gehört zu einer ergonomischen Bildschirmarbeit?",
      ["Dauerhaftes Arbeiten ohne Pausen", "Regelmäßige Pausen, ausreichender Abstand und eine angepasste Sitzposition", "Ein möglichst kleiner Bildschirm", "Arbeiten im Stehen ohne Tischhöhenanpassung"], 1,
      "Ergonomie umfasst die Höhe und Neigung des Bildschirms, die Sitzposition, Beleuchtung und regelmäßige Pausen. Die Arbeitsstättenverordnung und die Bildschirmarbeitsplatzregeln geben den Rahmen."),
    f(BEREICHE[2], "Wer stellt die persönliche Schutzausrüstung (PSA) bereit?",
      ["Der Beschäftigte selbst", "Der Arbeitgeber, kostenlos", "Die Krankenkasse", "Die Berufsschule"], 1,
      "Der Arbeitgeber stellt die erforderliche PSA kostenlos zur Verfügung und sorgt für ihre bestimmungsgemäße Nutzung (§ 3 PSA-BV, § 5 ArbSchG)."),
    f(BEREICHE[2], "Welche Brandklasse gilt für brennbare Flüssigkeiten wie Benzin oder Öl?",
      ["Brandklasse A", "Brandklasse B", "Brandklasse C", "Brandklasse F"], 1,
      "Brandklasse B umfasst flüssige Stoffe. A sind feste Stoffe, C Gase, D Metalle und F Speisefette und -öle."),
    f(BEREICHE[3], "Was verlangt die DSGVO beim Umgang mit personenbezogenen Daten?",
      ["Daten ohne Zweck beliebig sammeln", "Eine Rechtsgrundlage, Zweckbindung und Datenminimierung", "Nur eine mündliche Einwilligung des Betriebsrats", "Daten dauerhaft aufbewahren"], 1,
      "Die Verarbeitung braucht eine Rechtsgrundlage, einen festgelegten Zweck und darf nur die notwendigen Daten umfassen (Art. 5, 6 DSGVO). Betroffene haben Rechte auf Auskunft, Berichtigung und Löschung."),
    f(BEREICHE[3], "Wie sind Datenträger mit personenbezogenen Daten am Ende ihrer Nutzung zu behandeln?",
      ["Einfach in den Restmüll werfen", "Sicher löschen bzw. zerstören, sodass eine Wiederherstellung ausgeschlossen ist", "Unverändert weitergeben", "Nur umbenennen"], 1,
      "Personenbezogene Daten müssen sicher gelöscht oder die Datenträger müssen zerstört werden. Bei Cloud- oder Dienstleistern sind Auftragsverarbeitung und Löschkonzept zu regeln."),
    f(BEREICHE[3], "Welche Maßnahme reduziert den CO2-Ausstoß eines Rechenzentrums?",
      ["Mehr Geräte dauerhaft im Leerlauf betreiben", "Strom aus erneuerbaren Energien beziehen und die Auslastung optimieren", "Die Kühlung abschalten", "Alte Geräte ungeprüft weiterbetreiben"], 1,
      "Erneuerbare Energien, konsolidierte Server und eine bedarfsgerechte Kühlung senken den Energiebedarf und damit die Emissionen. Die Abschaltung der Kühlung gefährdet den Betrieb."),
    f(BEREICHE[4], "Welche Lohnform zahlt nach der tatsächlich geleisteten Zeit?",
      ["Akkordlohn", "Zeitlohn", "Prämienlohn", "Gewinnbeteiligung"], 1,
      "Beim Zeitlohn wird die Arbeitszeit vergütet; beim Akkordlohn richtet sich die Vergütung nach der Menge, beim Prämienlohn nach einer zusätzlichen Leistung."),
    f(BEREICHE[4], "Wie werden die Beiträge zur gesetzlichen Krankenversicherung grundsätzlich getragen?",
      ["Allein vom Arbeitnehmer", "Je zur Hälfte von Arbeitgeber und Arbeitnehmer", "Allein vom Arbeitgeber", "Allein vom Staat"], 1,
      "Arbeitgeber und Arbeitnehmer tragen die Beiträge grundsätzlich je zur Hälfte; den Zusatzbeitrag der Krankenkasse teilen sie sich ebenfalls. Die Unfallversicherung trägt allein der Arbeitgeber."),
    f(BEREICHE[4], "Zwischen wem wird eine Betriebsvereinbarung geschlossen?",
      ["Zwischen zwei Betrieben", "Zwischen Arbeitgeber und Betriebsrat", "Zwischen Gewerkschaft und Staat", "Zwischen IHK und Berufsschule"], 1,
      "Betriebsvereinbarungen werden zwischen Arbeitgeber und Betriebsrat geschlossen (§ 77 BetrVG) und gelten unmittelbar für die Beschäftigten des Betriebs."),
    f(BEREICHE[4], "Welches Merkmal deutet auf eine Rezession hin?",
      ["Steigende Produktion und sinkende Arbeitslosigkeit", "Sinkende Produktion, steigende Arbeitslosigkeit und zurückhaltende Investitionen", "Dauerhaft steigende Preise bei Vollbeschäftigung", "Ein ausgeglichener Staatshaushalt ohne Schulden"], 1,
      "In einer Rezession geht die gesamtwirtschaftliche Produktion zurück, die Arbeitslosigkeit steigt und Unternehmen investieren weniger. Eine Inflation bei Vollbeschäftigung ist ein anderes Bild."),
    f(BEREICHE[5], "Wie entsteht ein Kaufvertrag?",
      ["Durch eine einseitige Erklärung des Käufers", "Durch zwei übereinstimmende Willenserklärungen, Angebot und Annahme", "Nur durch notarielle Beurkundung", "Erst mit der Lieferung der Ware"], 1,
      "Ein Kaufvertrag kommt durch Angebot und Annahme zustande (§§ 145 ff. BGB). Die Lieferung ist die Erfüllung, nicht die Entstehung des Vertrags."),
    f(BEREICHE[5], "Welchen Anspruch hat der Käufer bei einem Sachmangel in der Regel zuerst?",
      ["Sofortigen Schadensersatz ohne Nachbesserung", "Nacherfüllung, also Nachbesserung oder Ersatzlieferung", "Rücktritt ohne Fristsetzung", "Nur eine Preiserhöhung"], 1,
      "Bei einem Sachmangel kann der Käufer zunächst Nacherfüllung verlangen (§ 439 BGB): Nachbesserung oder Lieferung einer mangelfreien Sache. Weitere Rechte setzen meist eine Frist voraus."),
    f(BEREICHE[5], "Welche vier Instrumente bilden den klassischen Marketing-Mix (4P)?",
      ["Produkt, Preis, Distribution, Kommunikation", "Personal, Prozess, Preis, Platz", "Produkt, Provision, Planung, Prüfung", "Preis, Personal, Politik, Public Relations"], 0,
      "Die vier P sind Product, Price, Place (Distribution) und Promotion (Kommunikation). Sie werden auf die Zielgruppe und das Marktumfeld abgestimmt."),
  ]);

  /* ============================================================
     Satz 3
     ============================================================ */
  const s3 = satz("wiso-satz-3", "WiSo – Prüfungssatz 3", [
    f(BEREICHE[0], "Wie lange dauert die reguläre Ausbildung zum Fachinformatiker nach der FIAusbV in der Regel?",
      ["2 Jahre", "2,5 Jahre", "3 Jahre", "4 Jahre"], 2,
      "Die Regelausbildungszeit beträgt drei Jahre (FIAusbV). Eine Verkürzung ist unter bestimmten Voraussetzungen möglich."),
    f(BEREICHE[0], "Wer entscheidet über eine Verkürzung der Ausbildungszeit?",
      ["Der Ausbildende allein", "Die zuständige Stelle (IHK) auf Antrag", "Die Berufsschule allein", "Der Betriebsrat"], 1,
      "Über die Verkürzung entscheidet die zuständige Stelle auf Antrag des Auszubildenden bzw. des Ausbildenden (§ 8 BBiG). Vorbildung oder besondere Leistungen können berücksichtigt werden."),
    f(BEREICHE[0], "Welchen Anspruch hat ein Auszubildender am Ende der Ausbildung auf ein Zeugnis?",
      ["Nur ein mündliches Lob", "Ein einfaches Zeugnis, auf Verlangen ein qualifiziertes Zeugnis mit Angaben zu Leistung und Verhalten", "Nur das Berufsschulzeugnis", "Gar keinen Anspruch"], 1,
      "Der Ausbildende stellt ein einfaches Zeugnis aus; auf Verlangen erweitert er es um Angaben zu Leistung, Fähigkeiten und Verhalten (§ 16 BBiG)."),
    f(BEREICHE[0], "Wie lange dürfen Jugendliche nach dem JArbSchG höchstens täglich beschäftigt werden?",
      ["6 Stunden", "8 Stunden", "10 Stunden", "12 Stunden"], 1,
      "Jugendliche dürfen in der Regel höchstens 8 Stunden täglich und 40 Stunden wöchentlich beschäftigt werden (§ 8 JArbSchG); Ausnahmen sind eng begrenzt."),
    f(BEREICHE[1], "Wozu dient eine Stellenbeschreibung?",
      ["Zur Festlegung von Aufgaben, Kompetenzen und Verantwortung einer Stelle", "Zur Berechnung der Umsatzsteuer", "Zur Kündigung von Mitarbeitenden", "Zur Regelung des Urlaubsanspruchs der gesamten Branche"], 0,
      "Die Stellenbeschreibung legt Aufgaben, Befugnisse und Verantwortlichkeiten fest. Sie schafft Klarheit in der Aufbauorganisation und ist Grundlage der Stellenbewertung."),
    f(BEREICHE[1], "Was steht auf der Aktivseite einer Bilanz?",
      ["Das Eigenkapital und die Schulden", "Das Vermögen, z. B. Anlagen, Vorräte und Bankguthaben", "Nur die Umsatzerlöse", "Nur die Löhne und Gehälter"], 1,
      "Die Aktivseite zeigt die Verwendung des Kapitals (Vermögen), die Passivseite die Herkunft (Eigen- und Fremdkapital). Beide Seiten sind gleich hoch."),
    f(BEREICHE[1], "Wie wird der Deckungsbeitrag berechnet?",
      ["Umsatz plus fixe Kosten", "Umsatz minus variable Kosten", "Gewinn minus Umsatz", "Fixe Kosten minus variable Kosten"], 1,
      "Der Deckungsbeitrag ist Umsatz minus variable Kosten. Er trägt zur Deckung der fixen Kosten und danach zum Gewinn bei."),
    f(BEREICHE[2], "Welche Maßnahme gehört zur ergonomischen Gestaltung eines Arbeitsplatzes?",
      ["Bildschirmoberkante deutlich unter Augenhöhe", "Angepasste Tisch- und Sitzhöhe, blendfreie Beleuchtung und ausreichender Abstand zum Bildschirm", "Arbeiten ohne Pausen", "Möglichst laute Lüftung"], 1,
      "Ergonomie heißt: Bildschirm etwa auf Augenhöhe, blendfreies Licht, passende Sitzhöhe und regelmäßige Bewegung. So lassen sich Haltungsschäden und Ermüdung reduzieren."),
    f(BEREICHE[2], "Was gehört zu den ersten Maßnahmen bei einem Arbeitsunfall?",
      ["Den Unfall vertuschen", "Unfallstelle sichern, Erste Hilfe leisten und den Notruf 112 absetzen", "Sofort weiterarbeiten", "Nur den Betriebsrat informieren"], 1,
      "Bei einem Unfall gilt: Gefahr abwenden, Unfallstelle sichern, Erste Hilfe leisten, Notruf 112, danach den Unfall dokumentieren und melden. Die Rettungskette hat Vorrang."),
    f(BEREICHE[2], "Was gehört zu den fünf Sicherheitsregeln im Umgang mit elektrischen Anlagen?",
      ["Freischalten, gegen Wiedereinschalten sichern, Spannungsfreiheit feststellen, erden und kurzschließen, benachbarte Teile abdecken", "Nur den Stecker ziehen", "Nur eine Warnweste tragen", "Die Anlage während der Arbeit einschalten"], 0,
      "Die fünf Sicherheitsregeln lauten: Freischalten, gegen Wiedereinschalten sichern, Spannungsfreiheit feststellen, erden und kurzschließen, benachbarte spannungsführende Teile abdecken. Erst danach darf gearbeitet werden."),
    f(BEREICHE[3], "Wie sind Abfälle im Betrieb grundsätzlich zu trennen?",
      ["Alles in einen Behälter", "Nach Wertstoffen, Restmüll und gefährlichen Abfällen", "Nur nach Farbe", "Gefahrstoffe in den Restmüll"], 1,
      "Abfälle werden nach Stoffarten getrennt; gefährliche Abfälle brauchen eigene Behälter und Nachweise. Die Trennung ist Voraussetzung für Recycling und sichere Entsorgung."),
    f(BEREICHE[3], "Was zeigt der Energieausweis eines Gebäudes?",
      ["Die Höhe der Miete", "Den Energiebedarf bzw. -verbrauch und die energetische Qualität", "Die Anzahl der Mitarbeitenden", "Die Bonität des Eigentümers"], 1,
      "Der Energieausweis informiert über Energiebedarf oder -verbrauch und die energetische Bewertung eines Gebäudes. Er ist beim Verkauf oder bei der Vermietung vorzulegen."),
    f(BEREICHE[3], "Wie sind wassergefährdende Stoffe zu lagern?",
      ["Offen im Hof", "In dichten, gekennzeichneten Behältern auf einer Auffangfläche", "In der Kanalisation", "Zusammen mit Lebensmitteln"], 1,
      "Wassergefährdende Stoffe werden in dichten, gekennzeichneten Behältern und auf einer Auffangfläche gelagert, damit bei einem Leck nichts in Boden oder Kanalisation gelangt."),
    f(BEREICHE[4], "Was misst das Bruttoinlandsprodukt (BIP)?",
      ["Den Wert aller im Inland produzierten Güter und Dienstleistungen eines Jahres", "Nur die Exporte eines Landes", "Die Summe aller Bankguthaben", "Die Höhe der Staatsschulden"], 0,
      "Das BIP erfasst den Wert der im Inland innerhalb eines Zeitraums produzierten Güter und Dienstleistungen. Es ist eine zentrale Kennzahl der Volkswirtschaft."),
    f(BEREICHE[4], "Welche Form der Arbeitslosigkeit entsteht durch einen dauerhaften Wandel der Wirtschaftsstruktur?",
      ["Konjunkturelle Arbeitslosigkeit", "Strukturelle Arbeitslosigkeit", "Saisonale Arbeitslosigkeit", "Friktionelle Arbeitslosigkeit"], 1,
      "Strukturelle Arbeitslosigkeit entsteht, wenn Qualifikationen und Arbeitsplätze dauerhaft nicht mehr zusammenpassen. Konjunkturelle Arbeitslosigkeit folgt der Wirtschaftslage, saisonale dem Jahresverlauf."),
    f(BEREICHE[4], "Welche Organe vertreten die Interessen der Beschäftigten auf Betriebs- und Unternehmensebene?",
      ["Nur die Geschäftsführung", "Betriebsrat, Jugend- und Auszubildendenvertretung sowie Arbeitnehmervertreter im Aufsichtsrat", "Nur die IHK", "Nur die Gewerkschaft ohne Betriebsbezug"], 1,
      "Der Betriebsrat vertritt die Belegschaft, die JAV die Jugendlichen und Auszubildenden, Arbeitnehmervertreter im Aufsichtsrat die Beschäftigten auf Unternehmensebene. Die Mitbestimmung ist im BetrVG und in Mitbestimmungsgesetzen geregelt."),
    f(BEREICHE[4], "Welche Zahlungsart belastet das Konto des Kunden erst nach einer erteilten Ermächtigung?",
      ["Barzahlung", "SEPA-Lastschrift", "Vorkasse", "Scheck"], 1,
      "Bei der SEPA-Lastschrift erteilt der Kunde ein Mandat; der Betrag wird vom Konto eingezogen. Vorkasse und Barzahlung erfolgen vor bzw. bei der Lieferung."),
    f(BEREICHE[5], "Was ist ein Angebot im rechtlichen Sinn?",
      ["Eine unverbindliche Werbeanzeige", "Eine verbindliche Willenserklärung, die durch Annahme einen Vertrag begründet", "Immer ein Kaufvertrag", "Nur eine mündliche Meinung"], 1,
      "Ein Angebot ist eine verbindliche Willenserklärung (§ 145 BGB). Wird es angenommen, entsteht ein Vertrag; eine Werbeanzeige ist in der Regel nur eine Aufforderung zur Abgabe eines Angebots."),
    f(BEREICHE[5], "Wozu dient eine Nutzwertanalyse?",
      ["Zur Auswahl einer Alternative anhand gewichteter Kriterien", "Zur Berechnung der Lohnsteuer", "Zur Kündigung von Verträgen", "Zur Ermittlung der Bilanzsumme"], 0,
      "Die Nutzwertanalyse bewertet mehrere Alternativen anhand gewichteter Kriterien und macht die Entscheidung nachvollziehbar. Sie ergänzt die Kostenbetrachtung um qualitative Faktoren."),
    f(BEREICHE[5], "Wie sollte ein Betrieb mit einer berechtigten Kundenbeschwerde umgehen?",
      ["Ignorieren, bis der Kunde aufgibt", "Beschwerde ernst nehmen, Ursache klären, Lösung anbieten und nachhalten", "Nur auf die Garantie verweisen", "Den Kunden sperren"], 1,
      "Beschwerdemanagement heißt: zuhören, den Fall aufnehmen, die Ursache klären, eine Lösung anbieten und die Wirkung prüfen. Das sichert Kundenbindung und liefert Verbesserungspotenzial."),
  ]);

  DATEN.pruefung40 = DATEN.pruefung40 || {ap1: [], ap2: [], wiso: []};
  DATEN.pruefung40.wiso = [s1, s2, s3];
})();
