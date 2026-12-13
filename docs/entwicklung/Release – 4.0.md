# Release – 4.0.0 „Prüfungsreif"

> **Status:** abgeschlossen (28.11.2026) — 4.0.0 ist fertig gebaut und lokal als `v4.0.0`
> getaggt (geprüft 13.12.2026 mit `git tag --list`). Ob Push und GitHub-Release erfolgt sind,
> ist hier **nicht** gemessen; das prüft der Integrator. Diese Datei bleibt die Checkliste jener
> Fassung und ersetzt nicht `docs/SITZUNGSABSCHLUSS.md` und nicht `AGENTS.md`. Push, Tag und
> Release nur mit ausdrücklicher Zustimmung des Nutzers (Regel 2, A4).

## 1 · Was 4.0 können muss

- [x] IPv6 auf einem Link (Adresse, NDP, Ping6, Konsole, Terminal, Inspektor) — **fertig**.
- [x] OSPFv2 (Nachbarn, LSDB, Routen, Konvergenz, Multi-Area) — Vertrag § 29.
- [x] STP/RSTP + EtherChannel (Root, Rollen, Zustände, BPDU Guard, LACP) — Vertrag § 30.
- [x] AP1 90 min, AP2 2×90 min, WiSo 60 min, Projektmappe — Vertrag § 31.
- [x] Lernfeld-Mapping LF1–12 und Lernpfad (W2b).
- [x] A11y: Ergebnisdialog-Fokus, Leiste tastaturfähig, Hilfe 44 px, Schriftgröße.
- [x] Didaktik: kein Mastery-Reset, Hilfe an Versuch, Ergebnisbildschirm 3 Blöcke, Code-Historie.
- [x] Keine offenen „nicht gemessen“-Punkte, die eine Kernaussage tragen (Ausnahmen in STAND).

## 2 · Zahlen und Fassung

1. `python tools/fassung-ziehen.py --neu 4.0.0` (Trockenlauf), dann `--setzen`.
2. `VERSION_CODE` in `android/bauen.py` von Hand nachziehen (muss über dem abgeleiteten Wert liegen).
3. `python tools/stand.py` → `docs/STAND.md` + README-Block.
4. `python tools/seite.py` → `docs/doku/`; danach noch einmal `stand.py`, dann `seite.py`.
5. `python tools/stand.py --pruefen` → 0 Abweichung.

## 3 · Bauen und prüfen

```bash
python bauen.py
python tools/einfach.py
python tools/einfach.py --ziel Netzwerk-Labor.html
sh tools/gate.sh
python tools/abnahme.py
python tools/browser-linux.py
```

- [x] Einzeldatei byte-gleich (`stand.py` weist den SHA256 aus), 0 Außenverweise.
- [x] Testzahl in `STAND.md` = Bilanzzeile, 0 übersprungen.
- [x] `tests/sim-stand.json` unverändert (Simulation unverändert gegenüber Referenz).
- [x] Browser-Smoke: Titel, DOM > 100 KB, Screenshot 1366×900.
- [ ] Windows-`.exe` und APK: **nur prüfen, wenn die Umgebung es hergibt**; sonst ehrlich
      „nicht geprüft“ in README/Release-Notes. — Für 4.0.0 **nicht geprüft** (Befund steht im
      CHANGELOG-Abschnitt 4.0.0).

## 4 · Inhalt und Doku

- [x] `CHANGELOG.md`: Abschnitt 4.0.0 mit Feature, Grenzen, Messwerten (keine Handzahlen).
- [x] `README.md`: Sofort-spielen-Tabelle, Stand-Block (automatisch), Grenzen aktualisiert.
- [x] `docs/Architektur.md`: § 28–31, Stand-Tabelle.
- [ ] `docs/Lehrkraft – Erste Stunde.md`: neue Prüfungsformen und Lernfelder erwähnen. — Bei
      4.0.0 **nicht** nachgezogen (gemessen 13.12.2026: die Datei nennt weder AP1 noch AP2).
- [x] Wiki: OSPF/STP/Prüfung mit Quellen und ehrlichen Grenzen.

## 5 · Veröffentlichung (nur mit Zustimmung)

1. `git status` sauber, `git log` zeigt die W0–W3-Commits.
2. `git tag -a v4.0.0 -m "Netzwerk-Labor 4.0.0"`.
3. `git push origin fleet/4.0` und `git push origin v4.0.0` — **erst nach Freigabe**.
4. Release-Ablauf prüft: ZIP, HTML, EXE, APK, SHA256SUMS.
5. GitHub Pages: `docs/index.html` + `docs/doku/`; Live-Seite nachmessen.

## 6 · Rückfall

- Zweig `fleet/4.0` bleibt lokal; Tag `v4.0.0` markiert den Stand.
- Kein `reset --hard`, kein Force-Push. Bei einem Fehler: neuen Commit, kein Umschreiben.

## 7 · Bekannte Grenzen (müssen im Release stehen)

- Kein OSPFv3, kein BGP/MPLS, kein vollständiges IOS.
- Kein Server/Cloud-Backend, kein KI-Tutor, keine Bewertung durch einen Server.
- Windows-`.exe`/APK nur geprüft, wenn gebaut und gestartet; sonst „nicht geprüft“.
- Der Browser-Smoke prüft Laden und Screenshot, keine Klickpfade (dafür `rauch.py`).
- R12 nur mit `--dom` gemessen.
