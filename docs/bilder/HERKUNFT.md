# Herkunft der Bilder

Diese Bilder sind **Aufnahmen aus dem gebauten Programm** — gebaut aus dem offiziellen Stand 4.1.1
(`docs/index.html`, Baukennung und SHA256 stehen in `docs/STAND.md`), aufgenommen am 13.12.2026 mit
`tools/bilder-neu.py` in Chromium headless (1440 × 950, Theme hell, fester Beispielspielstand),
danach **nur als JPEG gespeichert** (die Quellen sind bereits 1440 px breit). Nicht beschnitten,
nicht retuschiert. Quelldatei, Pruefsumme und Groesse stehen unten; die Originale liegen unter
`Nachweise/` (nicht im Git), der Lauf steht in `Nachweise/4.1.1/sicht/doku/aufnahme.json`.

Der Spielstand ist fester Teil der Aufnahme: Theme hell, Bewegung aus, die ersten beiden Auftraege
mit den Seeds 11 und 12, die Ergebnisdauer auf 5:00 gesetzt. Zwei Laeufe am selben Tag ergaben
byte-gleiche PNGs (SHA256 in `aufnahme.json`). Tagesinhalte des Spiels — die Nummer des Tagesraetsels
und das Datum „Kunde seit“ — folgen weiter dem Kalender des Rechners.

**Die Bilder zeigen die Fassung 4.1.1.**

Neu aufnehmen: `python tools/bilder-neu.py` · Neu bauen: `python tools/bilder.py`
· Pruefen: `python tools/bilder.py --pruefen`


| Bild | aus Nachweise/ | Groesse | SHA256 (Bild) |
|---|---|---|---|
| `topologie-4.1.1.jpg` | `4.1.1/sicht/doku/topologie.png` | 107,080 B | 7c74134ab6fab910 |
| `einstieg-4.1.1.jpg` | `4.1.1/sicht/doku/einstieg.png` | 81,326 B | fd992fd027af3be3 |
| `konsole-4.1.1.jpg` | `4.1.1/sicht/doku/konsole.png` | 101,950 B | 004f2b367c377c53 |
| `simulation-4.1.1.jpg` | `4.1.1/sicht/doku/simulation.png` | 109,310 B | 9ac676daa06ed052 |
| `kompetenzkarte-4.1.1.jpg` | `4.1.1/sicht/doku/kompetenzkarte.png` | 109,910 B | 78d4b5c6fa946668 |
| `ergebnis-4.1.1.jpg` | `4.1.1/sicht/doku/ergebnis.png` | 90,145 B | 4116bb7c7fefb114 |
| `postfach-4.1.1.jpg` | `4.1.1/sicht/doku/postfach.png` | 103,316 B | ac0cdb0f301a22c3 |
| `hilfe-4.1.1.jpg` | `4.1.1/sicht/doku/hilfe.png` | 122,323 B | 7ff9dd65dc2e4c41 |
| `klassenraum-4.1.1.jpg` | `4.1.1/sicht/doku/klassenraum.png` | 78,203 B | cc9d89b782208180 |
| `subnetting-4.1.1.jpg` | `4.1.1/sicht/doku/subnetting.png` | 127,659 B | f0ff3223050998a8 |
| `auftragsbogen-4.1.1.jpg` | `4.1.1/sicht/doku/auftragsbogen.png` | 133,979 B | 159792e403686f57 |

## Was auf welchem Bild zu sehen ist

- **`topologie-4.1.1.jpg`** — Lagebild im offiziellen 4.1.1-Bau (Theme hell): Geraete, Kabel, VLAN-Zone um den Switch und Adressschilder
- **`einstieg-4.1.1.jpg`** — Der Einstieg: die Heute-Karte mit dem ersten Auftrag „Kasse ohne Netz“ und dem Knopf „Annehmen“
- **`konsole-4.1.1.jpg`** — Geraetekonsole (IOS-aehnlich) am Router R-Salon: Vorlagen, Prompt und Hilfezeile
- **`simulation-4.1.1.jpg`** — Der Flugschreiber: erster Fehler mit Grund, Ereignisliste und Schritt fuer Schritt
- **`kompetenzkarte-4.1.1.jpg`** — Lernstand: Pruefungsreife, naechster Schritt und Kompetenzkarte (Stufe 1)
- **`ergebnis-4.1.1.jpg`** — Abnahme bestanden: fuenf Sterne, Lohn, Ruf, Merke-Kasten und der Weg (Abzeichen unter „Mehr“)
- **`postfach-4.1.1.jpg`** — Postfach als Datentafel: Auftraege, Kunde, Form/Dauer/Lohn und Brief
- **`hilfe-4.1.1.jpg`** — Die Hilfeleiter auf Sprosse 2: naechste Diagnose vorschlagen, Senior fragen kostet nichts
- **`klassenraum-4.1.1.jpg`** — Klassenraum-Lehrersicht: Auftrag waehlen, Code anzeigen, Ampel, anonyme Diagnose und Abgabe
- **`subnetting-4.1.1.jpg`** — Abteilung Subnetting: Lehrpfad, Werkzeuge und Uebungen
- **`auftragsbogen-4.1.1.jpg`** — Der Auftragsbogen begleitet den Auftrag: Brief, Ziele und Plan
