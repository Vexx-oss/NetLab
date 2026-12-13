# Netzwerk-Labor

**Ein Netzwerk-Simulator zum Spielen: Du bist das Ein-Mann-Systemhaus.**
Kunden schicken Tickets („Die Kasse druckt nicht mehr"), du löst sie in einem echten
Simulator — Geräte verkabeln, IP, VLAN, Routen, ACL, NAT, DHCP, DNS, Firewall. Jedes Paket
ist wirklich unterwegs, Frame für Frame, und du siehst, wo und warum es verworfen wird.

Lernspiel für **Fachinformatiker Systemintegration (IHK AP1/AP2)** — mit Prüfungsmodus,
Lehrplan LF1–12 und Klassenraum-Codes. Kein Cisco-Produkt. Die Einzeldatei läuft lokal und
offline; nichts wird gesendet.

![Tests](https://github.com/Vexx-oss/NetLab/actions/workflows/pruefen.yml/badge.svg?branch=ausbau-1.2)
![Letztes Release](https://img.shields.io/github/v/release/Vexx-oss/NetLab?label=Release)
![Lizenz](https://img.shields.io/badge/Lizenz-PolyForm%20Noncommercial%201.0.0-blue)
![Plattform](https://img.shields.io/badge/Plattform-Browser%20%C2%B7%20Windows%20%C2%B7%20Linux-informational)
![JavaScript ohne Bundler](https://img.shields.io/badge/JavaScript-ohne%20Bundler-blue)
![Läuft offline](https://img.shields.io/badge/l%C3%A4uft-offline-informational)

<div class="stand">
<!-- STAND:ANFANG -->
<p><strong>Gemessener Stand</strong> (einzige Zahlenquelle: <a href="docs/STAND.md">docs/STAND.md</a>): Fassung <strong>4.1.1</strong> · Baukennung <code>df0013d9</code> · Tests <strong>1.530/1.530 grün</strong> (0 uebersprungen, 194 Testdateien, 116 headless Module) · Bau <strong>168 Module</strong> · src/ <strong>167 Dateien / 49.783 Zeilen</strong> · Einzeldatei <strong>4.663.494 B</strong>, SHA256 <code>7943B6D2…80F11D0</code> · Inhalte <strong>85 Tickets, 151 Minis, 58 Injektoren, 55 Trainings, 37 Wiki-Seiten, 30 Fertigkeiten</strong> · <strong>77</strong> Doku-Seiten · relative Verweise <strong>434 geprueft, 0 tot</strong>.</p>
<!-- STAND:ENDE -->
</div>

![Lagebild der Arztpraxis: Geräte, gerade Kabel und VLAN-Zonen mit Adressschildern](docs/bilder/topologie-4.1.1.jpg)

> **Alle Bilder in diesem README stammen aus dem 4.1.1-Bau** — aufgenommen am 13.12.2026 mit
> `tools/bilder-neu.py` in Chromium headless (1440 × 950, Theme hell, fester Beispielspielstand),
> danach nur als JPEG gespeichert. Herkunft, Quellpfade und Prüfsummen jeder Aufnahme:
> [`docs/bilder/HERKUNFT.md`](docs/bilder/HERKUNFT.md). Neu aufnehmen mit `python tools/bilder-neu.py`,
> danach `python tools/bilder.py` (braucht Pillow und `Nachweise/4.1.1/sicht/doku/` — nicht im Repo).

---

## Inhalt

- [Für Lehrkräfte](#für-lehrkräfte)
- [Sofort spielen](#sofort-spielen)
- [Die ersten fünf Minuten](#die-ersten-fünf-minuten)
- [Was drin ist](#was-drin-ist)
- [Häufige Fragen und Troubleshooting](#häufige-fragen-und-troubleshooting)
- [Mitmachen: holen, bauen, ziehen](#mitmachen-holen-bauen-ziehen)
- [Für Interessierte: wie es gebaut ist](#für-interessierte-wie-es-gebaut-ist)
- [Dokumente](#dokumente)
- [Stand](#stand)
- [Klassenraum](#klassenraum)
- [Ehrliche Grenzen](#ehrliche-grenzen)

## Für Lehrkräfte

Der kurze Weg in den Unterricht steht in zwei Blättern:
[`Lehrkraft – Erste Stunde`](<docs/Lehrkraft – Erste Stunde.md>) (Ablauf: Code ansagen,
Arbeitsphase, Auswertung, ehrliche Grenzen) und
[`Schueler – Erste fünf Minuten`](<docs/Schueler – Erste fünf Minuten.md>) (Kurzblatt für
Azubis).

- **Kein Konto, kein Server, kein Netz nötig** — die Einzeldatei läuft im Browser, auch von
  einem USB-Stick; die veröffentlichte Seite
  [vexx-oss.github.io/NetLab](https://vexx-oss.github.io/NetLab/) braucht nur einmal eine
  Verbindung, um geladen zu werden.
- **Klassenraum (Stufe A+B):** Die Lehrkraft sagt einen Code an, jedes Gerät baut denselben
  Auftrag selbst, am Ende werden Ergebnis-Codes eingesammelt. Ohne Bewertung, ohne Server,
  ohne QR.
- **Prüfungsformate** (AP1, AP2, WiSo, Projektmappe) und die Zuordnung der 30 Fertigkeiten zu
  den Lernfeldern LF1–12 sind seit 4.0 im Spiel. Die Zuordnung ist **didaktisch, nicht
  amtlich** — Schulen können sie überschreiben.
- **Lizenz:** Spielen, Üben und Unterricht sind frei, auch in Bildungseinrichtungen.
  Verbindlich: [`LICENSE`](LICENSE), deutsche Erklärung: [`LIZENZ.md`](LIZENZ.md).

---

## Sofort spielen

| Weg                             | Wie                                                                                                                                                                                                                    | Was du brauchst   |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| **Im Browser**                  | **[vexx-oss.github.io/NetLab](https://vexx-oss.github.io/NetLab/)** öffnen                                                                                                                                             | nur einen Browser |
| **Eine Datei**                  | `Netzwerk-Labor.html` — [im Repositorium](Netzwerk-Labor.html) oder als Anhang der [neuesten Veröffentlichung](https://github.com/Vexx-oss/NetLab/releases/latest); Doppelklick                                        | nur einen Browser |
| **Zum Entpacken**               | `Netzwerk-Labor-<Fassung>-Browser.zip` aus der [neuesten Veröffentlichung](https://github.com/Vexx-oss/NetLab/releases/latest): Spiel als Einzeldatei, **die ganze Doku als Ordner `doku/`**, Anleitungen, Lizenztexte | nur einen Browser |
| **Windows-Programm (optional)** | `Netzwerk-Labor.exe` aus der [neuesten Veröffentlichung](https://github.com/Vexx-oss/NetLab/releases/latest) — mit Leiste am Bildschirmrand, Tray-Symbol und globalem Tastenkürzel                                     | Windows 10/11     |

Größe und Prüfsumme der Einzeldatei stehen **gemessen** im Stand-Block oben und in
[`docs/STAND.md`](docs/STAND.md); dieses README wiederholt sie nicht von Hand, damit sie
nicht wieder veralten. Der Stand im Repositorium ist überall **4.1.1** (gemessen:
`LABOR_VERSION` in `docs/index.html`, `VERSION` in `bauen.py`, `version` in
`shell/src-tauri/tauri.conf.json`). Eine Veröffentlichung trägt die Fassung, mit der sie
erzeugt wurde — welche das ist, steht auf der Release-Seite.

> **Was an einer Veröffentlichung hängt.** (1) `Netzwerk-Labor-<Fassung>-Browser.zip` — das Spiel
> als Einzeldatei, **die ganze Doku im Ordner `doku/`**, Anleitungen und Lizenztexte; kommt aus dem
> Linux-Job und ist deshalb **ohne** `.exe` (`tools/paket.py --ohne-exe`). (2) `Netzwerk-Labor.html`
> — dieselbe Einzeldatei einzeln, für den stabilen Download-Link. (3) `Netzwerk-Labor.exe` — das
> Windows-Programm, gebaut vom Windows-Läufer **aus dem Tag**; der Job prüft vor dem Anhängen, dass
> die `ProductVersion` der `.exe` zum Tag passt (`.github/workflows/release.yml`). (4) Die
> Android-APK nur, wenn die Signaturschlüssel im Ablauf hinterlegt sind — **bisher enthielt keine
> Veröffentlichung eine APK**; die 3.1.0-Veröffentlichung trägt `.html`, `-Browser.zip` und `.exe`.
> Das Browser-ZIP enthält bewusst **keine** `.exe`: der Linux-Job hätte sonst die lokale Datei aus
> `Programm/` mitverpackt (am 09.10.2026 gemessen: sie meldete noch `1.2.3`).

> **Zur Windows-`.exe`:** Sie wird im Release-Ablauf gebaut und an jede Veröffentlichung
> gehängt (seit 07.10.2026), damit der Download-Link stabil bleibt:
> `https://github.com/Vexx-oss/NetLab/releases/latest/download/Netzwerk-Labor.exe`.
> Im Klon liegt keine `.exe` (Binärdateien sind nicht versioniert); ob der Windows-Läufer sie
> fehlerfrei baut, zeigt jeder Release-Lauf. Rust-Bauten sind nicht bit-gleich; ein SHA256 gilt
> deshalb nur für genau den Bau, den er beschreibt.

> **Zur Android-APK:** Im Klon liegt keine `.apk`, und keine bisherige Veröffentlichung enthielt
> eine (geprüft an der 3.1.0-Veröffentlichung: dort liegen `.html`, `-Browser.zip` und `.exe`).
> Gebaut wird sie lokal mit `python android/bauen.py`, wenn Android-SDK und JDK vorhanden sind;
> ein Lauf auf einem echten Telefon ist **nicht geprüft**.

`Netzwerk-Labor.html` liegt direkt im Repositorium, damit der Download **einen Klick**
braucht und nicht erst ein Release. Es ist dieselbe Datei, die auf GitHub Pages läuft:
**beide sind byte-gleich**, und zwar über den SHA256 nachgewiesen — `python tools/stand.py`
weist das bei jedem Lauf aus ([`docs/STAND.md`](docs/STAND.md)). Ein eigenes Werkzeug dafür
gibt es nicht; frühere Texte behaupteten das fälschlich.

Die Einzeldatei ist das **ganze Spiel in einer Datei** — Schriften eingebettet, kein
Nachladen, kein Installieren, kein Internet. Windows, Linux, macOS: alles mit einem
Browser. Belegt: **0 Außenverweise** (geprüft über `<link>`, `<script src>`, `<img src>` und
`url()` mit `python tools/einfach.py --pruefen`), Größe und Prüfsumme im Stand-Block.

> **Warum dieselben Bytes zweimal im Git liegen** (`Netzwerk-Labor.html` im Wurzelverzeichnis
> und `docs/index.html`) — bewusst so, nicht versehentlich: `docs/index.html` ist die Datei,
> die GitHub Pages ausliefert, und `Netzwerk-Labor.html` ist der Ein-Klick-Download. Beide
> entstehen aus demselben Bau (`python tools/einfach.py`) und **müssen byte-gleich sein**.
> Wer eine davon ändert oder löscht, bricht den jeweils anderen Weg.
>
> **Die Doku wird veröffentlicht.** Seit 07.10.2026 liefert
> `.github/workflows/seite.yml` nicht nur `docs/index.html` und `docs/bilder/` aus, sondern
> zusätzlich die **ganze Doku als HTML-Seiten** unter **[/doku/](https://vexx-oss.github.io/NetLab/doku/)** —
> erzeugt von `python tools/seite.py` aus den Markdown-Dateien und versioniert in `docs/doku/`.
> Die Übersicht aller Notizen steht in [`docs/INHALT.md`](docs/INHALT.md).
>
> **`Nachweise/` ist nicht im Repo.** Bildschirmfoto-Nachweise, Messdateien und die gebauten
> Programme liegen in `Nachweise/` und `Programm/`; diese Ordner sind per `.gitignore`
> ausgenommen. Verweise darauf stehen in der Doku deshalb als Text und nicht als Link.

Gegenüber dem Desktop-Programm fehlen im Browser nur die Fenster-Funktionen: Leiste am
Bildschirmrand, Tray-Symbol, immer im Vordergrund, globales Tastenkürzel. Das Spiel sagt
das an der passenden Stelle selbst an.

Die **Spielstände von Browser- und Desktop-Fassung sind getrennt** und werden nicht geteilt:
Browser im `localStorage` unter dem Schlüssel `netzwerk-labor`, die Desktop-Hülle im
Datenverzeichnis der App (`%APPDATA%\de.fisi.netzwerklabor\spielstand.json` unter Windows,
`~/.local/share/de.fisi.netzwerklabor/spielstand.json` unter Linux).

---

## Die ersten fünf Minuten

1. **Postfach** öffnen und die erste Kundenmail lesen.
2. **„Auftrag annehmen"** — das Netz erscheint im Labor.
3. Ein Gerät **anklicken**: rechts zeigt der **Inspektor** Adressen, Ports, VLAN, Routen,
   ACL, NAT; das IOS-ähnliche Terminal öffnet ein **Knopf im Inspektor** (eigenes Fenster,
   seit 1.2 kein eigener Reiter).
4. **Werkzeuge** oben links in der Laborfläche, Kurztaste in Klammern:
   **V** auswählen und verschieben · **K** Kabel verlegen · **P** Ping-Werkzeug
   (jeweils von Gerät zu Gerät ziehen). Gerät **doppelklicken** oder **T** öffnet sein
   Terminal.
5. Nach einem Ping unten **„In Simulation öffnen"**: das Paket Schritt für Schritt,
   Schicht für Schicht.
6. Zum Schluss **„Abnahme anfordern"** — der Kunde prüft selbst nach, auch ob du dabei
   etwas anderes kaputt gemacht hast.

**Fehler kosten nichts.** Die Hilfeleiter (Checkliste, Werkzeugtipp, Frage vom Senior) ist
am Anfang gratis und führt notfalls bis zur vorgeführten Lösung.

<table>
<tr>
<td width="50%"><img src="docs/bilder/einstieg-4.1.1.jpg" alt="Heute-Karte mit dem ersten Auftrag"><br><em>Der Einstieg: die Heute-Karte mit dem ersten Auftrag.</em></td>
<td width="50%"><img src="docs/bilder/konsole-4.1.1.jpg" alt="IOS-Konsole mit Schnittstellen- und VLAN-Ausgabe"><br><em>IOS-Konsole: Schnittstellen und VLANs prüfen.</em></td>
</tr>
<tr>
<td width="50%"><img src="docs/bilder/simulation-4.1.1.jpg" alt="Flugschreiber mit Ereignisliste und Schritt-für-Schritt-Ansicht"><br><em>Der Flugschreiber: Ereignisse mit Grund, Filter, Schritt für Schritt.</em></td>
<td width="50%"><img src="docs/bilder/hilfe-4.1.1.jpg" alt="Hilfeleiter mit sechs Stufen"><br><em>Die Hilfeleiter — Stufe 2 von 6, Senior fragen gratis.</em></td>
</tr>
</table>

Weitere Bilder und die Herkunft jeder Aufnahme: [`docs/bilder/HERKUNFT.md`](docs/bilder/HERKUNFT.md).
**Die Aufnahmen zeigen die Fassung 4.1.1** (siehe Hinweis oben).

---

## Was drin ist

**Simulation auf Frame-Ebene.** ARP, Switching mit MAC-Lernen, VLAN und 802.1Q,
Router-on-a-Stick, statische Routen, ICMP (Timeout gegen unreachable, TTL), ACL, NAT/PAT,
DHCP mit Relay, Reservierung, Lease-Laufzeit und Snooping, DNS, TCP-Handshake, HTTP,
Firewall mit Zonen und Port-Weiterleitung, Internet als Kulisse, Broadcast-Sturm.
Jede Antwort ist aus Paketen hergeleitet, nichts ist vorgetäuscht.

**IOS-ähnliche Konsole.** Modi, Kurzformen, `?`, Tab-Vervollständigung, `do`,
running/startup-config, `write erase`. Dazu ein Windows-Terminal (`ipconfig`, `ping`,
`tracert`, `arp -a`, `nslookup`). Befehle, die nicht belegt sind, werden als solche
gekennzeichnet.

**Aufträge.** Handgeschriebene Tickets in sechs Karrierestufen — Salon, Bäckerei,
Schreibbüro, Arztpraxis, Autohaus, Mittelstand — inklusive Projekten; dazu unbegrenzt
generierte Tickets aus mehreren Netzvorlagen und Fehlerinjektoren, jede Variante wird
automatisch geprüft. Dazu Mini-Tickets für die Leiste. **Die genauen Mengen** (Tickets,
Minis, Injektoren, Trainings, Wiki-Seiten, Fertigkeiten) stehen im Stand-Block oben und in
[`docs/STAND.md`](docs/STAND.md) — sie werden bei jedem Lauf nachgezählt.

**Subnetting und Oberfläche (seit 2.1–2.9).** Eine eigene Abteilung **Subnetting** im
Dock: Lehrpfad, Werkzeuge (32-Bit-Labor, Masken-Schieber, Blocklineal, Rechenweg-Assistent,
Adressplaner, VLAN-Werkzeug), Lernspiele (Präfix-Blitz, Netz-Sortierer, VLAN-Patcher) und
Formelsammlung. Dazu die **Erste Stunde** (Anruf auf der Heute-Karte führt in den ersten
Auftrag), der **Auftragsbogen**, die **Einsatzakte**, die **Kundenakte**, das Simulations-Panel
**Flugschreiber** und die Leiste am Bildschirmrand.

**Prüfung und Lehrplan (seit 4.0).** AP1 (zwei Teile à 90 Minuten), AP2, WiSo (60 Fragen,
60 Minuten) und eine Projektmappe in acht Phasen vom Lastenheft bis zum Fachgespräch —
mit Punkten, IHK-Notenschlüssel, Timer, Markieren, Review und „Schwachstelle üben“. Die 30
Fertigkeiten sind den Lernfeldern LF1–12 zugeordnet; eine Ansicht zeigt Kompetenzstand, Lücken
und den nächsten Schwerpunkt. Die Zuordnung ist **didaktisch, nicht amtlich**.

**CCNA-Kern (seit 4.0 und 4.1).** IPv6 auf einem Link (NDP, Link-Local per EUI-64, ICMPv6)
und über Router hinweg (statische Routen, Router Advertisements, SLAAC, `show ipv6 route`);
OSPFv2 mit Nachbarschaften, LSDB und SPF; STP/RSTP mit Root-Wahl, Port-Rollen und BPDU Guard;
EtherChannel/LACP; WLAN-Lite mit Access Point, SSID→VLAN, WPA2/WPA3-PSK und Gastnetz; dazu
eine geführte **OSI-Diagnose** über alle sieben Schichten. Was fehlt, steht unten und im
[CHANGELOG](docs/CHANGELOG.md).

**Spielschichten.** Hilfeleiter 0–6, Abnahme mit Regressions- und Neustart-Test (nur
Gespeichertes überlebt), Sterne, Euro und Ruf, Wartungsverträge, Playbooks,
Offline-Bericht, Prüfungstag nach IHK-Notenschlüssel.

**Lernen statt Klicken.** Können ist die Währung: Wer etwas sicher beherrscht, darf es
automatisieren. Wiederholungen kommen im richtigen Abstand zurück (Lernmotor: Leitner-Fächer,
1/3/7/14/30 Tage), Fehler landen im Fehlerheft, Abzeichen belohnen Arbeitsweisen.

<table>
<tr>
<td width="50%"><img src="docs/bilder/postfach-4.1.1.jpg" alt="Postfach als Datentafel mit Aufträgen und Kundenbrief"><br><em>Postfach als Datentafel: Auftrag, Kunde, Form, Dauer, Lohn — Symptom aus Kundensicht.</em></td>
<td width="50%"><img src="docs/bilder/kompetenzkarte-4.1.1.jpg" alt="Kompetenzkarte mit Stufen und Fehlerheft"><br><em>Lernstand: Kompetenzkarte und Fehlerheft.</em></td>
</tr>
</table>

---

## Häufige Fragen und Troubleshooting

| Frage                                       | Kurzantwort                                                                                                                                                                                                                                                                 |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Muss ich für das Spiel ins Internet?        | **Nein.** Die Einzeldatei lädt nichts nach (0 Außenverweise, geprüft mit `python tools/einfach.py --pruefen`). Nur die veröffentlichte Seite braucht eine Verbindung, um geladen zu werden.                                                                                 |
| SmartScreen warnt beim Start des Programms. | Die Windows-`.exe` ist **nicht signiert**; „Weitere Informationen" → „Trotzdem ausführen". Erwartbar, kein Fehler.                                                                                                                                                          |
| Mein Spielstand fehlt.                      | Browser (`localStorage`, Schlüssel `netzwerk-labor`) und Desktop-Hülle (`spielstand.json` im App-Datenverzeichnis) speichern **getrennt** und tauschen sich nicht aus.                                                                                                      |
| Warum ist keine APK im Release?             | Keine bisherige Veröffentlichung enthielt eine (geprüft an der 3.1.0-Veröffentlichung: dort liegen `.html`, `-Browser.zip` und `.exe`). Sie wird lokal mit `python android/bauen.py` gebaut, wenn Android-SDK und JDK vorhanden sind; ein Gerätetest ist **nicht geprüft**. |
| Läuft es auf Linux und macOS?               | Im Browser ja. Für Linux gibt es **kein fertiges Paket** — die Desktop-Hülle baut man selbst (`cargo tauri build`, siehe [`docs/Bauen.md`](docs/Bauen.md)). macOS ist **nicht geprüft**.                                                                                    |
| Sind IPv6, OSPF und WLAN simuliert?         | **Teilweise.** IPv6 auf einem Link und über Router (statische Routen, SLAAC), OSPFv2 (Single-Area genau, Multi-Area vereinfacht), WLAN-Lite (AP, PSK, SSID→VLAN). **Nicht** gebaut: DHCPv6, ACL6, OSPFv3, 802.1X/RADIUS, Funkphysik. Details: [`docs/FAQ.md`](docs/FAQ.md). |
| Darf ich es im Unterricht einsetzen?        | **Ja** — PolyForm Noncommercial 1.0.0 erlaubt Spielen, Üben und Unterricht, auch in Schulen. Kein Konto, kein Server, kein Netz nötig.                                                                                                                                      |
| Darf ich es verkaufen?                      | **Nein**, nicht ohne gesonderte Erlaubnis. Verbindlich: [`LICENSE`](LICENSE); deutsche Erklärung mit Ausnahmen: [`LIZENZ.md`](LIZENZ.md).                                                                                                                                   |
| Wie baue ich es selbst?                     | `python bauen.py` **zuerst**, dann `python tools/einfach.py`; Tests mit `sh tools/test.sh`. Genaue Reihenfolge: [`docs/Bauen.md`](docs/Bauen.md).                                                                                                                           |
| Warum stehen hier keine Testzahlen?         | Weil fünf abgeschriebene Zahlenstände genau das Problem waren. Es gibt **eine** Quelle: den Stand-Block oben und [`docs/STAND.md`](docs/STAND.md).                                                                                                                          |
| `kein Node gefunden` im Testlauf.           | Node 24 oder neuer installieren oder `NODE=/pfad/zu/node` setzen; `tools/test.sh` und `tools/stand.py` suchen beide Wege.                                                                                                                                                   |

**Die ausführlichen Antworten** (mit Belegstellen, Stand der Prüfung und ausdrücklich dem,
was **nicht geprüft** ist): [`docs/FAQ.md`](docs/FAQ.md).
**Fehler melden:** Issue über die Vorlagen in `.github/ISSUE_TEMPLATE/`; Sicherheitslücken
bitte nicht öffentlich, sondern wie in [`SECURITY.md`](SECURITY.md) beschrieben.

---

## Mitmachen: holen, bauen, ziehen

**Einmal holen** (git ist alles, was du brauchst — Node und Python nur zum Bauen und Testen):

```bash
git clone https://github.com/Vexx-oss/NetLab.git
cd NetLab
git switch ausbau-1.2          # der Zweig, in dem gearbeitet wird (und der veröffentlicht wird)
```

**Spielen ohne zu bauen:** [vexx-oss.github.io/NetLab](https://vexx-oss.github.io/NetLab/) öffnen,
oder die Einzeldatei aus dem [Release](https://github.com/Vexx-oss/NetLab/releases/latest)
herunterladen. Die Seite zeigt den zuletzt veröffentlichten Stand; der Klon und die Einzeldatei
im Repositorium sind der Arbeitsstand.

**Selbst bauen** (die Reihenfolge ist wichtig, `bauen.py` zuerst):

```bash
python bauen.py                # src/ -> web/index.html
python tools/einfach.py        # web/ -> docs/index.html   (dieselbe Datei als Netzwerk-Labor.html)
sh tools/test.sh               # headless in Node (Zahl: Stand-Block)
python tools/abnahme.py        # die ganze Kette in einem Befehl
python tools/stand.py          # die gemessenen Zahlen neu erheben (docs/STAND.md + README-Block)
```

Werkzeuge: **Python 3.12 oder neuer** (auf dem Entwicklungsrechner 3.14.10) und **Node 24 oder
neuer** (dort 26.13.1). Für die Android-Fassung kommt das Android-SDK dazu
(`python android/bauen.py`), für die Desktop-Hülle Rust und Tauri 2 (`cargo tauri build` in
`shell/src-tauri`). Unter Linux braucht Tauri die üblichen WebKit-Pakete (`webkit2gtk-4.1`,
`gtk3`, `librsvg2`, `libayatana-appindicator3`, `libssl-dev`); die Liste steht im Kopf von
`tools/linux-bauen.sh`. Genaueres: [`docs/Bauen.md`](docs/Bauen.md).

**Updates ziehen** — je nachdem, was du benutzt:

| Was du hast             | Wie du aktualisierst                                                                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| einen Klon              | `git pull` — danach `python bauen.py` und `python tools/einfach.py`, wenn du die Seite selbst baust                                                                                                   |
| die Browser-Einzeldatei | neue aus dem [Release](https://github.com/Vexx-oss/NetLab/releases/latest) laden — oder die Seite im Netz benutzen, sie zeigt den veröffentlichten Stand                                              |
| die App auf dem Telefon | eine **selbst gebaute** `.apk` (**über** die alte installieren; der `versionCode` steigt mit jeder Fassung, deshalb geht das ohne Deinstallieren). Eine APK ist nicht angehängt — siehe Hinweis oben. |
| das Desktop-Programm    | `cargo tauri build` in `shell/src-tauri` (Auslieferung; Minuten)                                                                                                                                      |

**Wenn du selbst etwas änderst:** arbeite auf `ausbau-1.2`, halte dich an
[`AGENTS.md`](AGENTS.md) (kurz: keine Prozesse nach Namen beenden, kein Push ohne Absprache,
nichts behaupten, was nicht gemessen ist) — und am Ende die acht Schritte aus
[`docs/SITZUNGSABSCHLUSS.md`](docs/SITZUNGSABSCHLUSS.md) durchgehen. Dort steht auch, wie die
Fassungsnummer gezogen wird (`python tools/fassung-ziehen.py --neu <Fassung> --setzen`) und wie
man nachmisst, dass die Veröffentlichung wirklich den neuen Stand liefert.

Ein Beitrag ist willkommen, wenn er **spielbar** bleibt: nach jedem Schritt muss das Spiel
laufen, `sh tools/test.sh` grün sein und `python tools/ethos.py` nicht schlechter als der
eingefrorene Stand. Ein grüner Test ohne Wirkung im Programm gilt hier ausdrücklich **nicht**
als fertig.

## Für Interessierte: wie es gebaut ist

Oberfläche und Logik in **schlichtem JavaScript ohne Bundler**; die Rust-Hülle ist dünn
(Tauri 2, Fenster, Leiste, Tray, Speichern, Autostart). `src/` ist in Schichten gelegt —
`kern` · `modell` · `sim` · `cli` · `daten` · `spiel` · `plattform` · `ui` · `stil`.
`sim/` und `cli/` laufen **headless**: kein DOM, keine Uhr, kein Zufall ohne Seed. Das ist
die Grundlage dafür, dass die Simulation reproduzierbar getestet werden kann.

Die gemessenen Größen (Anzahl der Bau-Module, Testdateien, `src/`-Dateien und -Zeilen, Tests)
stehen im Stand-Block oben und in [`docs/STAND.md`](docs/STAND.md). Sie werden hier nicht
als Prosa wiederholt: **eine Quelle, keine fünf Zahlenstände.**

```bash
python bauen.py                      # src/ -> web/index.html (Einzeldatei-Bau des Programms)
python tools/einfach.py              # web/ -> docs/index.html (DAS Spiel als eine Datei)
sh tools/test.sh                     # Tests headless in Node
node tools/sim-stand.js              # Simulation gegen den versionierten Referenzstand
python tools/klassen.py              # Abgleich: Klassen im JS <-> Regeln im CSS
python tools/ethos.py                # 12 Minimalismus-Regeln gegen tests/stil-stand.json
python tools/stand.py --pruefen      # die Zahlen in Dokument und README gegen die Messung
python tools/browser-linux.py        # startet docs/index.html in Chromium/Chrome headless
python tools/menueprobe.py --lauf    # die tiefen Menüebenen in 5 Profilen messen
python tools/paket.py                # Auslieferungspaket -> dist/ (Ordner + ZIP, geprüft)
python tools/lernmotor.py            # Kopie des Lernmotors gegen die Spielhalle prüfen
python android/bauen.py              # Spiel -> Einzeldatei -> APK -> Prüfung
python tools/abnahme.py              # die ganze Kette in einem Befehl
```

`python tools/abnahme.py` läuft in einem Durchgang durch alles: Tests, Klassen-Abgleich,
Simulations-Referenz, Lernmotor (drei Nachweise), beide Bauwege, Einzeldatei, Start im
echten Browser, Paketbau und die Gegenprobe am entpackten Paket. Die Ausgabe nennt die Zahl
der Prüfungen und das Ergebnis selbst. Für den Browseranteil braucht es einen echten Browser;
ohne ihn meldet das Werkzeug den Schritt, statt ihn als grün zu zählen.

`tools/test.sh` braucht Node; liegt es nicht im `PATH`, hilft `NODE=/pfad/zu/node sh tools/test.sh`
(denselben Weg suchen `tools/test.sh` und `tools/stand.py`).

Die **Desktop-Hülle** (Rust, Tauri 2) baut man selbst — `python bauen.py` immer zuerst:

```bash
cd shell/src-tauri
cargo tauri build --no-bundle          # ergibt netzwerk-labor(.exe)
cargo tauri build --bundles deb,appimage   # Linux: zusätzlich .deb und AppImage
```

### Ein Hinweis zum Nachbauen

Seit dem Grundgerüst holten `bauen.py`, `tests/run.js` und `tools/sim-stand.js` den
Lernmotor aus `../FISI-Spielhalle/src/lernmotor.js` — also **von außerhalb dieses
Repositoriums**. Ein frischer Klon ließ sich damit weder bauen noch testen, und auf GitHub
schon gar nicht. Seit dem 05.10.2026 liegt der Stand als `fremd/lernmotor.js` im Repo, mit
Herkunft und Prüfsumme im Kopf. Liegt die Spielhalle daneben, hat sie Vorrang. Drei
Werkzeuge weisen das nach:

| Befehl                                | Was er beweist                                                               |
| ------------------------------------- | ---------------------------------------------------------------------------- |
| `python tools/lernmotor.py`           | die Kopie entspricht der Quelle Zeile für Zeile (oder meldet die Abweichung) |
| `python tools/lernmotor-bau.py`       | der Bau ist **mit und ohne** Spielhalle byte-gleich                          |
| `python tools/lernmotor-rueckfall.py` | Tests **und** Simulationsvergleich laufen auch ohne Spielhalle               |

---

## Dokumente

Die Notizen sind Obsidian-Dateien (Wikilinks); als Text sind sie ebenso lesbar.
**Die veröffentlichte Fassung steht unter [vexx-oss.github.io/NetLab/doku/](https://vexx-oss.github.io/NetLab/doku/)** —
dieselben Dateien als durchsuchbare Seiten.

| Datei                                                                                                                 | Inhalt                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [`Liesmich.md`](docs/Liesmich.md)                                                                                     | Übersicht, Startanleitung und Stand 4.1.0                                                                          |
| [`STAND.md`](docs/STAND.md)                                                                                           | **der gemessene Stand** — die einzige Zahlenquelle (erzeugt von `tools/stand.py`)                                  |
| [`FAQ.md`](docs/FAQ.md)                                                                                               | häufige Fragen und Troubleshooting, mit Belegstellen                                                               |
| [`INHALT.md`](docs/INHALT.md)                                                                                         | alle Notizen des Projekts auf einer Seite                                                                          |
| [`Lehrkraft – Erste Stunde.md`](<docs/Lehrkraft – Erste Stunde.md>)                                                   | Ablauf der ersten Unterrichtsstunde mit dem Klassenraum — inklusive ehrlicher Grenzen                              |
| [`Schueler – Erste fünf Minuten.md`](<docs/Schueler – Erste fünf Minuten.md>)                                         | Kurzblatt für Azubis: öffnen, Auftrag, Klassenraum-Code, Hilfe, Abgabe                                             |
| [`Konzept – Netzwerk-Labor.md`](<docs/entwicklung/Konzept – Netzwerk-Labor.md>)                                       | Spezifikation                                                                                                      |
| [`Architektur.md`](docs/Architektur.md)                                                                               | verbindlicher Vertrag zwischen den Bausteinen                                                                      |
| [`Klassenraum – Umsetzungsreife Spezifikation.md`](<docs/entwicklung/Klassenraum – Umsetzungsreife Spezifikation.md>) | Vertrag für den Klassenraum (Lehrer/Schüler) — Stufen A+B gebaut, C/D offen; vier Teil-Dokumente im Ordner daneben |
| [`Plan – Ausbau 1.2.md`](<docs/entwicklung/Plan – Ausbau 1.2.md>)                                                     | Phasen, Stand, Messwerte                                                                                           |
| [`Design – Spielspaß 2.0.md`](<docs/entwicklung/Design – Spielspaß 2.0.md>)                                           | Befunde, zwölf Hebel, Scorecard                                                                                    |
| [`Fleet – 4.0.md`](<docs/entwicklung/Fleet – 4.0.md>)                                                                 | der Plan der 4.0-Runde „Prüfungsreif": Rollen, Zonen, Wellen, Abnahmekriterien                                     |
| [`Lernplan – LF1–12.md`](<docs/entwicklung/Lernplan – LF1-12.md>)                                                     | Zuordnung der 30 Fertigkeiten zu den Lernfeldern LF1–12 und zu AP1/AP2                                             |
| [`Release – 4.1.md`](<docs/entwicklung/Release – 4.1.md>)                                                             | Release-Notes, Schritte und Grenzen der Fassung 4.1.0                                                              |
| [`ToDo – 4.2 UX.md`](<docs/entwicklung/ToDo – 4.2 UX.md>)                                                             | offene Punkte der Oberflächenrunde 4.2 (Arbeitsplatz und Einstieg)                                                 |
| [`CHANGELOG.md`](docs/CHANGELOG.md)                                                                                   | was sich wann geändert hat                                                                                         |
| [`Bauen.md`](docs/Bauen.md)                                                                                           | Bauen, Testen, Messen, Ausliefern im Detail                                                                        |
| [`Mitmachen.md`](docs/Mitmachen.md)                                                                                   | Arbeitsweise und Regeln für Beiträge                                                                               |
| [`AGENTS.md`](AGENTS.md)                                                                                              | Betriebsregeln für Mensch und Modell                                                                               |
| [`LICENSE`](LICENSE)                                                                                                  | Lizenz (PolyForm Noncommercial 1.0.0) — der verbindliche Text                                                      |
| [`LIZENZ.md`](LIZENZ.md)                                                                                              | dieselbe Lizenz auf Deutsch, mit den Ausnahmen und den Schriftenlizenzen                                           |

## Stand

| Zweig / Tag                      | Inhalt                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ausbau-1.2` ← **Standardzweig** | Version 4.1.1: WLAN-Lite, IPv6-Routing und SLAAC, Klassenraum-Codec v2, geführte OSI-Diagnose. Davor 4.0 (IPv6 auf einem Link, OSPFv2, STP/RSTP, EtherChannel, Prüfungsmodus AP1/AP2/WiSo/Projektmappe, Lehrplan LF1–12) sowie 3.x und 2.x (Klassenraum Stufen A+B, Subnetting-Abteilung, Oberflächen-Runden) — Einzelheiten im [CHANGELOG](docs/CHANGELOG.md). **Hier spielt die Browser-Fassung.** |
| `master`, Tag `v1.1`             | Version 1.1                                                                                                                                                                                                                                                                                                                                                                                          |
| Tag `endversion-1.0`             | Rückfallstand 1.0                                                                                                                                                                                                                                                                                                                                                                                    |

**Im Klon liegt keine `.exe` und keine APK** (`Programm/` enthält nur Hilfsdateien; die
Binärdateien sind nicht versioniert). Die `.exe` baut der Windows-Läufer bei jeder
Veröffentlichung aus dem Tag und hängt sie an das Release — stabiler Link:
`https://github.com/Vexx-oss/NetLab/releases/latest/download/Netzwerk-Labor.exe`. Wer die
Hülle bewusst lokal neu bauen will: `python bauen.py`, dann
`cargo build --release --features custom-protocol` in `shell/src-tauri` (siehe
[`docs/Bauen.md`](docs/Bauen.md)).

## Klassenraum

Der **Klassenraum** ist die Lehrkraft-Funktion: Die Lehrkraft sagt einen kurzen Code an,
jedes Gerät baut denselben Auftrag selbst — ohne Konto, ohne Server, ohne Netz; danach
werden Ergebnis-Codes eingesammelt und als Ampel gezeigt.

**Stand (an der Quelle geprüft, Fassung 4.1.0):** Die **Stufen A und B** sind gebaut — der
Auftragscode (`src/spiel/klassenraum-codec.js`, `src/spiel/klassenraum.js`) und die zwei
Ansichten (`src/ui/klassenraum.js`) sind im Repo und werden von `bauen.py` mitgebaut.
Seit 4.1 hat der Code zwei Formen: `NL-XXXX-XX` (v1, 58 eingefrorene Aufträge, bleibt
byte-gleich gültig) und `NL2-XXXX-XXXX` (v2, 12 Bit, adressiert alle Handtickets).
**Ohne Bewertung, ohne Server, ohne QR.** Server (Stufe C) und QR (Stufe D) waren für 3.1
geplant und sind weiterhin **nicht gebaut**. Verträge und Belege:
[`Klassenraum – Umsetzungsreife Spezifikation.md`](<docs/entwicklung/Klassenraum – Umsetzungsreife Spezifikation.md>)
und [`docs/Architektur.md`](docs/Architektur.md) § 12 (Datenform § 12.1, API § 12.2, Grenzen
§ 12.8; Server und QR: § 12.6/§ 12.7) sowie § 35 (Codec v2).

**Anleitungen für den Unterricht:** [`Lehrkraft – Erste Stunde`](<docs/Lehrkraft – Erste Stunde.md>)
(Ablauf, Codes, Auswertung, ehrliche Grenzen) · [`Schueler – Erste fünf Minuten`](<docs/Schueler – Erste fünf Minuten.md>)
(Kurzblatt für Azubis: öffnen, Auftrag, Klassenraum-Code, Hilfe, Abgabe).

## Ehrliche Grenzen

- **Der Starttest prüft nur, dass die Seite lädt.** `tools/browser-linux.py` (bzw.
  `tools/starttest.py`) öffnet die Einzeldatei in Chromium/Chrome headless und misst Titel,
  DOM-Größe und einen Screenshot — keinen gespielten Auftrag. Ob die Live-Seite, ein Browser,
  ein Telefon oder die `.exe` auf einem bestimmten Rechner **spielbar** sind, ist damit
  **nicht geprüft** (so steht es auch in [`docs/STAND.md`](docs/STAND.md)).
- **Die Windows-`.exe` ist nicht signiert** → SmartScreen-Hinweis beim ersten Start.
- **Für Linux gibt es kein fertiges Paket.** Das Projekt wird auf Arch Linux entwickelt; wer
  `.deb` oder AppImage will, baut selbst (`cargo tauri build --bundles deb,appimage`, siehe
  [`docs/Bauen.md`](docs/Bauen.md)). Ob Leiste, Tray und globales Tastenkürzel unter Linux und
  Wayland funktionieren, ist **nicht geprüft**.
- Arbeitsspeicher im Leerlauf rund **0,5 GB** (WebView2 mit GPU-, Netzwerk- und
  Renderprozessen, gemessen am 07.10.2026 im Windows-Programm); die CPU ist praktisch null.
- Ob ein Browser `localStorage` für eine per Doppelklick geöffnete Datei (`file://`)
  dauerhaft behält, ist **nicht gemessen**.
- **Die Lizenz erlaubt kein Geldverdienen.** Spielen, Üben und Unterricht — auch in
  Schulen und Bildungseinrichtungen — sind frei. Verkaufen und kommerzielles Nutzen sind
  **nicht** erlaubt; dafür braucht es eine gesonderte Erlaubnis. Details:
  [`LIZENZ.md`](LIZENZ.md), verbindlich: [`LICENSE`](LICENSE) (PolyForm Noncommercial 1.0.0).
- **Weitergeben ist erlaubt, solange die Lizenz beiliegt.** Wer eine Kopie oder eine geänderte
  Fassung weitergibt, muss die Lizenztexte mitgeben und darf damit kein Geld verdienen; die
  Fassung darf nicht als das Original ausgegeben werden. Das gilt auch für einen eigenen
  Web-Auftritt mit der Einzeldatei. Wer kommerziell hosten oder vertreiben will, braucht eine
  gesonderte Erlaubnis. GitHub erlaubt jedem, ein öffentliches Repositorium zu **forken** — das
  ist eine Bedingung der Plattform und erweitert die Lizenz nicht.

Schriften: Atkinson Hyperlegible, Bricolage Grotesque, JetBrains Mono — SIL Open Font
License 1.1, Lizenztexte liegen bei. Inhalte nach bestem Wissen aus den Lernnotizen einer
FISI-Umschulung geprüft; im Zweifel gilt euer Unterricht.
