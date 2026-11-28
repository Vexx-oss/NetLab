"use strict";
/* WLAN-Lite (Architektur § 33): Assoziation, SSID→VLAN, WPA2/WPA3-PSK, Gastnetz, DHCP über den AP.
   Keine Funkphysik: Die Strecke ist ein Kabel notebook.wlan0 ↔ ap.wlan0; der AP taggt auf seinem
   Trunk Gi0/0 mit dem VLAN der SSID. Geprüft wird das echte Sim-Verhalten (Trace), nicht der Prompt. */
gruppe("Sim WLAN-Lite", () => {
  const gruendeIn = tr => (tr && tr.ereignisse ? tr.ereignisse : []).filter(e => e.grund).map(e => e.grund);
  const sendungen = (tr, geraet, port) => (tr && tr.ereignisse ? tr.ereignisse : [])
    .filter(e => e.art === "senden" && e.geraet === geraet && (port == null || e.port === port));

  /* Ein kleines WLAN-Labor: Switch mit VLAN 10 (Firma) und 20 (Gast), Server im Firmennetz,
     AP am Trunk Fa0/5, Notebook an der Funkseite. */
  function labor(o = {}){
    const n = Modell.neu();
    Modell.geraet(n, "switch", {id: "sw1", name: "SW1"});
    Modell.vlan(n, "sw1", 10, "Firma"); Modell.vlan(n, "sw1", 20, "Gast");
    Modell.geraet(n, "server", {id: "srv", name: "Server"});
    Modell.setzen(n, "srv", "if.eth0", {an: true, dhcp: false, ip: "192.168.10.10", maske: "255.255.255.0", gw: "192.168.10.1", dns: "", ip6: [], ip6auto: false});
    Modell.verbinden(n, {geraet: "srv"}, {geraet: "sw1", port: "Fa0/1"});
    Modell.setzen(n, "sw1", "ports.Fa0/1.accessVlan", 10);
    if (o.firmPc){
      Modell.geraet(n, "pc", {id: "pc1", name: "PC-Firma"});
      Modell.setzen(n, "pc1", "if.eth0", {an: true, dhcp: false, ip: "192.168.10.11", maske: "255.255.255.0", gw: "", dns: "", ip6: [], ip6auto: false});
      Modell.verbinden(n, {geraet: "pc1"}, {geraet: "sw1", port: "Fa0/2"});
      Modell.setzen(n, "sw1", "ports.Fa0/2.accessVlan", 10);
    }
    Modell.geraet(n, "ap", {id: "ap1", name: "AP1"});
    Modell.geraet(n, "notebook", {id: "nb1", name: "Notebook1", skin: "laptop"});
    Modell.verbinden(n, {geraet: "ap1", port: "wlan0"}, {geraet: "nb1", port: "wlan0"});
    Modell.verbinden(n, {geraet: "ap1", port: "Gi0/0"}, {geraet: "sw1", port: "Fa0/5"});
    Modell.setzen(n, "sw1", "ports.Fa0/5", {modus: "trunk", accessVlan: 1, trunkErlaubt: o.erlaubt == null ? "all" : o.erlaubt,
      nativeVlan: 1, shutdown: false, beschreibung: "AP1", portSecurity: null});
    const ssids = o.ssids || [
      {name: "Firma", vlan: 10, security: "wpa2-psk", psk: "firmen-geheim"},
      {name: "Gast", vlan: 20, security: "wpa3-psk", psk: "gast-geheim"},
    ];
    Modell.setzen(n, "ap1", "wlan", {uplink: "Gi0/0", ssids});
    Modell.setzen(n, "nb1", "wlan", {ssid: o.ssid || "Firma", psk: o.psk == null ? "firmen-geheim" : o.psk});
    Modell.setzen(n, "nb1", "if.wlan0", {an: true, dhcp: !!o.dhcp, ip: o.dhcp ? "" : "192.168.10.60",
      maske: o.dhcp ? "" : "255.255.255.0", gw: o.dhcp ? "" : "192.168.10.1", dns: o.dhcp ? "" : "192.168.10.10", ip6: [], ip6auto: false});
    if (o.dhcp) Modell.setzen(n, "srv", "dienste.dhcp", {an: true, pools: [
      {name: "FIRMA", netz: "192.168.10.0", maske: "255.255.255.0", gw: "192.168.10.1", dns: "192.168.10.10", start: "192.168.10.100", anzahl: 20}]});
    return n;
  }

  pruefe("Modell: ap und notebook mit Ports und Werkszustand, alte Netze bleiben gültig", () => {
    erwarte.gleich(Modell.PORTS.ap, ["Gi0/0", "wlan0"], "AP-Ports");
    erwarte.gleich(Modell.PORTS.notebook, ["wlan0"], "Notebook-Ports");
    erwarte.wahr(Modell.HOST.notebook, "notebook ist ein Host");
    const ap = Modell.werkszustand("ap", "AP1");
    erwarte.gleich(ap.wlan.uplink, "Gi0/0", "AP-Uplink");
    erwarte.wahr(ap.wlan.ssids.length >= 2, "Werkszustand bietet Firma und Gast an");
    for (const s of ap.wlan.ssids) erwarte.wahr(["wpa2-psk", "wpa3-psk", "open"].includes(s.security), "Sicherheit " + s.security);
    const nb = Modell.werkszustand("notebook", "NB1");
    erwarte.wahr(!!nb.if.wlan0, "Notebook hat wlan0 als Host-Schnittstelle");
    erwarte.gleich(typeof nb.wlan.ssid, "string", "Notebook kennt eine SSID");
    erwarte.gleich(typeof nb.wlan.psk, "string", "Notebook kennt eine PSK");
    /* Alte Netze bleiben gültig: das Referenznetz hat keine neuen Typen und meldet nichts. */
    const salon = DATEN.beispiele.salon();
    erwarte.gleich(Modell.pruefen(salon), [], "Salon bleibt ohne Befund");
    erwarte.wahr(Sim.ping(salon, "kasse", "drucker").ok, "Salon-Ping bleibt grün");
    /* wlan0 ist keine Buchse: Notebook an Switch wird abgelehnt. */
    const falsch = Modell.neu();
    Modell.geraet(falsch, "switch", {id: "s1"});
    Modell.geraet(falsch, "notebook", {id: "n1"});
    const v = Modell.verbinden(falsch, {geraet: "n1"}, {geraet: "s1"});
    erwarte.wahr(!!v.fehler, "Notebook ↔ Switch ohne AP wird abgelehnt");
  });

  pruefe("Assoziation: richtige SSID und PSK → Link oben, Ping geht, AP taggt VLAN 10 und enttaggt zurück", () => {
    const n = labor();
    const k = Modell.kabelAn(n, "nb1", "wlan0");
    erwarte.wahr(Modell.linkOben(n, k.kabel).oben, "Funklink ist oben");
    const r = Sim.ping(n, "nb1", "srv");
    erwarte.wahr(r.ok, "Ping über den AP: " + r.text);
    const rauf = sendungen(r.trace, "ap1", "Gi0/0");
    erwarte.wahr(rauf.length >= 1, "der AP sendet auf dem Trunk");
    erwarte.gleich(rauf[0].frame.eth.vlan, 10, "VLAN der SSID „Firma“ am Uplink");
    const runter = sendungen(r.trace, "ap1", "wlan0");
    erwarte.wahr(runter.length >= 1, "der AP funkt zum Notebook zurück");
    erwarte.gleich(runter[0].frame.eth.vlan, null, "zum Notebook geht es ungetaggt");
    erwarte.gleich([...new Set(gruendeIn(r.trace))], [], "kein Grundcode im sauberen Lauf");
  });

  pruefe("Falsche PSK → WLAN_AUTH, falsche SSID → WLAN_SSID; open nimmt jede PSK an", () => {
    const psk = labor({psk: "falsch"});
    const r1 = Sim.ping(psk, "nb1", "srv");
    erwarte.falsch(r1.ok, "mit falscher PSK darf kein Ping durchgehen");
    erwarte.wahr(gruendeIn(r1.trace).includes("WLAN_AUTH"), "WLAN_AUTH in der Trace: " + [...new Set(gruendeIn(r1.trace))].join(", "));

    const ssid = labor({ssid: "Chef"});
    const r2 = Sim.ping(ssid, "nb1", "srv");
    erwarte.falsch(r2.ok, "mit unbekannter SSID kein Ping");
    erwarte.wahr(gruendeIn(r2.trace).includes("WLAN_SSID"), "WLAN_SSID in der Trace: " + [...new Set(gruendeIn(r2.trace))].join(", "));

    const offen = labor({ssids: [{name: "Frei", vlan: 10, security: "open", psk: ""}], ssid: "Frei", psk: "beliebig"});
    const k = Modell.kabelAn(offen, "nb1", "wlan0");
    erwarte.wahr(Modell.linkOben(offen, k.kabel).oben, "open: jede PSK wird angenommen");
    erwarte.wahr(Sim.ping(offen, "nb1", "srv").ok, "auch offen fließen die Pakete");
  });

  pruefe("VLAN fehlt am Trunk → WLAN_VLAN, kein getaggter Frame geht hinaus", () => {
    const n = labor({erlaubt: [20]});                 /* Trunk erlaubt nur das Gast-VLAN */
    const r = Sim.ping(n, "nb1", "srv");
    erwarte.falsch(r.ok, "ohne VLAN 10 am Trunk darf nichts ankommen");
    erwarte.wahr(gruendeIn(r.trace).includes("WLAN_VLAN"), "WLAN_VLAN in der Trace: " + [...new Set(gruendeIn(r.trace))].join(", "));
    erwarte.gleich(sendungen(r.trace, "ap1", "Gi0/0"), [], "der AP sendet den Frame gar nicht erst");
  });

  pruefe("DHCP über den AP: Notebook bekommt eine Adresse aus dem VLAN der SSID", () => {
    const n = labor({dhcp: true});
    const r = Sim.dhcp(n, "nb1", "wlan0");
    erwarte.wahr(r.ok, "DHCP über die Funkstrecke: " + r.text);
    erwarte.gleich(r.lease.ip, "192.168.10.100", "Adresse aus dem Firmen-Pool (VLAN 10)");
    const rauf = sendungen(r.trace, "ap1", "Gi0/0");
    erwarte.wahr(rauf.some(e => e.frame.app && e.frame.app.proto === "DHCP" && e.frame.eth.vlan === 10), "DHCP geht getaggt über den Trunk");
    erwarte.wahr(!gruendeIn(r.trace).length, "kein Grundcode: " + [...new Set(gruendeIn(r.trace))].join(", "));
    const p = Sim.ping(n, "nb1", "srv");
    erwarte.wahr(p.ok, "mit der per DHCP bezogenen Adresse ist der Server erreichbar: " + p.text);
  });

  pruefe("Gastnetz getrennt: Gast-SSID (VLAN 20) erreicht den Firmen-PC (VLAN 10) nicht", () => {
    const n = labor({ssid: "Gast", psk: "gast-geheim", firmPc: true});
    const k = Modell.kabelAn(n, "nb1", "wlan0");
    erwarte.wahr(Modell.linkOben(n, k.kabel).oben, "Gast ist angemeldet");
    const r = Sim.ping(n, "nb1", "pc1");
    erwarte.falsch(r.ok, "VLANs gehen nie ineinander über");
    const rauf = sendungen(r.trace, "ap1", "Gi0/0");
    erwarte.gleich(rauf[0].frame.eth.vlan, 20, "Gast frames tragen VLAN 20");
    erwarte.wahr(gruendeIn(r.trace).includes("DROP_VLAN"), "der Switch verwirft am Firmen-Port: " + [...new Set(gruendeIn(r.trace))].join(", "));
  });

  pruefe("Modell-Roundtrip: SSIDs und Notebook-Anmeldung überleben Kopie und Neustart", () => {
    const n = labor();
    Modell.setzen(n, "ap1", "wlan.ssids.0.name", "Firma-Neu");
    const kopie = Modell.kopie(n);
    erwarte.wahr(Modell.gleich(n, kopie), "Modell.kopie ist gleich");
    erwarte.gleich(JSON.parse(JSON.stringify(kopie)).geraete.ap1.running.wlan.ssids[0].name, "Firma-Neu", "SSID im JSON");
    /* Notebook: gespeicherte Werte überstehen den Neustart, ungespeicherte nicht. */
    Modell.setzen(n, "nb1", "wlan.psk", "neu-geheim");
    Modell.speichern(n.geraete.nb1);
    Modell.setzen(n, "nb1", "wlan.psk", "kaputt");
    Modell.neustart(n, "nb1");
    erwarte.gleich(n.geraete.nb1.running.wlan.psk, "neu-geheim", "startup-config stellt die PSK wieder her");
  });
});
