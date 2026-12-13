# Fleet – 4.0 „Prüfungsreif“

> **Status:** abgeschlossen — W0–W3 sind gebaut, 4.0.0 ist als `v4.0.0` getaggt (geprüft
> 13.12.2026). Verbindliche Arbeitsgrundlage war diese Datei für die Sitzung, die Fassung 4.0.0
> gebaut hat; sie ergänzt [`AGENTS.md`](../../AGENTS.md) um die Ausnahmen A4–A6 (aktuell gilt
> zusätzlich A7). Alles dort Genannte bleibt gültig.
> Der Plan stammt aus der Analyse vom 28.11.2026 (Simulation/CCNA, FISI-Curriculum, Didaktik, Codeaudit).

## 1 · Ziel

NetLab von einem sehr guten IPv4-Störungssimulator zu einem **prüfungsreifen Lernlabor** machen:

- **CCNA 200-301:** gewichtete Abdeckung von 40–45 % auf ≥ 80 % (IPv6, OSPF, STP/RSTP,
  EtherChannel, WLAN-Lite, FHRP, Betriebsdienste, Automation-Lite).
- **FISI AP1/AP2:** Lernfeld-Mapping LF1–12, AP1 90 min, AP2 2×90 min + WiSo 60 min,
  Projektmappe (Lastenheft → Doku → Präsentation → Fachgespräch).
- **Didaktik:** kein Mastery-Reset, Hilfe an eigenen Versuch gekoppelt, Selbsterklärung,
  Adaptivität je Fertigkeit, Interleaving.
- **Qualität:** ein Modul-Manifest, schrittweise Spielstand-Migration, statische Gates,
  Linux-Browser-Gate, A11y-Fixes, Budget für Größe und Startzeit.

**Nicht in 4.0:** vollständige IOS-Parität, BGP/MPLS, echte Cisco-Images, Server/Cloud-Backend,
KI-Tutor mit externer API, Grafik-Overhaul, Aufteilen der God-Module.

## 2 · Rollen und Schreibzonen

Ein Schreiber je Datei. Kein Agent schreibt außerhalb seiner Zone. Commits macht nur der Integrator.

| Rolle                   | Auftrag                                                         | Schreibzone                                                                                                        |
| ----------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Integrator**          | Merge-Queue, Gates, `stand.py`, Release                         | `bauen.py`, `src/module.json`, Git, `docs/STAND.md`, `README.md`                                                   |
| **Architekt**           | Verträge zuerst (IPv6, OSPF, STP, Multicast, Prüfung, State v4) | `docs/Architektur.md`, `docs/entwicklung/**`                                                                       |
| **Squad A „Adressen“**  | IPv6 dual-stack, NDP/SLAAC, DHCPv6, ACL6                        | `src/kern/netz6.js`, `src/sim/ipv6*.js`, `src/cli/ipv6*.js`, `src/daten/tickets-ipv6.js`, `src/daten/wiki-ipv6.js` |
| **Squad B „Wege“**      | OSPFv2, Routenwahl, FHRP                                        | `src/sim/ospf.js`, `src/sim/fhrp.js`, `src/cli/ospf*.js`, `src/daten/tickets-ospf.js`                              |
| **Squad C „Schleifen“** | STP/RSTP, EtherChannel/LACP, Loop-Labs                          | `src/sim/stp.js`, `src/sim/lag.js`, `src/sim/switch.js`, `src/cli/stp*.js`                                         |
| **Squad D „Prüfung“**   | AP1/AP2, WiSo, Projektmappe, Fachgespräch                       | `src/spiel/pruefung*.js`, `src/ui/pruefung*.js`, `src/daten/pruefung*.js`                                          |
| **Squad E „Betrieb“**   | Serverrollen, Monitoring, Backup, ITIL, Schutzbedarf            | `src/daten/betrieb*.js`, `src/spiel/betrieb*.js`, `src/ui/betrieb*.js`                                             |
| **Squad F „Klasse“**    | Lernfeld-Mapping, Lernpfad, Classroom C, Arbeitsblätter         | `src/spiel/lehrplan*.js`, `src/spiel/klassenraum*.js`, `src/ui/klassenraum.js`, `docs/Lehrkraft*.md`               |
| **Squad G „Härte“**     | A11y, Performance, State, Tests, CI                             | `src/stil/**`, `tests/**`, `tools/**`, `.github/**`                                                                |
| **Wächter**             | CCNA-Fachprüfer, FISI-Lehrer, Bug-Hunter, A11y-Audit            | nur lesen                                                                                                          |

## 3 · Wellen

| Welle               | Dauer    | Aktiv                    | Ergebnis                                      |
| ------------------- | -------- | ------------------------ | --------------------------------------------- |
| **W0 Fundament**    | 1–2 Tage | Integrator, Architekt, G | Manifest, Migration, Gates, Hygiene, Verträge |
| **W1 CCNA-Kern**    | 6–8 Tage | A, B, C, G, Doku         | IPv6, OSPF, STP/EtherChannel spielbar         |
| **W2 FISI-Prüfung** | 6–8 Tage | D, E, F, G               | AP1/AP2/WiSo/Projekt, Betrieb, Lernpfad       |
| **W3 Härtung**      | 4–5 Tage | Wächter, Integrator, G   | Bugfixes, A11y, RC 4.0.0                      |

## 4 · W0 – Fundament (Checkliste)

- [x] Arbeitskopie `~/Work/NetLab`, Zweig `fleet/4.0`, Baseline messen (1.384/1.384 grün, 0 übersprungen, 4.219.830 B, Bau 0,15 s).
- [x] A4–A6 in `AGENTS.md`, diese Datei.
- [x] `netlab_v4_fixed.zip` aus dem Index nehmen, lokal behalten, `.gitignore`.
- [x] `src/module.json` als **einzige** Modulquelle; `bauen.py`, `tests/run.js`,
      `tools/sim-stand.js`, `tools/texte-messen.js`, `tools/stand.py` konsumieren sie.
- [x] `tools/modul-pruefen.py` + Gate: jede `src/**/*.js` ist genau einmal gelistet (150 Dateien, grün).
- [x] `tools/statik.py`: verbotene APIs in headless Schichten, keine Netzwerk-APIs,
      Dateigrößen-Budget, `console.log` in `src/`, tote Dateien (grün, 2 dokumentierte Ausnahmen).
- [x] `tools/gate.sh`: Tests, Build, Sim-Referenz, Klassen, Ethos, Stand, Modul, Statik — gebaut,
      12 Schritte, endet mit `GATE GRÜN` oder `ABBRUCH: Schritt N …` (Stand 13.12.2026).
- [x] Spielstand: eine Schemaversion (`SPEICHER_SCHEMA_MAX` in `kern/basis.js`), schrittweise Migrationen,
      Fixtures v1–v3, Test „v_n → aktuell“.
- [x] Vertrag IPv6-Pilot (`docs/Architektur.md` § 28); Multicast/OSPF/STP/Prüfung folgen.
- [x] Linux-Browser-Gate: `tools/browser-linux.py` (Chromium/Chrome headless, ohne CDP und ohne Playwright).
- [x] `docs/STAND.md` nach jedem Merge über `stand.py`, nie von Hand.

## 5 · Gates (nach jedem Merge)

```bash
sh tools/test.sh                 # N/N grün, 0 übersprungen
node tools/sim-stand.js          # deterministisch
python tools/klassen.py          # 0 Klassen ohne CSS
python tools/ethos.py            # keine Regel schlechter
python tools/stand.py --pruefen  # 0 Abweichung
python bauen.py && python tools/einfach.py
python tools/abnahme.py
python tools/modul-pruefen.py
python tools/statik.py
```

**Budgets:** Einzeldatei < 6,5 MB · Start < 2,5 s · ein Sim-Lauf < 50 ms · Testsuite < 4 min ·
0 JS-Fehler in 5 Kernansichten · 0 A11y-Verstöße.

## 6 · Definition of Done je Feature

1. Vertrag in `docs/Architektur.md`.
2. Datenmodell + Migration (alte Stände bleiben spielbar).
3. Sim-Verhalten + neue `Sim.GRUENDE`.
4. CLI-Befehle + `show`.
5. UI erreichbar (nicht nur Konsole).
6. Inhalt: Ticket/Training/Wiki + Quelle.
7. Tests: Unit + Golden Trace + End-to-End.
8. `STAND`, Screenshot, CHANGELOG aktualisiert.

**Wirkung vor Grün:** Jedes Feature braucht einen Nachweis, der den Weg
Ticket → CLI → Sim → Ziel prüft, plus einen Screenshot der Oberfläche.

## 7 · Bekannte Schulden (Stand 28.11.2026)

| #   | Schuld                                   | Beleg                                                                    | Welle |
| --- | ---------------------------------------- | ------------------------------------------------------------------------ | ----- |
| 1   | Modulliste 5×                            | `bauen.py`, `run.js`, `stand.py`, `sim-stand.js`, `texte-messen.js`      | W0    |
| 2   | Schemaversion 2×, Migration monolithisch | `kern/basis.js:145`, `spiel/zustand.js:16,49-97`                         | W0    |
| 3   | Determinismus 3× kopiert                 | `kern/basis.js:42`, `spiel/subnetz.js:64`, `ui/subnetz-werkzeuge.js:850` | W0    |
| 4   | Test-Isolation fehlt, 86 Quelltext-Leser | `tests/run.js:49-70`                                                     | W3    |
| 5   | Monkey-Patches statt Hooks               | 5 Stellen                                                                | W3    |
| 6   | Overlay 4×                               | `app.js`, `spiel.js`, `hub.js`, `uebergabe.js`                           | W3    |
| 7   | `store` klont den ganzen Stand           | `kern/basis.js:74-75`                                                    | W3    |
| 8   | Zip 11,8 MB im Index                     | `git ls-files`                                                           | W0    |
| 9   | Browser-Gates nur Windows                | `.github/CI-GATES-3.0.md:47`                                             | W0    |
| 10  | Keine Typen/Lint                         | kein `package.json`                                                      | W3    |

## 7 · Laufender Stand (28.11.2026)

| Welle | Status     | Inhalt                                                                    |
| ----- | ---------- | ------------------------------------------------------------------------- |
| W0    | **fertig** | Modulquelle, Migration, Statik/Gate, Browser-Smoke, Hygiene, IPv6-Vertrag |
| W1a   | **fertig** | IPv6-Pilot (IP6, NDP, Ping6, Konsole, Terminal, Inspektor)                |
| W1b   | **fertig** | OSPFv2: Multicast, Nachbarn, LSDB/SPF, O-Routen, config-router, Inhalt    |
| W2a   | **fertig** | AP1 2×90, AP2 2 Teile, WiSo 60 Fragen, Projektmappe, IHK-Noten, Review    |
| W3a   | **fertig** | A11y (Dialograhmen, Leiste, 44 px, Schriftgröße) + Didaktik L1/L2/S1/S2   |
| W1c   | **fertig** | STP/RSTP + EtherChannel (Vertrag § 30)                                    |
| W2b   | **fertig** | Lernfeld-Mapping LF1–12, Auswertung, Lehrplan-Ansicht                     |
| W2c   | **fertig** | OSPF im Inspektor sichtbar (`src/ui/inspektor.js`)                        |

## 8 · Messwerte W0 (28.11.2026, selbst gemessen)

| Größe           |                      Vorher |                   Nach W0 |
| --------------- | --------------------------: | ------------------------: |
| Tests           |                 1.384/1.384 |           **1.410/1.410** |
| Testdateien     |                         174 |                       178 |
| headless Module |                         100 |                       102 |
| Bau-Module      |                         149 |                       151 |
| src/            | 148 Dateien / 43.278 Zeilen |              150 / 43.715 |
| Zip im Index    |                     11,8 MB |        0 (lokal behalten) |
| Modulquellen    |                           5 | **1** (`src/module.json`) |

Der IPv6-Kern ist mit 14 fokussierten Tests belegt (Adressen + Pilot). Die Konsole/Inspektor
folgen im selben Zweig; die Zahlen werden am Ende erneut über `stand.py` gezogen, nie von Hand.

## 9 · Abbruchkriterien

- Tests rot, die nicht innerhalb einer Sitzung erklärt und behoben werden können → Merge zurückstellen.
- Ein Feature ist nur über die Konsole erreichbar → nicht fertig.
- Alte Spielstände werden still verworfen → sofortiger Stopp, Migration reparieren.
- Einzeldatei > 6,5 MB oder Start > 2,5 s → Inhalt kürzen, nicht Budget erhöhen.
- Zwei Agenten schreiben dieselbe Datei → Integrator stoppt, Zone neu schneiden.
- Push, Tag oder Release ohne ausdrückliche Zustimmung → verboten.
