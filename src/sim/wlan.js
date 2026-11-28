"use strict";
/* ---------- Simulation: WLAN-Lite – Access Point (Architektur § 33) ----------
   Keine Funkphysik: Der AP ist eine Brücke zwischen seiner Funkseite wlan0 und dem Kabel Gi0/0.
   Frames vom Notebook kommen ungetaggt an, werden mit dem VLAN der SSID (802.1Q) getaggt und über
   den Trunk geschickt; Frames aus dem getaggten VLAN gehen ungetaggt an das angemeldete Notebook.
   Die Anmeldung (SSID/PSK) prüft Modell.linkOben – ohne Link kommt hier gar kein Frame an.
   DHCP, ARP, DNS und ICMP laufen unverändert durch: Der AP ist kein Router, er ändert nur das Tag.
   Nicht gebaut (bewusst): Kanäle, Rauschen, Roaming, 802.1X/RADIUS, CAPWAP. */
Sim.wlan = (() => {
  const uplink = g => (g.running.wlan && g.running.wlan.uplink) || "Gi0/0";
  const ssids = g => { const w = g.running.wlan || {}; return Array.isArray(w.ssids) ? w.ssids.filter(Boolean) : []; };
  const ssidMitName = (g, name) => ssids(g).find(s => s.name === name) || null;
  const ssidMitVlan = (g, vlan) => ssids(g).find(s => +s.vlan === +vlan) || null;
  /* Das Notebook an der Funkseite – genau eines, weil der AP einen wlan0-Port hat. */
  function client(L, g){
    const k = Modell.kabelAn(L.netz, g.id, "wlan0");
    if (!k) return null;
    const nb = L.netz.geraete[k.gegen.geraet];
    return nb && nb.typ === "notebook" ? nb : null;
  }
  /* Trägt der Uplink das VLAN? Ein Trunk muss es erlauben, ein Access-Port kann keine Tags. */
  function uplinkProblem(L, g, v){
    const k = Modell.kabelAn(L.netz, g.id, uplink(g));
    if (!k) return {grund: "LINK_DOWN", text: `Der Uplink ${uplink(g)} von ${g.name} hat kein Kabel.`};
    const ng = L.netz.geraete[k.gegen.geraet];
    if (!ng || ng.typ !== "switch") return null;          /* Router/Switch-Fremdgeräte: der Frame geht so hinaus */
    const pc = ng.running.ports && ng.running.ports[k.gegen.port];
    if (!pc) return null;
    if (pc.modus === "trunk") {
      if (!Sim.switch.erlaubt(pc, v))
        return {grund: "WLAN_VLAN", text: `${ng.name} ${k.gegen.port} ist ein Trunk, aber VLAN ${v} ist dort nicht erlaubt (switchport trunk allowed vlan). Die Frames der SSID kommen nicht ins Netz.`};
      return null;
    }
    if ((+pc.accessVlan || 1) === +v)
      return {grund: "WLAN_VLAN", text: `${ng.name} ${k.gegen.port} ist ein Access-Port in VLAN ${v}: Er nimmt nur ungetaggte Frames an, ${g.name} tagt aber mit VLAN ${v}. Der Uplink zum AP muss ein Trunk sein.`};
    return {grund: "WLAN_VLAN", text: `${ng.name} ${k.gegen.port} liegt in VLAN ${+pc.accessVlan || 1}, die SSID tagt VLAN ${v}. Der Uplink zum AP muss ein Trunk sein.`};
  }
  function anmeldung(L, g, nb){
    return Modell.wlanAnmeldung(L.netz, {geraet: g.id, port: "wlan0"}, {geraet: nb.id, port: "wlan0"});
  }
  function empfangen(L, g, port, f){
    if (!f || !f.eth) return;
    if (port === "wlan0") return vonFunk(L, g, f);
    if (port === uplink(g)) return vonKabel(L, g, f);
  }
  /* Notebook → AP: VLAN der SSID bestimmen, taggen, auf den Trunk legen. */
  function vonFunk(L, g, f){
    const nb = client(L, g);
    if (!nb) { Sim._log(L, "verwerfen", g.id, "wlan0", f, `${g.name} hat kein Notebook an der Funkseite und verwirft den Frame.`, {harmlos: true}); return; }
    const w = nb.running.wlan || {};
    const ssid = ssidMitName(g, w.ssid);
    if (!ssid) {
      Sim._log(L, "verwerfen", g.id, "wlan0", f, `${g.name} kennt keine SSID „${w.ssid || "?"}“ – ${nb.name} kann sich nicht anmelden.`, {grund: "WLAN_SSID"});
      return;
    }
    const m = anmeldung(L, g, nb);
    if (m) {
      Sim._log(L, "verwerfen", g.id, "wlan0", f, m.grund === "WLAN_AUTH"
        ? `${nb.name} scheitert an der PSK von „${ssid.name}“: ${g.name} weist die Anmeldung zurück.`
        : `${nb.name} sucht „${w.ssid || "?"}“, ${g.name} bietet diese SSID nicht an.`, {grund: m.grund});
      return;
    }
    const v = +ssid.vlan || 1;
    const prob = uplinkProblem(L, g, v);
    if (prob) { Sim._log(L, "verwerfen", g.id, uplink(g), f, prob.text, {grund: prob.grund}); return; }
    const key = "wlan-asso|" + g.id + "|" + nb.id + "|" + ssid.name;
    if (!L.einmal[key]) {
      L.einmal[key] = true;
      Sim._log(L, "info", g.id, "wlan0", f, `${nb.name} ist mit der SSID „${ssid.name}“ verbunden (${ssid.security === "open" ? "offen" : ssid.security.toUpperCase()}), VLAN ${v}.`);
    }
    const c = Sim._kopie(f);
    c.eth.vlan = v;
    Sim._senden(L, g.id, uplink(g), c, `${g.name} brückt ${Sim._kurz(f)} von ${nb.name} (SSID „${ssid.name}“) getaggt mit VLAN ${v} auf ${uplink(g)}.`);
  }
  /* Kabel → Funk: VLAN des Tags suchen, SSID prüfen, ungetaggt an das Notebook. */
  function vonKabel(L, g, f){
    const v = f.eth.vlan == null ? 1 : +f.eth.vlan;      /* ungetaggt = Native VLAN des Trunks */
    const ssid = ssidMitVlan(g, v);
    if (!ssid) {
      Sim._log(L, "verwerfen", g.id, uplink(g), f, `${g.name} hat keine SSID für VLAN ${v} – der Frame aus dem Kabel hat kein Funkziel.`, {grund: "WLAN_VLAN"});
      return;
    }
    const nb = client(L, g);
    if (!nb) { Sim._log(L, "verwerfen", g.id, "wlan0", f, `${g.name} hat kein Notebook an der Funkseite; der Frame aus VLAN ${v} wird verworfen.`, {harmlos: true}); return; }
    const w = nb.running.wlan || {};
    const m = anmeldung(L, g, nb);
    if (m) {
      Sim._log(L, "verwerfen", g.id, uplink(g), f, `${nb.name} ist nicht mit „${ssid.name}“ verbunden (${m.grund === "WLAN_AUTH" ? "PSK passt nicht" : "SSID fehlt"}).`, {grund: m.grund});
      return;
    }
    if (w.ssid !== ssid.name) {
      Sim._log(L, "verwerfen", g.id, uplink(g), f, `${nb.name} ist mit „${w.ssid || "?"}“ verbunden, der Frame gehört zu VLAN ${v} (SSID „${ssid.name}“).`, {grund: "WLAN_VLAN"});
      return;
    }
    const c = Sim._kopie(f);
    c.eth.vlan = null;
    Sim._senden(L, g.id, "wlan0", c, `${g.name} funkt ${Sim._kurz(f)} aus VLAN ${v} über SSID „${ssid.name}“ an ${nb.name}.`);
  }
  /* Für Anzeige und Tests: welche SSID bedient welches VLAN, ist ein Notebook angemeldet? */
  function stand(netz, id){
    const g = netz.geraete[id];
    if (!g || g.typ !== "ap") return null;
    const nb = client({netz}, g);
    const w = nb && nb.running.wlan || {};
    return {uplink: uplink(g), ssids: ssids(g).map(s => ({name: s.name, vlan: +s.vlan || 1, security: s.security || "open"})),
      client: nb ? {id: nb.id, name: nb.name, ssid: w.ssid || "", vlan: (ssidMitName(g, w.ssid) || {}).vlan || null} : null};
  }
  return {empfangen, stand, uplink, ssids};
})();
