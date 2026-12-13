# Sicherheit

Dieses Projekt ist ein **offline laufendes Lernspiel** ohne Server, ohne Konten und ohne
Cloud. Es gibt keine Benutzerverwaltung und keine personenbezogenen Daten im Programm.
Trotzdem gilt: Sicherheitslücken bitte **privat** melden, nicht als öffentliches Issue.

## Wie melden

1. Auf GitHub: Reiter **Security** → **Report a vulnerability** (Security Advisories).
   Das ist der einzige offizielle Weg; eine E-Mail-Adresse wird bewusst nicht genannt.
2. Beschreibe: betroffene Fassung (siehe [docs/STAND.md](docs/STAND.md)), Betriebssystem,
   Browser bzw. Windows-Programm, Schritte, mögliche Auswirkung.
3. **Keine** Zugangsdaten, Schlüssel oder Spielstände mit Klarnamen mitschicken.

## Was erwartet werden darf — und was nicht

- Das Projekt wird **ehrenamtlich** gepflegt. Es gibt **keine** zugesagte Reaktionszeit und
  **kein** Bug-Bounty-Programm; das ist ehrlich so und keine Formalie.
- Gemeldete Lücken werden nach Schwere und Aufwand eingeordnet; behoben wird in der
  laufenden Ausbaurunde, nicht als Notfallprozess.
- Öffentlich gemacht wird eine Lücke erst nach einem Fix oder in Absprache.

## Was hier bewusst nicht gilt

- **Keine Secrets im Repo.** `.gitignore` schließt Zugangsdaten-Dateien aus
  (`*SECRETS*.txt`, `*secret*.txt`, `*passwoerter*.txt`, `*zugang*.txt`); der Beinahe-Unfall
  von vor 2.1 ist bereinigt. Auch der Android-Signaturschlüssel liegt außerhalb
  (`android/signatur/` ist ausgenommen) und kommt im Release-Ablauf nur über
  Repository-Secrets ins Spiel.
- **Keine Signatur der Windows-`.exe`.** Sie ist nicht signiert; SmartScreen warnt beim
  ersten Start. Das ist eine bekannte, dokumentierte Grenze, keine Lücke. Das gilt nur für
  die `.exe`; die Browser-Einzeldatei braucht keine Signatur.
- **Kein Netzwerkzugriff des Spiels.** Die Einzeldatei hat 0 Außenverweise
  (`python tools/einfach.py --pruefen`); das Android-Programm fordert keine Berechtigung an.
  Nur die veröffentlichte Seite unter `vexx-oss.github.io/NetLab/` muss geladen werden — das
  ist ein normaler Web-Abruf ohne Konto und ohne Telemetrie.

## Unterstützte Fassungen

Gepflegt wird der Stand des Zweigs `ausbau-1.2` (Standardzweig, derzeit Fassung 4.1.1) und
die jeweils neueste Veröffentlichung. Ältere Stände werden nicht rückwirkend mit
Sicherheitsfixes versorgt.
