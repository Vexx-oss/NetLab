# Release – 4.1.0 „CCNA-Kern schließen“

> **Status:** fertig gebaut (28.11.2026) — Gate grün, Abnahme 17/17, Paket gebaut.
> **Veröffentlichung: Sache des Integrators.** Die lokalen Tags `v4.0.0` und `v4.1.0` existieren
> (geprüft 13.12.2026 mit `git tag --list`); ob sie gepusht sind und ob ein GitHub-Release
> angelegt wurde, ist hier **nicht** gemessen und wird hier nicht behauptet. Push, Tag und
> Release laufen über den Integrator, nur mit Freigabe des Nutzers.

## 1 · Was 4.1 liefert

- [x] **WLAN-Lite** (Vertrag § 33): AP, Notebook, SSID→VLAN, WPA2/WPA3-PSK, Gastnetz,
      DHCP über den AP, zwei Tickets, Training, Wiki.
- [x] **IPv6-Routing + SLAAC** (Vertrag § 34): statische IPv6-Routen, Weiterleitung, Router
      Advertisements, SLAAC, `show ipv6 route`; **kein** DHCPv6/ACL6/OSPFv3.
- [x] **Classroom-Codec v2** (Vertrag § 35): 12 Bit, 8 Zeichen, alle Handtickets adressierbar,
      alte v1-Codes bleiben gültig.
- [x] **Geführte OSI-Diagnose**: alle sieben Schichten mit Frage/Werkzeug/Beweiszahl, automatische
      Zuordnung der Messungen, „als Nächstes“ von unten nach oben, Profi-Workflow in der Akte.
- [x] Zähl-Tests, STAND, Doku und Einzeldatei nachgezogen.
- [x] Gate + Abnahme grün; Paket gebaut.

## 2 · Bewusst nicht in 4.1 (5.0)

- FHRP (HSRP/VRRP), L3-Switch-Routing (`ip routing`, SVI), DHCPv6, ACL6.
- Test-Isolation/Parallelisierung (Suite bleibt bei ~3 min).
- Windows-`.exe`/Android-APK-Verifikation (weiter „nicht geprüft“, wenn nicht gebaut).
- WLAN-Physik, 802.1X/RADIUS, CAPWAP, Roaming.

## 3 · Release-Schritte

1. `python tools/fassung-ziehen.py --neu 4.1.0 --setzen`, `VERSION_CODE` auf 40101.
2. `python bauen.py`, `python tools/einfach.py` (2×).
3. `python tools/stand.py`, `python tools/seite.py`, `stand.py --pruefen`.
4. `sh tools/gate.sh`, `python tools/abnahme.py`.
5. Commit; `ausbau-1.2` fast-forward auf `fleet/4.0`.
6. Tags: `v4.0.0` auf den 4.0-Release-Commit, `v4.1.0` auf HEAD.
7. Push `ausbau-1.2` + beide Tags; GitHub-Pages-Lauf beobachten und Live-Seite nachmessen.

## 4 · Ehrliche Grenzen

- WLAN ist Lite (keine Funkphysik); IPv6-Routing ist statisch + SLAAC, kein DHCPv6.
- Codec v2: alle Handtickets, aber `tauglich:false` bleibt für nicht paketweise simulierte
  Themen (z. B. WLAN-Theorie) bestehen.
- Der Windows-Build und die APK werden nur geprüft, wenn die Umgebung sie baut.
