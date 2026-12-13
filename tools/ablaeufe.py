"""Prueft die GitHub-Ablaeufe: Ausloeser, Jobs, Schritte und die verbotenen Muster.

Bleibt im Repo, weil hier zwei echte Fehler durchgerutscht sind:

* Ein Doppelpunkt in einem Schritt-Namen ("Lernmotor: Kopie, Bau, Rueckfall") macht das
  YAML ungueltig; GitHub lehnt den ganzen Ablauf ab — gemerkt erst nach dem Push.
* `configure-pages` mit `enablement: true` scheitert mit dem Standard-Token und riss den
  ganzen Lauf mit, sodass nicht einmal die Tests liefen.

Warum ohne PyYAML: Die Pruefung laeuft auch auf dem GitHub-Runner, und dort ist PyYAML
nicht installiert. Mit `import yaml` scheiterte genau dieser Schritt (gemessen
05.10.2026). Deshalb liest dieses Werkzeug die Ablaeufe mit einem kleinen eigenen Leser,
der fuer Ablaeufe ausreicht: Einrueckung, Schluessel, Listen, Bloecke.

Aufruf: python tools/ablaeufe.py
"""
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
HIER = Path(__file__).resolve().parent.parent
ORDNER = HIER / ".github" / "workflows"

# Schluessel, die ein Schritt haben muss (eines davon).
SCHRITT_SCHLUESSEL = ("name", "uses", "run")


# ---------------------------------------------------------------- kleiner YAML-Leser
def _einrueckung(zeile: str) -> int:
    return len(zeile) - len(zeile.lstrip(" "))


def _ohne_kommentar(zeile: str) -> str:
    """Kommentar am Zeilenende entfernen — aber '#' in Anfuehrungszeichen behalten."""
    in_einfach = in_doppelt = False
    for i, z in enumerate(zeile):
        if z == "'" and not in_doppelt:
            in_einfach = not in_einfach
        elif z == '"' and not in_einfach:
            in_doppelt = not in_doppelt
        elif z == "#" and not in_einfach and not in_doppelt and (i == 0 or zeile[i - 1] in " \t"):
            return zeile[:i]
    return zeile


def _wert(text: str):
    t = text.strip()
    if not t:
        return None
    if t[0] in "'\"" and t[-1] == t[0] and len(t) >= 2:
        return t[1:-1]
    if t in ("true", "True"):
        return True
    if t in ("false", "False"):
        return False
    if t.startswith("[") and t.endswith("]"):
        innen = t[1:-1].strip()
        return [x.strip().strip("'\"") for x in innen.split(",")] if innen else []
    return t


def lies(pfad: Path) -> dict:
    """Liest die Struktur, die fuer Ablaeufe zaehlt: Block-Mappings und Listen.

    Der Kern ist eine Regel: eine Zeile auf Einrueckung N gehoert zum Block auf
    Einrueckung < N. Ist der erste Eintrag eines Blocks ein "- ", ist es eine Liste, und
    dann bleiben ALLE Eintraege auf dieser Einrueckung Listeneintraege — auch die mit
    Unterblock. Genau daran ist der erste Versuch gescheitert: er hat nach dem ersten
    Eintrag mit Unterblock die Liste verlassen und nur 2 statt 12 Schritte gesehen.
    """
    roh = []
    for nr, zeile in enumerate(pfad.read_text(encoding="utf-8").splitlines(), 1):
        zeile = _ohne_kommentar(zeile.rstrip())
        if zeile.strip():
            roh.append((nr, _einrueckung(zeile), zeile.strip()))
    if not roh:
        return {}

    def block(i: int, einrueckung: int, ist_liste: bool):
        ergebnis = [] if ist_liste else {}
        while i < len(roh):
            nr, ein, text = roh[i]
            if ein < einrueckung:
                break
            if ein > einrueckung:
                # Tiefer als erwartet, ohne Einleitung: ueberspringen statt aussteigen.
                i += 1
                continue

            if ist_liste:
                if not text.startswith("- "):
                    break
                rest = text[2:].strip()
                if not rest:
                    unter = roh[i + 1][1] if i + 1 < len(roh) else ein + 2
                    unter_liste = i + 1 < len(roh) and roh[i + 1][2].startswith("- ")
                    wert, i = block(i + 1, unter, unter_liste)
                    ergebnis.append(wert)
                    continue
                if ":" in rest:
                    schluessel, _, wert_text = rest.partition(":")
                    eintrag = {}
                    if wert_text.strip():
                        eintrag[schluessel.strip()] = _wert(wert_text)
                        i += 1
                    else:
                        i += 1
                        if i < len(roh) and roh[i][1] > ein:
                            unter_liste = roh[i][2].startswith("- ")
                            # Ein Block-Skalar (| oder >) hat keine Struktur, die uns
                            # interessiert — als leeren Block lesen, nicht als Text.
                            wert, i = block(i, roh[i][1], unter_liste)
                            eintrag[schluessel.strip()] = wert
                        else:
                            eintrag[schluessel.strip()] = None
                    # Folgezeilen desselben Eintrags stehen tiefer als der "- "-Strich.
                    while (i < len(roh) and roh[i][1] > ein and not roh[i][2].startswith("- ")):
                        _, _, z_text = roh[i]
                        if ":" not in z_text:
                            i += 1
                            continue
                        s, _, w = z_text.partition(":")
                        s = s.strip()
                        i += 1
                        if w.strip():
                            eintrag[s] = _wert(w)
                        elif i < len(roh) and roh[i][1] > ein:
                            unter_liste = roh[i][2].startswith("- ")
                            wert, i = block(i, roh[i][1], unter_liste)
                            eintrag[s] = wert
                        else:
                            eintrag[s] = None
                    ergebnis.append(eintrag)
                else:
                    ergebnis.append(_wert(rest))
                    i += 1
                continue

            if text.startswith("- "):
                break
            if ":" not in text:
                i += 1
                continue
            schluessel, _, wert_text = text.partition(":")
            schluessel = schluessel.strip()
            i += 1
            if wert_text.strip():
                ergebnis[schluessel] = _wert(wert_text)
            elif i < len(roh) and roh[i][1] > ein:
                unter_liste = roh[i][2].startswith("- ")
                wert, i = block(i, roh[i][1], unter_liste)
                ergebnis[schluessel] = wert
            else:
                ergebnis[schluessel] = None
        return ergebnis, i

    wert, _ = block(0, roh[0][1], roh[0][2].startswith("- "))
    return wert if isinstance(wert, dict) else {}


def _schritte(d: dict) -> list[dict]:
    return [s for job in (d.get("jobs") or {}).values()
            if isinstance(job, dict) for s in (job.get("steps") or []) if isinstance(s, dict)]


# ---------------------------------------------------------------------------- Pruefung
def pruefe(pfad: Path) -> tuple[list[str], list[str]]:
    """Gibt (Meldungen, Fehler) zurueck."""
    meldungen, fehler = [], []
    rel = pfad.relative_to(HIER).as_posix()
    try:
        d = lies(pfad)
    except Exception as e:                                    # noqa: BLE001
        return [f"ROT  {rel}"], [f"{rel}: nicht lesbar — {e}"]

    if not d.get("jobs"):
        return [f"ROT  {rel}"], [f"{rel}: kein 'jobs'"]
    if not d.get("on"):
        fehler.append(f"{rel}: kein Auslöser ('on')")

    ausloeser = d["on"]
    namen = list(ausloeser) if isinstance(ausloeser, dict) else ([ausloeser] if ausloeser else [])
    meldungen.append(f"GRUEN {rel}")
    meldungen.append(f"      Auslöser: {', '.join(namen) or '?'}")
    for name, job in d["jobs"].items():
        if not isinstance(job, dict):
            fehler.append(f"{rel}: Job {name} ist kein Block")
            continue
        schritte = job.get("steps") or []
        meldungen.append(f"      Job {name}: {len(schritte)} Schritte auf {job.get('runs-on', '?')}")
        for s in schritte:
            if not isinstance(s, dict):
                fehler.append(f"{rel}: Schritt ohne Block in Job {name}")
                continue
            if not any(k in s for k in SCHRITT_SCHLUESSEL):
                fehler.append(f"{rel}: Schritt ohne name/uses/run in Job {name}")
    return meldungen, fehler


def pruefe_seite(fehler: list[str]) -> None:
    """Zusatzregeln fuer den veroeffentlichenden Ablauf."""
    pfad = ORDNER / "seite.yml"
    if not pfad.is_file():
        return
    d = lies(pfad)
    alle = _schritte(d)

    for s in alle:
        if str(s.get("uses", "")).startswith("actions/configure-pages"):
            if (s.get("with") or {}).get("enablement") in (True, "true"):
                fehler.append("seite.yml: configure-pages mit enablement: true — das scheitert "
                              "mit dem Standard-Token (braucht PAT/App) und reisst den Lauf mit")

    deploy = next((s for s in alle if str(s.get("uses", "")).startswith("actions/deploy-pages")), None)
    if deploy is None:
        fehler.append("seite.yml: kein deploy-pages — es wuerde nichts veroeffentlicht")
    elif "if" not in deploy:
        fehler.append("seite.yml: deploy-pages ohne Bedingung — der Lauf wuerde rot, "
                      "solange Pages im Repository aus ist")

    # Ein zweiter Job ist eine Wartekette: wartet er auf einen Laeufer, bricht GitHub nach
    # rund 900 s den GANZEN Lauf ab, auch den erfolgreichen Teil (gemessen 05.10.2026).
    if len(d.get("jobs") or {}) > 1:
        fehler.append("seite.yml: mehr als ein Job — ein wartender zweiter Job kann den "
                      "ganzen Lauf nach ~900 s abbrechen (gemessen 05.10.2026)")

    # Kein Pfadfilter: Wer Pages einschaltet, aendert nichts an docs/. Mit Pfadfilter laeuft
    # der Ablauf dann nicht an, und die Seite bleibt 404 (gemessen 06.10.2026).
    ausloeser = d.get("on") or {}
    push = ausloeser.get("push") if isinstance(ausloeser, dict) else None
    if isinstance(push, dict) and push.get("paths"):
        fehler.append("seite.yml: Pfadfilter unter 'push' — dann laeuft der Ablauf beim "
                      "Einschalten von Pages nicht an und die Seite bleibt 404")


def pruefe_release(fehler: list[str]) -> None:
    """Zusatzregeln fuer den Ablauf, der Releases anlegt."""
    pfad = ORDNER / "release.yml"
    if not pfad.is_file():
        return
    d = lies(pfad)

    # Ohne Schreibrecht darf der Ablauf kein Release anlegen. Seit 3.0 gilt Least Privilege:
    # das Recht darf auf Workflow-EBENE (aeltere Form) oder auf JOB-EBENE stehen — nur die
    # Jobs, die ein Release anlegen oder Anhaenge hochladen, brauchen contents: write.
    rechte = d.get("permissions")
    schreibrecht = isinstance(rechte, dict) and rechte.get("contents") == "write"
    if not schreibrecht:
        for job in (d.get("jobs") or {}).values():
            job_rechte = job.get("permissions") if isinstance(job, dict) else None
            if isinstance(job_rechte, dict) and job_rechte.get("contents") == "write":
                schreibrecht = True
                break
    if not schreibrecht:
        fehler.append("release.yml: 'contents: write' fehlt (Workflow- oder Job-Ebene) — "
                      "ohne das darf der Ablauf kein Release anlegen")

    # Der Ausloeser muss Tags enthalten, sonst laeuft er beim Tag-Push nicht an.
    ausloeser = d.get("on") or {}
    push = ausloeser.get("push") if isinstance(ausloeser, dict) else None
    hat_tags = isinstance(push, dict) and bool(push.get("tags"))
    if not hat_tags:
        fehler.append("release.yml: kein Tag-Ausloeser unter 'push' — beim Setzen eines "
                      "Versions-Tags liefe kein Release an")

    # Vor dem Veroeffentlichen pruefen.
    texte = " ".join((s.get("run") or "") for s in _schritte(d))
    for pflicht in ("tools/test.sh", "tools/paket.py"):
        if pflicht not in texte:
            fehler.append(f"release.yml: '{pflicht}' fehlt — es wuerde ungepruefte oder "
                          "unvollstaendige Ware veroeffentlicht")


def pruefe_oberflaeche(fehler: list[str]) -> None:
    """Zusatzregeln fuer den Browser-Ablauf (BAU-11/W5): die Gates muessen verdrahtet bleiben."""
    pfad = ORDNER / "browser.yml"
    if not pfad.is_file():
        fehler.append("browser.yml fehlt — Browser-/R12-Gates laufen nirgends")
        return
    d = lies(pfad)
    if not d.get("jobs"):
        fehler.append("browser.yml: kein 'jobs'")
        return
    if len(d["jobs"]) != 1:
        fehler.append("browser.yml: mehr als ein Job — ein wartender Job kann den Lauf "
                      "nach ~900 s abbrechen (gemessen 05.10.2026)")
    job = next(iter(d["jobs"].values()))
    if not isinstance(job, dict):
        fehler.append("browser.yml: Job ist kein Block")
        return
    if str(job.get("runs-on")) != "windows-latest":
        fehler.append("browser.yml: runs-on ist nicht windows-latest — dort fehlt Edge headless")
    if job.get("timeout-minutes") is None:
        fehler.append("browser.yml: timeout-minutes fehlt — ein haengender Edge-Lauf "
                      "wuerde den Lauf bis zum Plattform-Abbruch blockieren")
    # Block-Skalare (run: |) sieht der kleine YAML-Leser als leeren Text; darum wird hier
    # der Dateitext selbst geprueft (Kommentare entfernt, damit kein Kommentar ein Gate vortaeuscht).
    texte = "\n".join(_ohne_kommentar(z) for z in pfad.read_text(encoding="utf-8").splitlines())
    pflicht = (
        ("tools/rauch.py --gegenprobe", "Rauch-Gegenprobe (muss rot werden)"),
        ("tools/rauch.py --r12", "Rauchtest + R12-Rohmessung"),
        ("tools/ethos.py --r12", "verbindliche R12-Ratsche"),
        ("tools/menueprobe.py --lauf", "Menueprobe ueber alle Profile"),
        ("Gegenprobe: rot wie erwartet", "Pflichtzeile der Rauch-Gegenprobe"),
        ("R12-ZAHL", "Pflichtzeile: R12-Zahl"),
        ("R12-RATSCHE", "Pflichtzeile: Ratschen-Status"),
        ("5 von 5 Profilen gemessen", "Pflichtzeile der Menueprobe"),
    )
    for muster, titel in pflicht:
        if muster not in texte:
            fehler.append(f"browser.yml: '{muster}' fehlt ({titel})")


def pruefe_ci_gates(fehler: list[str]) -> None:
    """Die W5-Gates muessen in pruefen.yml verdrahtet bleiben (nicht spurlos entfernbar)."""
    pfad = ORDNER / "pruefen.yml"
    if not pfad.is_file():
        fehler.append("pruefen.yml fehlt")
        return
    d = lies(pfad)
    if not d.get("jobs"):
        fehler.append("pruefen.yml: kein 'jobs'")
        return
    # Wie bei browser.yml: den Dateitext pruefen (Block-Skalare sind im Parser leer).
    texte = "\n".join(_ohne_kommentar(z) for z in pfad.read_text(encoding="utf-8").splitlines())
    for muster, titel in (
        ("tools/syntax.js", "QUA-01 JS-Syntax-Gate"),
        ("tools/doku-claims.py --pruefen", "DOK-03 Werte-Gate der Doku"),
        ("tools/abnahme-3.0.py --schnell", "VIS-01 DoD-Gate (schneller CI-Modus)"),
    ):
        if muster not in texte:
            fehler.append(f"pruefen.yml: '{muster}' fehlt ({titel})")


def _run_bloecke(pfad: Path) -> list[str]:
    """Alle `run:`-Skripte einer Ablaufdatei als Text (Block-Skalare per Einrueckung)."""
    zeilen = pfad.read_text(encoding="utf-8").splitlines()
    bloecke = []
    i = 0
    while i < len(zeilen):
        m = re.match(r"^(\s*)run:\s*[|>]", zeilen[i])
        if not m:
            i += 1
            continue
        ein = len(m.group(1))
        i += 1
        sammlung = []
        while i < len(zeilen):
            z = zeilen[i]
            if z.strip() and _einrueckung(z) <= ein:
                break
            sammlung.append(z)
            i += 1
        bloecke.append("\n".join(sammlung))
    return bloecke


def pruefe_haerten(fehler: list[str]) -> None:
    """Reproduzierbarkeit und Injektionsschutz: Regeln, die sonst still veralten.

    Diese Pruefung ist absichtlich streng: sie haelt die Entscheidungen aus der
    CI-Haertung (13.12.2026) fest, damit ein spaeterer Umbau sie nicht unbemerkt
    zurueckdreht.
    """
    dateien = sorted(ORDNER.glob("*.yml")) + sorted(ORDNER.glob("*.yaml"))
    for pfad in dateien:
        rel = pfad.relative_to(HIER).as_posix()
        d = lies(pfad)
        rechte = d.get("permissions")
        if not isinstance(rechte, dict):
            fehler.append(f"{rel}: keine Workflow-Rechte ('permissions') — erbt Repo-Defaults")
        for name, job in (d.get("jobs") or {}).items():
            if isinstance(job, dict) and job.get("timeout-minutes") is None:
                fehler.append(f"{rel}: Job {name} ohne timeout-minutes — ein Haenger "
                              "laeuft bis zum Plattform-Abbruch")

        # Node und Python kommen aus je EINER Datei, nicht aus drei verstreuten Literalen.
        # Kommentare werden entfernt, damit eine auskommentierte Zeile kein Gate vortaeuscht.
        roh = "\n".join(_ohne_kommentar(z) for z in pfad.read_text(encoding="utf-8").splitlines())
        if "actions/setup-node@" in roh:
            if "node-version-file: .nvmrc" not in roh:
                fehler.append(f"{rel}: setup-node ohne node-version-file: .nvmrc")
            if re.search(r"node-version:\s*['\"]?\d", roh):
                fehler.append(f"{rel}: feste node-version statt .nvmrc — CI und Rechner "
                              "laufen sonst auseinander")
        if "actions/setup-python@" in roh:
            if "python-version-file: .python-version" not in roh:
                fehler.append(f"{rel}: setup-python ohne python-version-file: .python-version")
            if re.search(r"python-version:\s*['\"]?\d", roh):
                fehler.append(f"{rel}: feste python-version statt .python-version")

        # Nutzereingaben duerfen nicht in den Skripttext interpoliert werden.
        for block in _run_bloecke(pfad):
            if "${{ github.event.inputs." in block or "${{ steps.tag.outputs." in block:
                fehler.append(f"{rel}: Nutzereingabe/Output direkt im run-Block — ueber env: "
                              "fuehren, sonst Injektionsrisiko")

    # Die Reproduzierbarkeitsdateien sind Pflicht: CI und Rechner lesen dieselbe Quelle.
    for pflicht in (".nvmrc", ".python-version", "pyproject.toml", ".github/dependabot.yml"):
        if not (HIER / pflicht).is_file():
            fehler.append(f"{pflicht} fehlt — Versionen/Abhaengigkeiten sind nicht deklariert")

    # Der Browser-Ablauf misst auf Windows und braucht einen Zeitplan als Rueckfall.
    browser = ORDNER / "browser.yml"
    if browser.is_file():
        d = lies(browser)
        ausloeser = d.get("on") or {}
        if not (isinstance(ausloeser, dict) and ausloeser.get("schedule")):
            fehler.append("browser.yml: kein 'schedule' — die Windows-Messung veraltet, "
                          "wenn kein Push sie ausloest")

    # pruefen.yml: Testlauf genau einmal, Stand-Pruefung liest dessen Protokoll; die
    # Frische-Gates decken alle drei grossen Erzeugnisse ab.
    pruefen = ORDNER / "pruefen.yml"
    if pruefen.is_file():
        roh = "\n".join(_ohne_kommentar(z) for z in pruefen.read_text(encoding="utf-8").splitlines())
        if roh.count("tools/test.sh") != 1:
            fehler.append("pruefen.yml: 'tools/test.sh' muss genau einmal vorkommen — "
                          "der Testlauf soll nicht doppelt starten")
        if "--testlog" not in roh:
            fehler.append("pruefen.yml: stand.py ohne --testlog — der Testlauf startet doppelt")
        diff_zeilen = [z for z in roh.splitlines() if "git diff --exit-code" in z]
        diff_text = " ".join(diff_zeilen)
        for erzeugnis in ("docs/doku", "docs/index.html", "Netzwerk-Labor.html"):
            if erzeugnis not in diff_text:
                fehler.append(f"pruefen.yml: Frische-Gate fuer {erzeugnis} fehlt")


def main() -> int:
    dateien = sorted(ORDNER.glob("*.yml")) + sorted(ORDNER.glob("*.yaml"))
    if not dateien:
        print(f"ROT: keine Ablaeufe unter {ORDNER}")
        return 1

    fehler, meldungen = [], []
    for pfad in dateien:
        m, f = pruefe(pfad)
        meldungen += m
        fehler += f
        print("\n".join(m))
        print()
    pruefe_seite(fehler)
    pruefe_release(fehler)
    pruefe_oberflaeche(fehler)
    pruefe_ci_gates(fehler)
    pruefe_haerten(fehler)

    if fehler:
        print("ROT:")
        for f in fehler:
            print("  - " + f)
        return 1
    print("GRUEN: alle Ablaeufe gueltig und vollstaendig.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
