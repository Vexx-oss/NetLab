"use strict";
/* ---------- Konsole: Ausgaben (show, running-config, ping, traceroute) ----------
   CLI.zeige.*            show-Ausgaben (Sitzung → Text)
   CLI.runningConfig(g)   running-config als Text (ab „!“ bis „end“), CLI.konfigText(g, konfig) für jede Konfig
   CLI.ifStatus(netz, g, name) → {status:"up"|"down"|"administratively down", protokoll, kurz}
   CLI.statusMeldungen(g, name, vor, nach) → Syslog-Zeilen (%LINK-…, %LINEPROTO-…)
   CLI.iosPing / CLI.iosTraceroute → formatieren Sim.ping / Sim.traceroute wie IOS
   CLI.regelText(regel, standard, "show"|"conf")
   Formate nach IOS 15 (1900er-Router, Catalyst 2960). Zähler (Pakete, Fehler) sind nicht nachgebaut und fehlen. */
(() => {
  const C = CLI, h = C.h, Z = C.zeige = {};
  const G = s => h.geraet(s), K = s => h.konfig(s);
  const links = h.links, rechts = h.rechts;
  const zustand = (netz, id) => (netz.zustand && netz.zustand[id]) || {};
  const uhr = netz => (netz.zustand && netz.zustand._uhr) || 0;
  const pad = (n, l = 2) => String(n).padStart(l, "0");

  /* ---------- Schnittstellen ---------- */
  h.trunkTraegt = (pk, v) => pk.trunkErlaubt === "all" || (Array.isArray(pk.trunkErlaubt) && pk.trunkErlaubt.map(Number).includes(Number(v)));
  C.ifStatus = function(netz, g, name){
    const art = h.ifArt(g, name), k = h.ifKonfig(g, name);
    if (!k) return {status: "deleted", protokoll: "down", kurz: "notconnect"};
    if (art === "svi") {
      if (k.shutdown) return {status: "administratively down", protokoll: "down"};
      const v = name.slice(4);
      if (!((g.flash && g.flash.vlans) || {})[v]) return {status: "down", protokoll: "down"};
      const aktiv = Object.entries(g.running.ports || {}).some(([p, pk]) =>
        (pk.modus === "trunk" ? h.trunkTraegt(pk, v) : String(pk.accessVlan) === v) && Modell.portStatus(netz, g.id, p).status === "oben");
      return {status: "up", protokoll: aktiv ? "up" : "down"};
    }
    if (art === "sub") {
      if (k.shutdown) return {status: "administratively down", protokoll: "down"};
      return C.ifStatus(netz, g, name.split(".")[0]);
    }
    const ps = Modell.portStatus(netz, g.id, name);
    if (ps.status === "aus" && ps.grund === "PORT_SHUTDOWN") return {status: "administratively down", protokoll: "down", kurz: "disabled"};
    if (ps.status === "aus" && ps.grund === "PORTSEC_VIOLATION") return {status: "down", protokoll: "down", kurz: "err-disabled"};
    if (ps.status === "oben") return {status: "up", protokoll: "up", kurz: "connected"};
    return {status: "down", protokoll: "down", kurz: "notconnect"};
  };
  C.statusMeldungen = function(g, name, vor, nach){
    const L = h.langName(name), r = [];
    if (vor.status !== nach.status) {
      if (nach.status === "administratively down") r.push(`%LINK-5-CHANGED: Interface ${L}, changed state to administratively down`);
      else if (nach.status === "up") r.push(`%LINK-${vor.status === "administratively down" ? "5-CHANGED" : "3-UPDOWN"}: Interface ${L}, changed state to up`);
      else r.push(`%LINK-3-UPDOWN: Interface ${L}, changed state to down`);
    }
    if (vor.protokoll !== nach.protokoll) r.push(`%LINEPROTO-5-UPDOWN: Line protocol on Interface ${L}, changed state to ${nach.protokoll}`);
    return r;
  };
  /* alle Schnittstellen in Anzeigereihenfolge */
  h.alleIfs = g => {
    const k = g.running;
    if (g.typ === "switch") return [...h.ifSortieren(Object.keys(k.svi || {}).map(v => "Vlan" + v)), ...Modell.PORTS.switch];
    return h.ifSortieren(Object.keys(k.if || {}));
  };
  h.macVon = (g, name) => {
    const m = (g.hw && g.hw.macs) || {};
    if (/^Vlan/.test(name)) return m.svi || m[Modell.PORTS[g.typ][0]] || "00:00:00:00:00:00";
    return m[name.split(".")[0]] || "00:00:00:00:00:00";
  };

  Z.ipIntBrief = s => {
    const g = G(s), z = [links("Interface", 27) + links("IP-Address", 16) + "OK? Method Status                Protocol"];
    for (const n of h.alleIfs(g)) {
      const k = h.ifKonfig(g, n) || {}, st = C.ifStatus(s.netz, g, n);
      z.push(links(h.langName(n), 27) + links(k.ip || "unassigned", 16) + "YES " + links(k.ip ? "manual" : "unset", 7) + links(st.status, 22) + st.protokoll);
    }
    return z.join("\n");
  };
  /* ---------- IPv6 (Architektur § 28.5) ----------
     Eine Quelle ist Sim.ipv6.adressen (Link-Local automatisch aus der MAC, globale Adressen aus
     der Konfiguration). Fehlt die Sim, wird aus der Konfiguration gelesen – nie erfunden. */
  function ip6Adressen(g){
    const sim = h.sim && h.sim();
    if (sim && sim.ipv6 && typeof sim.ipv6.adressen === "function") {
      try { return sim.ipv6.adressen(g) || []; } catch (e) { /* Rückfall unten */ }
    }
    const r = [];
    const nimm = (port, c, mac) => {
      for (const a of (Array.isArray(c && c.ip6) ? c.ip6 : [])) {
        const p = IP6.praefixZahl(a && a.praefix);
        if (!a || !IP6.gueltig(a.adresse) || p === null) continue;
        r.push({port, adresse: IP6.normal(a.adresse), praefix: p,
                art: a.art || (IP6.linkLocal(a.adresse) ? "link-local" : "global"), quelle: a.quelle || "statisch"});
      }
      if (mac && !r.some(x => x.port === port && x.art === "link-local")) {
        const n = IP6.eui64(mac);
        if (n !== null) r.unshift({port, adresse: IP6.zuText(n), praefix: 64, art: "link-local", quelle: "auto"});
      }
    };
    if (g.typ === "switch") for (const [v, c] of Object.entries((g.running && g.running.svi) || {})) nimm("Vlan" + v, c, null);
    else for (const [port, c] of Object.entries((g.running && g.running.if) || {})) nimm(port, c, g.hw && g.hw.macs && g.hw.macs[port]);
    return r;
  }
  const ip6Text = a => `${a.adresse}/${a.praefix}`;
  Z.ipv6IntBrief = s => {
    const g = G(s), alle = ip6Adressen(g);
    const z = [links("Interface", 27) + links("Status", 22) + "IPv6-Adresse"];
    for (const n of h.alleIfs(g)) {
      const st = C.ifStatus(s.netz, g, n);
      const liste = alle.filter(a => a.port === n).map(a => ip6Text(a) + (a.art === "link-local" ? " (link-local)" : ""));
      z.push(links(h.langName(n), 27) + links(st.status, 22) + (liste.length ? liste.join(", ") : "unassigned"));
    }
    return z.join("\n");
  };
  Z.ipv6Neighbors = s => {
    const sim = h.sim && h.sim();
    if (!sim || !sim.ipv6) return {ausgabe: "% Die Simulation ist nicht geladen – ohne sie gibt es keinen NDP-Cache.", fehler: true};
    const g = G(s), jetzt = uhr(s.netz);
    const tab = (s.netz.zustand && s.netz.zustand[s.id] && s.netz.zustand[s.id].ndp) || {};
    const alle = ip6Adressen(g);
    const ifVon = ip => {
      const t = alle.filter(a => IP6.imNetz(ip, a.adresse, a.praefix));
      return t.length === 1 ? t[0].port : "—";
    };
    const zeilen = [];
    for (const [ip, e] of Object.entries(tab)) {
      if (!e || !IP6.gueltig(ip) || e.bis == null || e.bis <= jetzt) continue;
      const rest = Math.max(0, Math.round((e.bis - jetzt) / 1000));       /* Eintrag lebt 300 s */
      zeilen.push({ip: IP6.normal(ip), alter: Math.max(0, Math.floor((300 - rest) / 60)), mac: e.mac || "", port: ifVon(ip)});
    }
    zeilen.sort((a, b) => IP6.vergleich(a.ip, b.ip));
    const z = [links("IPv6-Adresse", 42) + links("Alter (min)", 12) + links("MAC-Adresse", 19) + links("Zustand", 9) + "Schnittstelle"];
    for (const x of zeilen) z.push(links(x.ip, 42) + rechts(x.alter, 12) + links(IP.macCisco(x.mac), 19) + links("REACH", 9) + h.langName(x.port));
    return z.join("\n");
  };
  Z.ipv6Route = s => {
    const g = G(s), alle = ip6Adressen(g), eintraege = [], seen = new Set();
    const ifs = h.alleIfs(g);
    for (const a of alle) {
      if (!ifs.includes(a.port) || C.ifStatus(s.netz, g, a.port).protokoll !== "up") continue;
      const netz = IP6.zuText(IP6.netz(a.adresse, a.praefix));
      const ck = `${netz}/${a.praefix}`;
      if (!seen.has(ck)) { seen.add(ck); eintraege.push({code: "C", ziel: ck, aus: a.port}); }
      const lk = `${a.adresse}/128`;
      if (!seen.has(lk)) { seen.add(lk); eintraege.push({code: "L", ziel: lk, aus: a.port}); }
    }
    /* Statische IPv6-Routen (Architektur § 34.2): nur aktive Einträge, AD in Klammern. */
    for (const r of (g.running.routen6 || [])) {
      if (!r || !IP6.gueltig(r.netz)) continue;
      const p = IP6.praefixZahl(r.praefix); if (p === null) continue;
      const ziel = `${IP6.normal(r.netz)}/${p}`;
      if (seen.has(ziel)) continue; seen.add(ziel);
      eintraege.push({code: "S", ziel, aus: r.aus || null, nh: IP6.gueltig(r.nh) ? IP6.normal(r.nh) : null, ad: r.ad == null ? 1 : +r.ad});
    }
    eintraege.sort((a, b) => IP6.vergleich(a.ziel.split("/")[0], b.ziel.split("/")[0]) || a.code.localeCompare(b.code));
    const z = [`IPv6 Routing Table - default - ${eintraege.length} entries`, "Codes: C - Connected, L - Local, S - Static", ""];
    if (!eintraege.length) z.push("% Keine IPv6-Route: keine eingeschaltete Schnittstelle mit IPv6-Adresse.");
    for (const e of eintraege) {
      z.push(links(e.code, 4) + links(e.ziel, 34) + `[${e.ad == null ? 0 : e.ad}/0]`);
      const via = e.nh ? `via ${e.nh}` : `via ${h.langName(e.aus)}, ${e.code === "C" ? "directly connected" : "receive"}`;
      z.push(`     ${via}${e.code === "S" && e.aus ? ", " + h.langName(e.aus) : ""}`);
    }
    return z.join("\n");
  };
  const HW = {Fa: ["Fast Ethernet", 100000, 100, "100Mb/s"], Gi: ["Gigabit Ethernet", 1000000, 10, "1000Mb/s"]};
  function ifDetail(s, g, n){
    const k = h.ifKonfig(g, n), st = C.ifStatus(s.netz, g, n), art = h.ifArt(g, n), mac = IP.macCisco(h.macVon(g, n));
    const hw = art === "svi" ? ["EtherSVI", 1000000, 10] : HW[n.slice(0, 2)] || ["Ethernet", 1000000, 10, "1000Mb/s"];
    const z = [`${h.langName(n)} is ${st.status}, line protocol is ${st.protokoll}` + (art === "port" ? ` (${st.kurz})` : ""),
               `  Hardware is ${hw[0]}, address is ${mac} (bia ${mac})`];
    if (k.beschreibung) z.push(`  Description: ${k.beschreibung}`);
    if (art !== "port" && k.ip && IP.maskeGueltig(k.maske)) z.push(`  Internet address is ${k.ip}/${IP.praefix(k.maske)}`);
    z.push(`  MTU 1500 bytes, BW ${hw[1]} Kbit/sec, DLY ${hw[2]} usec,`, "     reliability 255/255, txload 1/255, rxload 1/255");
    if (art === "sub" && k.vlan != null) z.push(`  Encapsulation 802.1Q Virtual LAN, Vlan ID  ${k.vlan}.`);
    else z.push("  Encapsulation ARPA, loopback not set");
    if ((art === "port" || art === "phys") && st.status === "up") z.push(`  Full-duplex, ${hw[3]}, media type is RJ45`);
    if (art !== "port") z.push("  ARP type: ARPA, ARP Timeout 04:00:00");
    return z.join("\n");
  }
  Z.interfaces = (s, name) => {
    const g = G(s);
    if (name) { if (!h.ifKonfig(g, name)) return {ausgabe: `% ${h.langName(name)} ist nicht konfiguriert.`, fehler: true}; return ifDetail(s, g, name); }
    return h.alleIfs(g).map(n => ifDetail(s, g, n)).join("\n");
  };
  Z.status = s => {
    const g = G(s), z = ["", "Port      Name               Status       Vlan       Duplex  Speed Type"];
    for (const p of Modell.PORTS.switch) {
      const k = g.running.ports[p], st = C.ifStatus(s.netz, g, p), gi = p.startsWith("Gi"), oben = st.kurz === "connected";
      z.push(links(p, 10) + links(String(k.beschreibung || "").slice(0, 18), 19) + links(st.kurz, 13) +
             links(k.modus === "trunk" ? "trunk" : String(k.accessVlan), 11) + rechts(oben ? "a-full" : "auto", 6) + " " +
             rechts(oben ? (gi ? "a-1000" : "a-100") : "auto", 6) + " " + (gi ? "10/100/1000BaseTX" : "10/100BaseTX"));
    }
    return z.join("\n");
  };
  /* show interfaces switchport – Modellwerte je Switch-Port (CLI-07/CLI-15). */
  Z.switchport = s => {
    const g = G(s), vl = (g.flash && g.flash.vlans) || {}, z = [];
    for (const p of Modell.PORTS.switch) {
      const k = g.running.ports[p], access = Number(k.accessVlan) || 1, nativ = Number(k.nativeVlan) || 1;
      const name = v => (vl[v] && vl[v].name) || (v === 1 ? "default" : "VLAN" + String(v).padStart(4, "0"));
      z.push(`Name: ${p}`, "Switchport: Enabled", "",
        `Administrative Mode: ${k.modus === "trunk" ? "trunk" : "static access"}`,
        `Operational Mode: ${k.modus === "trunk" ? "trunk" : "static access"}`,
        `Access Mode VLAN: ${access} (${name(access)})`,
        `Trunking Native Mode VLAN: ${nativ} (${name(nativ)})`, "");
    }
    return z.join("\n");
  };
  /* show vlan id <nr> – ein VLAN mit Name, Status und Ports (CLI-15). */
  Z.vlanId = (s, nr) => {
    const g = G(s), vl = (g.flash && g.flash.vlans) || {}, v = Number(nr);
    if (!vl[v]) return {ausgabe: `% VLAN ${nr} does not exist.`, fehler: true};
    const ports = Modell.PORTS.switch.filter(p => g.running.ports[p].modus !== "trunk" && Number(g.running.ports[p].accessVlan) === v);
    const name = vl[v].name || ("VLAN" + String(v).padStart(4, "0"));
    return ["", "VLAN Name                             Status    Ports", "---- -------------------------------- --------- -------------------------------",
      links(v, 4) + " " + links(name, 32) + " " + links("active", 9) + " " + ports.join(", ")].join("\n");
  };
  Z.trunk = s => {
    const g = G(s), vl = (g.flash && g.flash.vlans) || {};
    const trunks = Modell.PORTS.switch.filter(p => g.running.ports[p].modus === "trunk" && C.ifStatus(s.netz, g, p).kurz === "connected");
    if (!trunks.length) return "";
    const erlaubt = pk => pk.trunkErlaubt === "all" ? "1-4094" : (pk.trunkErlaubt.length ? h.vlanListeText(pk.trunkErlaubt) : "none");
    const aktiv = pk => { const l = Object.keys(vl).map(Number).filter(v => h.trunkTraegt(pk, v)); return l.length ? h.vlanListeText(l) : "none"; };
    const z = ["", "Port        Mode             Encapsulation  Status        Native vlan"];
    for (const p of trunks) z.push(links(p, 12) + links("on", 17) + links("802.1q", 15) + links("trunking", 14) + g.running.ports[p].nativeVlan);
    for (const [kopf, fn] of [["Vlans allowed on trunk", erlaubt], ["Vlans allowed and active in management domain", aktiv], ["Vlans in spanning tree forwarding state and not pruned", aktiv]]) {
      z.push("", links("Port", 12) + kopf);
      for (const p of trunks) z.push(links(p, 12) + fn(g.running.ports[p]));
    }
    return z.join("\n");
  };
  const STD_VLANS = [[1002, "fddi-default", "fddi"], [1003, "token-ring-default", "tr"], [1004, "fddinet-default", "fdnet"], [1005, "trnet-default", "trnet"]];
  Z.vlan = (s, kurz) => {
    const g = G(s), vl = (g.flash && g.flash.vlans) || {};
    const z = ["", "VLAN Name                             Status    Ports", "---- -------------------------------- --------- -------------------------------"];
    const ids = Object.keys(vl).map(Number).sort((a, b) => a - b);
    for (const v of ids) {
      const ports = Modell.PORTS.switch.filter(p => g.running.ports[p].modus !== "trunk" && Number(g.running.ports[p].accessVlan) === v);
      const zeilen = []; for (let i = 0; i < ports.length; i += 4) zeilen.push(ports.slice(i, i + 4).join(", "));
      z.push(links(v, 4) + " " + links(vl[v].name, 32) + " " + links("active", 9) + " " + (zeilen[0] || "").replace(/\s+$/, ""));
      for (const x of zeilen.slice(1)) z.push(" ".repeat(48) + x);
    }
    for (const [v, n] of STD_VLANS) z.push(links(v, 4) + " " + links(n, 32) + " " + "act/unsup");
    if (!kurz) {
      z.push("", "VLAN Type  SAID       MTU   Parent RingNo BridgeNo Stp  BrdgMode Trans1 Trans2",
                 "---- ----- ---------- ----- ------ ------ -------- ---- -------- ------ ------");
      for (const v of ids) z.push(links(v, 4) + " enet  " + links(100000 + v, 10) + " 1500  -      -      -        -    -        0      0");
      for (const [v, , t] of STD_VLANS) z.push(links(v, 4) + " " + links(t, 5) + " " + links(100000 + v, 10) + " 1500  -      -      -        -    -        0      0");
    }
    return z.join("\n");
  };
  /* MAC-Tabelle aus der Sim (CLI-07), optional gefiltert (show mac address-table interface/vlan). */
  Z.macTabelle = (s, nurDynamisch, filter) => {
    const g = G(s), sim = h.sim && h.sim(), f = filter || {}, zeilen = [];
    const passt = m => (!f.interface || m.port === f.interface) && (!f.vlan || +m.vlan === +f.vlan);
    if (sim && typeof sim.macTabelle === "function") {
      for (const m of sim.macTabelle(s.netz, s.id)) if (passt(m)) zeilen.push({vlan: +m.vlan, mac: m.mac, typ: "DYNAMIC", port: m.port});
    } else {
      const z = zustand(s.netz, s.id), jetztUhr = uhr(s.netz);
      for (const [vlan, tab] of Object.entries(z.mac || {})) for (const [mac, e] of Object.entries(tab || {}))
        if (e && (e.bis == null || e.bis > jetztUhr) && passt({vlan: +vlan, port: e.port})) zeilen.push({vlan: +vlan, mac, typ: "DYNAMIC", port: e.port});
    }
    if (!nurDynamisch) for (const p of Modell.PORTS.switch) {
      const ps = g.running.ports[p].portSecurity;
      if (ps) for (const mac of ps.macs || []) if (passt({vlan: +g.running.ports[p].accessVlan, port: p})) zeilen.push({vlan: +g.running.ports[p].accessVlan, mac, typ: "STATIC", port: p});
    }
    zeilen.sort((a, b) => a.vlan - b.vlan || String(a.mac).localeCompare(String(b.mac)));
    return ["          Mac Address Table", "-------------------------------------------", "",
            "Vlan    Mac Address       Type        Ports", "----    -----------       --------    -----",
            ...zeilen.map(r => rechts(r.vlan, 4) + "    " + links(IP.macCisco(r.mac), 18) + links(r.typ, 12) + r.port),
            `Total Mac Addresses for this criterion: ${zeilen.length}`].join("\n");
  };

  /* ---------- Routing ---------- */
  const klasse = ip => { const a = IP.zuZahl(ip) >>> 24; return a < 128 ? 8 : a < 192 ? 16 : a < 224 ? 24 : 32; };
  /* Routen wie die Routingtabelle sie zeigt: C/L für aktive Schnittstellen, S nur mit erreichbarem Next Hop */
  /* Eine Wahrheit (CLI-07): aktive Routen kommen aus Sim.routingTabelle (src/sim/aufrufe.js:578).
     Der frühere Eigenbau zeigte Routen über Schnittstellen ohne IP als aktiv, obwohl die Sim sie nicht nutzt. */
  function simRouten(netz, g, sim){
    const tab = sim.routingTabelle(netz, g.id) || [];
    let ospf = [];
    try { if (sim.ospf && typeof sim.ospf.tabelle === "function") ospf = sim.ospf.tabelle(netz, g.id) || []; } catch (e) { ospf = []; }
    const r = tab.map(x => ({code: x.typ === "S" ? (x.netz === "0.0.0.0" && x.maske === "0.0.0.0" ? "S*" : "S") : (x.typ || "C"),
      netz: x.netz, p: x.praefix, aus: x.aus || null, nh: x.nh || null, ad: x.ad == null ? 0 : x.ad,
      metrik: (() => { const o = ospf.find(y => y.netz === x.netz && y.maske === x.maske); return o ? o.metrik : null; })()}));
    const ifs = typeof sim.schnittstellen === "function" ? sim.schnittstellen(netz, g.id) : [];
    for (const i of ifs) if (i.oben && i.ip && tab.some(x => x.aus === i.name)) r.push({code: "L", netz: i.ip, p: 32, aus: i.name});
    return r.sort((a, b) => IP.zuZahl(a.netz) - IP.zuZahl(b.netz) || b.p - a.p);
  }
  C.routen = function(netz, g){
    const sim = h.sim && h.sim();
    if (sim && typeof sim.routingTabelle === "function") return simRouten(netz, g, sim);
    const k = g.running, r = [], conn = [];
    for (const [n, i] of Object.entries(k.if || {})) {
      if (!i.ip || !IP.maskeGueltig(i.maske)) continue;
      const st = C.ifStatus(netz, g, n); if (st.protokoll !== "up") continue;
      conn.push({netz: IP.netz(i.ip, i.maske), maske: i.maske, aus: n});
      r.push({code: "C", netz: IP.netz(i.ip, i.maske), p: IP.praefix(i.maske), aus: n});
      r.push({code: "L", netz: i.ip, p: 32, aus: n});
    }
    const statisch = (k.routen || []).filter(x => IP.gueltig(x.netz) && IP.maskeGueltig(x.maske));
    const ifOben = n => { const i = (k.if || {})[n]; return !!i && C.ifStatus(netz, g, n).protokoll === "up"; };
    const erreichbar = (ip, tiefe, ohne) => conn.some(c => IP.imNetz(ip, c.netz, c.maske)) ||
      (tiefe < 4 && statisch.some(x => x !== ohne && IP.imNetz(ip, x.netz, x.maske) && gueltig(x, tiefe + 1)));
    const gueltig = (x, tiefe = 0) => x.aus ? ifOben(x.aus) : !!x.nh && erreichbar(x.nh, tiefe, x);
    const kandidaten = statisch.filter(x => gueltig(x) && !conn.some(c => c.netz === x.netz && c.maske === x.maske));
    for (const x of kandidaten) {
      const beste = Math.min(...kandidaten.filter(y => y.netz === x.netz && y.maske === x.maske).map(y => y.ad || 1));
      if ((x.ad || 1) !== beste) continue;
      r.push({code: x.netz === "0.0.0.0" && x.maske === "0.0.0.0" ? "S*" : "S", netz: x.netz, p: IP.praefix(x.maske), nh: x.nh || null, aus: x.aus || null, ad: x.ad || 1});
    }
    return r;
  };
  function routeText(e){
    const ziel = `${e.netz}/${e.p}`;
    if (e.code === "C" || e.code === "L" || (e.aus && !e.nh)) return `${ziel} is directly connected, ${h.langName(e.aus)}`;
    const metrik = e.metrik != null ? e.metrik : 0;
    return `${ziel} [${e.ad}/${metrik}] via ${e.nh}` + (e.aus ? `, ${h.langName(e.aus)}` : "");
  }
  const CODES = ["Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP",
    "       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area",
    "       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2",
    "       E1 - OSPF external type 1, E2 - OSPF external type 2",
    "       i - IS-IS, su - IS-IS summary, L1 - IS-IS level-1, L2 - IS-IS level-2",
    "       ia - IS-IS inter area, * - candidate default, U - per-user static route",
    "       o - ODR, P - periodic downloaded static route, H - NHRP, l - LISP",
    "       + - replicated route, % - next hop override"];
  Z.ipRoute = s => {
    const g = G(s);
    if (g.typ === "switch") {   /* 2960 ohne „ip routing“: zeigt nur das Standardgateway */
      const gw = g.running.defaultGateway;
      return [gw ? `Default gateway is ${gw}` : "Default gateway is not set", "",
              "Host               Gateway           Last Use    Total Uses  Interface", "ICMP redirect cache is empty"].join("\n");
    }
    const r = C.routen(s.netz, g), z = [...CODES, ""];
    const def = r.find(e => e.code === "S*" || e.code === "O*E2");
    z.push(def ? `Gateway of last resort is ${def.nh || "0.0.0.0"} to network 0.0.0.0` : "Gateway of last resort is not set", "");
    const zahl = e => IP.zuZahl(e.netz), bloecke = [], gruppen = {};
    for (const e of r) {
      const kl = klasse(e.netz);
      if (e.p < kl) { bloecke.push({sort: zahl(e), zeilen: [links(e.code, 6) + routeText(e)]}); continue; }
      const major = IP.netz(e.netz, IP.maske(kl));
      (gruppen[major] = gruppen[major] || {kl, liste: []}).liste.push(e);
    }
    for (const [major, {kl, liste}] of Object.entries(gruppen)) {
      liste.sort((a, b) => zahl(a) - zahl(b) || a.p - b.p);
      if (liste.length === 1 && liste[0].p === kl) { bloecke.push({sort: IP.zuZahl(major), zeilen: [links(liste[0].code, 6) + routeText(liste[0])]}); continue; }
      const masken = [...new Set(liste.map(e => e.p))];
      const kopf = masken.length === 1 ? `      ${major}/${masken[0]} is subnetted, ${liste.length} subnets`
                                       : `      ${major}/${kl} is variably subnetted, ${liste.length} subnets, ${masken.length} masks`;
      bloecke.push({sort: IP.zuZahl(major), zeilen: [kopf, ...liste.map(e => links(e.code, 9) + routeText(e))]});
    }
    bloecke.sort((a, b) => a.sort - b.sort);
    for (const b of bloecke) z.push(...b.zeilen);
    return z.join("\n").replace(/\n+$/, "");
  };

  /* ---------- OSPF (Architektur § 29.5) ----------
     Anzeige liest die Laufzeit (netz.zustand[id].ospf) und die Konfiguration (running.ospf).
     Fehlt beides, sagt die Ausgabe das – sie erfindet keine Nachbarn. */
  const ospfZustand = (netz, id) => (netz.zustand && netz.zustand[id] && netz.zustand[id].ospf) || null;
  const sekundenText = ms => {
    const s = Math.max(0, Math.round((ms || 0) / 1000));
    return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  };
  const nichtAktiv = g => `% OSPF ist auf ${g.running.hostname || g.name} nicht eingeschaltet (kein „router ospf“ in der Konfiguration).`;
  Z.ospfNeighbor = s => {
    const g = G(s), o = g.running.ospf;
    if (!o) return nichtAktiv(g);
    const z = ospfZustand(s.netz, s.id), jetzt = uhr(s.netz), zeilen = [];
    for (const n of Object.values((z && z.neighbors) || {})) {
      const dr = ((z.dr || {})[n.ifc] || {});
      const zustand = !/^Full/.test(n.state) ? String(n.state).toUpperCase()
        : n.routerId === dr.dr ? "FULL/DR" : n.routerId === dr.bdr ? "FULL/BDR" : "FULL/DROTHER";
      zeilen.push(links(n.routerId, 16) + rechts(n.prioritaet, 3) + "   " + links(zustand, 16) +
        rechts(sekundenText(n.zuletzt + n.dead - jetzt), 9) + "     " + links(n.ip, 16) + h.langName(n.ifc));
    }
    const kopf = [links("Neighbor ID", 16) + rechts("Pri", 3) + "   " + links("State", 16) + rechts("Dead Time", 9) + "     " + links("Address", 16) + "Interface"];
    if (!zeilen.length) kopf.push(`(keine Nachbarn – ${o.netz && o.netz.length ? "Hello senden, Area/Passive prüfen" : "noch kein network konfiguriert"})`);
    return kopf.concat(zeilen).join("\n");
  };
  Z.ospfDatabase = s => {
    const g = G(s), o = g.running.ospf;
    if (!o) return nichtAktiv(g);
    const z = ospfZustand(s.netz, s.id), l = (z && Object.values(z.lsdb || {})) || [];
    const eigeneId = (z && z.routerId) || o.routerId || "0.0.0.0";
    if (!l.length) return `            OSPF Router with ID (${eigeneId}) (Process ID ${o.prozess})\n\n% Die LSDB ist noch leer – es gab noch keinen Lauf mit dieser Nachbarschaft.`;
    const kopf = [`            OSPF Router with ID (${eigeneId}) (Process ID ${o.prozess})`, ""];
    const gebiete = [...new Set(l.map(x => x.area))].sort((a, b) => a - b);
    for (const area of gebiete) {
      kopf.push(`\t\tRouter Link States (Area ${area})`, "",
        links("Link ID", 16) + links("ADV Router", 16) + rechts("Age", 12) + links("Seq#", 11) + links("Checksum", 11) + "Link count");
      for (const x of l.filter(y => y.area === area)) {
        const summe = (Sim._hash(`lsa|${x.adv}|${x.area}|${x.seq}`) >>> 0).toString(16).toUpperCase().padStart(4, "0").slice(-4);
        kopf.push(links(x.id || x.adv, 16) + links(x.adv, 16) + rechts(Math.max(0, Math.floor(uhr(s.netz) / 1000)) % 3600, 12) +
          "0x" + (x.seq >>> 0).toString(16).toUpperCase().padStart(8, "0") + " 0x" + summe + "    " + (x.links || []).length);
      }
      kopf.push("");
    }
    return kopf.join("\n").replace(/\n+$/, "");
  };
  Z.ospfInterface = (s, name) => {
    const g = G(s), o = g.running.ospf;
    if (!o) return nichtAktiv(g);
    const sim = h.sim && h.sim();
    let liste = [];
    try {
      if (sim && sim.ospf && typeof sim.ospf.ifcListe === "function") {
        const L = sim._lauf ? sim._lauf(s.netz, {art: "lesen"}) : null;
        if (L) liste = sim.ospf.ifcListe(L, g) || [];
      }
    } catch (e) { liste = []; }
    if (name) liste = liste.filter(x => x.ifc.name === name);
    if (!liste.length) return `% ${name ? h.langName(name) + " ist" : "Keine Schnittstelle ist"} an OSPF beteiligt (network/passive-interface prüfen).`;
    const z = ospfZustand(s.netz, s.id), jetzt = uhr(s.netz), aus = [];
    const eigeneId = (z && z.routerId) || o.routerId || "";
    for (const x of liste) {
      const st = C.ifStatus(s.netz, g, x.ifc.name);
      const nachbarn = Object.values((z && z.neighbors) || {}).filter(n => n.ifc === x.ifc.name);
      const dr = ((z && z.dr && z.dr[x.ifc.name]) || {});
      aus.push(`${h.langName(x.ifc.name)} is ${st.status}, line protocol is ${st.protokoll}`,
        `  Internet Address ${x.ifc.ip}/${IP.praefix(x.ifc.maske)}, Area ${x.area}${x.passiv ? ", Passive interface (No Hellos)" : ""}`,
        `  Process ID ${o.prozess}, Router ID ${eigeneId || "0.0.0.0"}, Network Type BROADCAST, Cost: ${x.kosten}`,
        `  Transmit Delay is 1 sec, State ${x.passiv ? "PASSIVE" : dr.dr === eigeneId ? "DR" : dr.bdr === eigeneId ? "BDR" : "DROTHER"}, Priority ${x.priority}`,
        `  Designated Router (ID) ${dr.dr || "0.0.0.0"}, Interface address ${dr.dr && dr.dr === eigeneId ? x.ifc.ip : "0.0.0.0"}`,
        `  Timer intervals configured, Hello ${Math.round(x.hello / 1000)}, Dead ${Math.round(x.dead / 1000)}, Wait ${Math.round(x.dead / 1000)}, Retransmit 5`,
        x.passiv ? "    No Hellos (Passive interface)" : `    Hello due in ${sekundenText(Math.max(0, (z && z.letzterHello ? z.letzterHello + x.hello : jetzt + x.hello) - jetzt))}`,
        `  Neighbor Count is ${nachbarn.length}, Adjacent neighbor count is ${nachbarn.filter(n => /^Full/.test(n.state)).length}`, "");
    }
    return aus.join("\n").replace(/\n+$/, "");
  };
  Z.ipProtocols = s => {
    const g = G(s), o = g.running.ospf;
    if (!o) return "% Zurzeit läuft kein Routing-Protokoll (nur direkt angeschlossene und statische Routen).";
    const z = ospfZustand(s.netz, s.id);
    const eigeneId = (z && z.routerId) || o.routerId || "0.0.0.0";
    const aus = [`Routing Protocol is "ospf ${o.prozess}"`,
      "  Outgoing update filter list for all interfaces is not set",
      "  Incoming update filter list for all interfaces is not set",
      `  Router ID ${eigeneId}`,
      `  Number of areas in this router is ${new Set((o.netze || []).map(n => +n.area)).size}. ${new Set((o.netze || []).map(n => +n.area)).size} normal 0 stub 0 nssa`,
      "  Maximum path: 4", "  Routing for Networks:"];
    for (const n of o.netze || []) aus.push(`    ${n.netz} ${n.wc} area ${+n.area}`);
    aus.push("  Passive Interface(s):");
    if ((o.passive || []).length) for (const p of o.passive) aus.push(`    ${h.langName(p)}`);
    else aus.push("    (keine)");
    aus.push("  Routing Information Sources:", "    Gateway         Distance      Last Update");
    for (const n of Object.values((z && z.neighbors) || {}))
      aus.push("    " + links(n.ip, 16) + rechts(110, 12) + "      " + sekundenText(uhr(s.netz) - n.zuletzt));
    aus.push("  Distance: (default is 110)");
    return aus.join("\n");
  };

  /* ---------- ARP ---------- */
  Z.arp = s => {
    const g = G(s), z = zustand(s.netz, s.id), jetztUhr = uhr(s.netz), eigene = Modell.adressen(g), zeilen = [];
    const ifVon = ip => { const x = eigene.find(a => IP.maskeGueltig(a.maske) && IP.imNetz(ip, a.ip, a.maske)); return x ? x.port : null; };
    for (const a of eigene) {
      if (C.ifStatus(s.netz, g, a.port).protokoll !== "up") continue;
      zeilen.push({ip: a.ip, alter: "-", mac: h.macVon(g, a.port), port: a.port});
    }
    const sim = h.sim && h.sim();
    if (sim && typeof sim.arpTabelle === "function") {
      for (const e of sim.arpTabelle(s.netz, s.id)) {
        if (zeilen.some(x => x.ip === e.ip)) continue;
        const alter = e.restS != null ? Math.max(0, Math.floor((14400 - e.restS) / 60)) : 0;
        zeilen.push({ip: e.ip, alter: String(alter), mac: e.mac, port: e.if || ifVon(e.ip) || ""});
      }
    } else for (const [ip, e] of Object.entries(z.arp || {})) {
      if (!e || (e.bis != null && e.bis <= jetztUhr) || zeilen.some(x => x.ip === ip)) continue;
      const alter = e.bis != null ? Math.max(0, Math.floor((jetztUhr - (e.bis - 14400000)) / 60000)) : 0;
      zeilen.push({ip, alter: String(alter), mac: e.mac, port: e.port || ifVon(ip) || ""});
    }
    zeilen.sort((a, b) => IP.zuZahl(a.ip) - IP.zuZahl(b.ip));
    return ["Protocol  Address          Age (min)  Hardware Addr   Type   Interface",
            ...zeilen.map(x => "Internet  " + links(x.ip, 17) + rechts(x.alter, 8) + "   " + links(IP.macCisco(x.mac), 16) + "ARPA   " + h.langName(x.port))].join("\n");
  };

  /* ---------- NAT ---------- */
  Z.natTrans = s => {
    const k = K(s), z = zustand(s.netz, s.id), zeilen = [];
    const zeile = (pro, ig, il, ol, og) => links(pro, 4) + " " + links(ig, 21) + " " + links(il, 21) + " " + links(ol, 21) + " " + og;
    /* dynamische Einträge der Sim: {typ, proto, innen, innenPort, aussen, aussenPort, ziel, zielPort, bis} */
    const sim = h.sim(), liste = sim && typeof sim.natTabelle === "function" ? sim.natTabelle(s.netz, s.id) : (z.nat || []);
    const mitPort = (ip, p) => ip ? (p != null ? `${ip}:${p}` : ip) : "---";
    for (const e of liste || []) {
      if (!e || typeof e !== "object" || e.typ === "statisch") continue;
      zeilen.push(zeile(String(e.proto || "---").toLowerCase(), mitPort(e.aussen, e.aussenPort), mitPort(e.innen, e.innenPort),
                        mitPort(e.ziel, e.zielPort), mitPort(e.ziel, e.zielPort)));
    }
    for (const x of (k.nat && k.nat.statisch) || []) {
      if (x.proto) zeilen.push(zeile(x.proto, `${x.aussen}:${x.aussenPort}`, `${x.innen}:${x.innenPort}`, "---", "---"));
      else zeilen.push(zeile("---", x.aussen, x.innen, "---", "---"));
    }
    if (!zeilen.length) return "";
    return [zeile("Pro", "Inside global", "Inside local", "Outside local", "Outside global"), ...zeilen].join("\n");
  };

  Z.natStatistik = s => {
    const k = K(s), sim = h.sim(), liste = (sim && typeof sim.natTabelle === "function" ? sim.natTabelle(s.netz, s.id) : (zustand(s.netz, s.id).nat || [])) || [];
    const dyn = liste.filter(e => e && e.typ !== "statisch").length, stat = ((k.nat && k.nat.statisch) || []).length;
    const ifs = rolle => Object.entries(k.if || {}).filter(([, i]) => i && i.nat === rolle).map(([n]) => "  " + h.langName(n));
    const z = [`Total active translations: ${dyn + stat} (${stat} static, ${dyn} dynamic; ${liste.filter(e => e && e.proto).length} extended)`,
      "Outside interfaces:", ...ifs("outside"), "Inside interfaces:", ...ifs("inside"), `Hits: ${dyn}  Misses: 0`, "Expired translations: 0", "Dynamic mappings:"];
    for (const [i, d] of ((k.nat && k.nat.dynamisch) || []).entries())
      z.push("-- Inside Source", `[Id: ${i + 1}] access-list ${d.acl} interface ${h.langName(d.aus)} refcount ${dyn}`);
    return z.join("\n");
  };
  /* `show ip dhcp conflict` – echte Konflikte aus der Laufzeit (§ 10.2: `leases[ip].konflikt` mit Zeitpunkt).
     Die Erkennungsmethode (Ping/ARP/Gratuitous ARP) unterscheidet die Simulation nicht: „IOS-ähnlich“,
     ein echter Router zeigt dort „Ping“ bzw. „ARP“ oder „Gratuitous ARP“. */
  Z.dhcpKonflikt = s => {
    const g = G(s), z = zustand(s.netz, s.id), jetzt = uhr(s.netz), zeilen = [];
    if (!dhcpAktiv(g)) return `% Auf ${g.running.hostname || g.name} läuft kein DHCP-Server (Dienst ist aus).`;
    for (const [ip, l] of Object.entries(z.leases || {})) {
      if (!l || typeof l !== "object" || !(l.konflikt || l.konfliktZeit)) continue;
      const t = l.konfliktZeit != null ? l.konfliktZeit : l.konflikt === true ? null : l.konflikt;
      const alter = typeof t === "number" && t <= jetzt ? Math.floor((jetzt - t) / 1000) : null;
      zeilen.push({ip, methode: l.konfliktMethode || "Ping", zeit: alter == null ? "unbekannt"
        : `${pad(Math.floor(alter / 3600))}:${pad(Math.floor(alter / 60) % 60)}:${pad(alter % 60)}`, vrf: l.vrf || "default"});
    }
    zeilen.sort((a, b) => IP.zuZahl(a.ip) - IP.zuZahl(b.ip));
    const out = ["IP address        Detection method   Detection time          VRF"];
    for (const zl of zeilen) out.push(links(zl.ip, 18) + links(zl.methode, 19) + links(zl.zeit, 24) + zl.vrf);
    if (!zeilen.length) out.push("% Keine Adresskonflikte – der Server hat keine doppelt belegte Adresse gefunden.");
    return out.join("\n");
  };
  Z.benutzer = s => {
    const z = ["    Line       User       Host(s)              Idle       Location"];
    z.push(s.ueberSsh ? `   0 con 0                idle                 00:01:12` : "*  0 con 0                idle                 00:00:00");
    if (s.ueberSsh) z.push(`*  2 vty 0     ${links(s.ueberSsh.user, 10)} idle                 00:00:00 ${s.ueberSsh.von}`);
    z.push("", "  Interface    User               Mode         Idle     Peer Address");
    return z.join("\n");
  };

  /* ---------- ACL ---------- */
  function adrText(a, standard, art){
    if (!a || (a.ip === "0.0.0.0" && a.wc === "255.255.255.255")) return "any";
    if (a.wc === "0.0.0.0") return standard ? a.ip : "host " + a.ip;
    return standard && art === "show" ? `${a.ip}, wildcard bits ${a.wc}` : `${a.ip} ${a.wc}`;
  }
  function portText(p, proto){
    if (!p) return "";
    return ` ${p.op} ` + p.ports.map(x => h.portText(proto, Number(x))).join(" ");
  }
  C.regelText = function(r, standard, art){
    const akt = !standard && art === "conf" ? links(r.aktion, 6) : r.aktion;
    if (standard) return `${akt} ${adrText(r.quelle, true, art)}`;
    return `${akt} ${r.proto} ${adrText(r.quelle, false, art)}${portText(r.quellPort, r.proto)} ${adrText(r.ziel, false, art)}${portText(r.zielPort, r.proto)}` +
           (r.icmpTyp ? " " + r.icmpTyp : "");
  };
  const aclReihe = acls => Object.keys(acls).sort((a, b) => {
    const na = /^\d+$/.test(a), nb = /^\d+$/.test(b);
    if (na && nb) return +a - +b; if (na !== nb) return na ? -1 : 1; return a.localeCompare(b);
  });
  Z.acls = (s, nur) => {
    const acls = K(s).acls || {}, z = [];
    for (const name of aclReihe(acls)) {
      if (nur && String(nur) !== name) continue;
      const a = acls[name], std = a.typ === "standard", seqs = C.seqListe(a.regeln);
      z.push(`${std ? "Standard" : "Extended"} IP access list ${name}`);
      a.regeln.forEach((r, i) => z.push(`    ${seqs[i]} ${C.regelText(r, std, "show")}`));
    }
    return z.join("\n");
  };

  /* ---------- DHCP ----------
     Datenformen: Architektur.md § 10.1 (Pool) und § 10.2 (Laufzeit). Der Router führt seine Pools in
     `running.dhcp`, ein Server/NAS in `running.dienste.dhcp` – beide haben dieselbe Form. Alle neuen Felder
     (start, anzahl, domain, leaseS, reservierungen, t1, t2, abgelaufen, konflikt) werden DEFENSIV gelesen:
     fehlt eins, gilt der Standard (Architektur § 10.1 „Fehlende Felder werden defensiv gelesen“).
     `show ip dhcp binding|pool|conflict` gilt damit auch auf einem Server-Host mit DHCP-Dienst. */
  const LEASE_STANDARD_S = 86400;                      /* IOS-Vorgabe: 1 Tag (Sim.T.LEASE/1000) */
  const macKlein = m => String(m == null ? "" : m).toLowerCase();
  /* Pools eines Geräts – Router und Host haben dieselbe Form (§ 10.1) */
  const dhcpDaten = g => (g.running && g.running.dhcp) || (g.running && g.running.dienste && g.running.dienste.dhcp) || {};
  const dhcpPools = g => { const p = dhcpDaten(g).pools; return Array.isArray(p) ? p : []; };
  /* Läuft auf diesem Gerät überhaupt ein DHCP-Dienst? (Router: immer, Host: nur wenn eingeschaltet) */
  const dhcpAktiv = g => g.typ === "router" ? true : !!dhcpDaten(g).an;
  /* Leases der Laufzeit (§ 10.2). Fehlt `leases` (noch) ganz, liefert die Sim die aktuellen – defensiv. */
  function leasesVon(s, g = G(s)){
    const l = zustand(s.netz, g.id).leases;
    if (l && typeof l === "object") return l;
    const sim = h.sim && h.sim();
    if (sim && typeof sim.leases === "function") {
      const r = sim.leases(s.netz, g.id) || [];
      const o = {}; for (const x of r) if (x && x.ip) o[x.ip] = x;
      return o;
    }
    return {};
  }
  const reservierungen = p => { const r = p.reservierungen; return Array.isArray(r) ? r : []; };
  /* Reservierungen mit Zustand: {mac, ip, name, frei, aktiv} */
  const reservierungenMitZustand = (s, p, leases = leasesVon(s)) => {
    const jetzt = uhr(s.netz);
    return reservierungen(p).map(r => {
      const l = leases[r.ip];
      const bis = l && l.bis != null ? l.bis : null;
      const aktiv = !!l && macKlein(l.mac) === macKlein(r.mac) && (bis == null || bis > jetzt);
      return {mac: r.mac, ip: r.ip, name: r.name, frei: !aktiv && (!l || (bis != null && bis <= jetzt)), bis, aktiv};
    });
  };
  /* Ein Lease-Eintrag in eine Zeile für die Anzeige übersetzen */
  function leaseZeile(s, ip, l, jetzt){
    const bis = l.bis != null ? l.bis : null;
    const restS = bis != null ? Math.floor((bis - jetzt) / 1000) : null;      /* negativ = abgelaufen */
    const abgelaufen = !!l.abgelaufen || (restS != null && restS < 0);
    const dauer = restS == null ? "Infinite"
      : abgelaufen ? "abgelaufen" : `${pad(Math.floor(restS / 3600))}:${pad(Math.floor(restS / 60) % 60)}:${pad(restS % 60)} Rest`;
    const hex = macKlein(l.mac).replace(/[^0-9a-f]/g, "");
    const cid = hex.length >= 12 ? ("01" + hex).match(/.{1,4}/g).join(".") : "unbekannt";
    return {ip, mac: macKlein(l.mac), bis, restS, abgelaufen, t1: l.t1 != null ? l.t1 : null, t2: l.t2 != null ? l.t2 : null,
            hostname: l.hostname || "", konflikt: !!l.konflikt || !!l.konfliktZeit, name: nameZuMac(s, l.mac), cid, dauer};
  }
  function nameZuMac(s, mac){
    const m = macKlein(mac);
    for (const g of Object.values(s.netz.geraete || {})) {
      for (const x of Object.values((g.hw && g.hw.macs) || {})) if (macKlein(x) === m) return String(g.running && g.running.hostname || g.name);
    }
    return "";
  }
  const zustandsWort = (l, res) => res && res.aktiv ? "reserviert" : l.abgelaufen ? "abgelaufen" : l.konflikt ? "Konflikt" : "aktiv";
  Z.dhcpBinding = s => {
    const g = G(s), jetzt = uhr(s.netz), leases = leasesVon(s, g);
    if (!dhcpAktiv(g)) return {ausgabe: `% Auf ${g.running.hostname || g.name} läuft kein DHCP-Server (Dienst ist aus).\n% Einschalten im Inspektor (Reiter „Dienste“) oder auf einem Router mit „ip dhcp pool …“.`, fehler: true,
      tipp: "Ohne laufenden DHCP-Dienst gibt es keine Leases – die Adressen der Clients kommen dann von einem anderen Server."};
    /* Reservierungen der Pools mit Namen, damit „reserviert“ an der richtigen Zeile steht */
    const res = new Map();
    for (const p of dhcpPools(g)) for (const r of reservierungenMitZustand(s, p, leases)) if (r.ip) res.set(r.ip, r);
    /* Aktive Leases aus der Laufzeit dieses Geräts (Architektur § 10.2) */
    const akt = [], alt = [];
    for (const [ip, e] of Object.entries(leases)) {
      if (!e || typeof e !== "object") continue;
      const l = leaseZeile(s, ip, e, jetzt);
      if (l.abgelaufen) alt.push(l); else akt.push(l);
    }
    akt.sort((a, b) => IP.zuZahl(a.ip) - IP.zuZahl(b.ip));
    alt.sort((a, b) => IP.zuZahl(a.ip) - IP.zuZahl(b.ip));
    for (const l of akt) l.wort = zustandsWort(l, res.get(l.ip));
    const out = ["Bindings from all pools not associated with VRF:",
      "IP address          Client-ID/              Lease expiration        Type",
      "                    Hardware address/", "                    User name",
      links("Gerät", 16) + links("Zustand", 11) + "T1 / T2 (Erneuerung, IOS-ähnlich)"];
    if (!akt.length) out.push("  (keine aktiven Leases)");
    for (const l of akt)
      out.push(links(l.ip, 20) + links(l.cid, 24) + links(l.dauer, 24) + "Automatic",
        "  " + links(l.name || l.hostname || "unbekannt", 14) + links(l.wort, 11) + t1t2Text(l, jetzt));
    /* Abgelaufene Leases zeigt ein echter Router nicht mehr an (er löscht sie) – hier stehen sie zur Kontrolle darunter. */
    if (alt.length) {
      out.push("", "Abgelaufene Leases (im Labor sichtbar, IOS räumt sie selbst weg):",
        "IP address          Client-ID/              Zustand           Gerät");
      for (const l of alt) out.push(links(l.ip, 20) + links(l.cid, 24) + links("abgelaufen", 17) + (l.name || "unbekannt"));
    }
    if (res.size) {
      const offen = [...res.values()].filter(r => !r.aktiv);
      if (offen.length) {
        out.push("", "Reservierungen (fest MAC → IP), noch ohne Lease:");
        for (const r of offen) out.push("  " + links(r.ip || "–", 16) + links(IP.macCisco(r.mac), 18) + (r.name || ""));
      }
    }
    return out.join("\n");
  };
  /* T1/T2 sind Zeitpunkte (§ 10.2). Angezeigt wird die Restzeit bis dorthin – beides ist „IOS-ähnlich“:
     ein echter Router zeigt in `show ip dhcp binding` weder T1 noch T2. */
  const t1t2Text = (l, jetzt) => {
    if (l.t1 == null && l.t2 == null) return "kein T1 bekannt";      /* alte Leases ohne t1/t2: kein Fehler (§ 10.2) */
    const rest = t => { if (t == null) return "–"; const s = Math.floor((t - jetzt) / 1000); return s <= 0 ? "erreicht" : `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
    return `T1 ${rest(l.t1)}  T2 ${rest(l.t2)}`;
  };
  Z.dhcpPool = s => {
    const g = G(s), z = zustand(s.netz, s.id), jetzt = uhr(s.netz), leases = z.leases || {}, out = [];
    if (!dhcpAktiv(g)) return `% Auf ${g.running.hostname || g.name} läuft kein DHCP-Server (Dienst ist aus).\n% Einschalten im Inspektor (Reiter „Dienste“).`;
    const pools = dhcpPools(g);
    if (!pools.length) return "% Kein DHCP-Pool eingerichtet. Anlegen mit „ip dhcp pool NAME“ (Router) bzw. im Inspektor unter „Dienste“.";
    for (const p of pools) {
      /* Bereich: netz/maske + start + anzahl (Architektur § 10.1) – Ausschlüsse und Reservierungen zählen mit (§ 10.6) */
      const ok = IP.gueltig(p.netz) && IP.maskeGueltig(p.maske);
      const b = ok ? poolBereich(p) : null;
      const belegtIp = new Set(Object.entries(leases).filter(([, l]) => l && l.mac && l.bis != null && l.bis > jetzt).map(([ip]) => ip));
      const res = ok ? reservierungenMitZustand(s, p) : [];
      let vergebbar = 0, vergeben = 0, reserviert = 0;
      if (b) {
        for (let n = IP.zuZahl(b.von); n <= IP.zuZahl(b.bis); n++) {
          const ip = IP.zuText(n >>> 0);
          if (!IP.hostAdresse(ip, p.maske)) continue;
          if (ausgeschlossen(g, ip)) continue;                                  /* ip dhcp excluded-address */
          if (macKlein(b.gw && b.gw) && ip === b.gw) continue;                   /* das Gateway vergibt der Pool nie */
          if (res.some(r => r.ip === ip)) { reserviert++; continue; }            /* fest MAC → IP */
          vergebbar++; if (belegtIp.has(ip)) vergeben++;
        }
      }
      const frei = Math.max(0, vergebbar - vergeben);
      const last = vergebbar + reserviert;
      const lastProzent = last > 0 ? Math.round((vergeben + reserviert) * 100 / last) : 0;
      const naechste = b ? naechsteFreie(g, p, b, leases, res, jetzt) : "";
      out.push("", `Pool ${p.name} :`,
        ` Utilization mark (high/low)    : ${lastProzent} / 0`, " Subnet size (first/next)       : 0 / 0",
        ` Total addresses                : ${vergebbar}`);                  /* nur vergebbare Adressen: start/anzahl minus Ausschlüsse minus Gateway */
      if (reserviert) out.push(` Reserved addresses             : ${reserviert}   (feste MAC → IP, IOS-ähnlich)`);
      out.push(` Leased addresses               : ${vergeben}`,
        ` Free addresses                 : ${frei}`, " Pending event                  : none");
      const lz = leaseDauerS(p);
      out.push(` Lease duration                 : ${lz ? zeitText(lz) : "unendlich (infinite)"}`,
        ` Domain name (Option 15)        : ${p.domain || "–"}`, " DNS server                     : " + (p.dns || "–"));
      if (ok && b) {
        out.push(" 1 subnet is currently in the pool :", " Current index        IP address range                    Leased addresses",
          " " + links(naechste || b.von, 21) + links(b.von, 17) + "- " + links(b.bis, 18) + vergeben);
      } else out.push(" 0 subnets are currently in the pool :");
      if (res.length) {
        out.push(" Reservierungen (fest MAC → IP):");
        for (const r of res) out.push("  " + links(r.ip || "–", 16) + links(IP.macCisco(r.mac), 18) + links(r.name || "", 14) + (r.aktiv ? "Lease aktiv" : "frei"));
      }
    }
    return out.join("\n");
  };
  /* DHCP-Snooping anzeigen (CLI-03): Zustand, vertraute Ports und die Laufzeit-Zähler aus
     netz.zustand[id].snooping[port].verworfen (geschrieben in src/sim/switch.js:64-69, Architektur § 5.4). */
  Z.dhcpSnooping = s => {
    const g = G(s), sn = g.running.snooping || {an: false, vertraut: []};
    const z = (s.netz.zustand && s.netz.zustand[g.id]) || {}, zaehler = z.snooping || {};
    const out = [`Switch DHCP snooping is ${sn.an ? "enabled" : "disabled"}`];
    if (!sn.an) {
      out.push("", "DHCP-Snooping ist aus. Einschalten mit „ip dhcp snooping“ im Konfigurationsmodus,",
               "vertraute Ports mit „interface …“ und „ip dhcp snooping trust“.");
    } else {
      out.push("DHCP snooping is configured on following VLANs:", " 1", "",
               "DHCP snooping trust is configured on following interfaces:", "Interface              Trusted", "---------              -------");
      const vertraut = sn.vertraut || [];
      for (const p of vertraut) out.push(h.links(p, 23) + "yes");
      if (!vertraut.length) out.push("  (kein Port vertraut – DHCP-Server-Antworten werden überall verworfen)");
    }
    const eintraege = Object.entries(zaehler).sort();
    if (eintraege.length) {
      out.push("", "DHCP snooping verworfen (seit dem letzten Neustart):");
      for (const [p, e] of eintraege) out.push(`  ${h.links(p, 12)}verworfen: ${e.verworfen || 0}`);
    } else out.push("", "verworfen: 0 (seit dem letzten Neustart)");
    return out.join("\n");
  };
  /* Bereich eines Pools: start (Standard: erste Hostadresse) + anzahl Adressen, begrenzt auf das Subnetz */
  function poolBereich(p){
    const n = Math.max(0, Math.round(Number(p.anzahl == null || p.anzahl === "" ? 50 : p.anzahl)) || 0);
    const von = IP.gueltig(p.start) ? IP.zuText(IP.zuZahl(p.start)) : IP.plus(IP.netz(p.netz, p.maske), 1);
    if (n <= 0) return {von, bis: IP.plus(von, -1 >>> 0), anzahl: 0, gw: p.gw || ""};    /* leerer Bereich */
    const bisSoll = IP.plus(von, n - 1), bisMax = IP.plus(IP.broadcast(p.netz, p.maske), -1 >>> 0);
    const bis = IP.vergleich(bisSoll, bisMax) > 0 ? bisMax : bisSoll;
    return {von, bis, anzahl: Math.max(0, IP.zuZahl(bis) - IP.zuZahl(von) + 1), gw: p.gw || ""};
  }
  /* `ip dhcp excluded-address` liegt am Router in `dhcp.ausgeschlossen`, am Host in `dienste.dhcp.ausgeschlossen`
     (Architektur § 10.1: „ausgeschlossen gilt auch hier“). Fehlt die Liste, ist nichts ausgeschlossen. */
  function ausgeschlossen(g, ip){
    const liste = dhcpDaten(g).ausgeschlossen;
    if (!Array.isArray(liste)) return false;
    return liste.some(x => x && IP.gueltig(x.von) && IP.vergleich(ip, x.von) >= 0 && IP.vergleich(ip, IP.gueltig(x.bis) ? x.bis : x.von) <= 0);
  }
  /* Lease-Dauer eines Pools in Sekunden: `leaseS` ist neu (§ 10.1), `lease` lesen wir defensiv mit,
     0/fehlend = Sim.T.LEASE (IOS-Vorgabe 1 Tag). */
  function leaseDauerS(p){
    const roh = p.leaseS != null && p.leaseS !== "" ? p.leaseS : (p.lease != null && p.lease !== "" ? p.lease : null);
    if (roh == null) return 0;
    if (roh === 0 || roh === "0" || roh === "infinite") return 0;
    return Math.max(0, Math.round(Number(roh) || 0));
  }
  const zeitText = sek => sek >= 86400 && sek % 86400 === 0 ? `${sek / 86400} Tag(e) (${sek} s)`
    : sek >= 3600 && sek % 3600 === 0 ? `${sek / 3600} Stunde(n) (${sek} s)` : `${sek} s`;
  function naechsteFreie(g, p, b, leases, res, jetzt){
    for (let n = IP.zuZahl(b.von); n <= IP.zuZahl(b.bis); n++) {
      const ip = IP.zuText(n >>> 0);
      if (!IP.hostAdresse(ip, p.maske) || ip === b.gw) continue;
      if (ausgeschlossen(g, ip)) continue;
      if (res.some(r => r.ip === ip)) continue;
      const l = leases[ip];
      if (!l || !l.mac || l.bis == null || l.bis <= jetzt) return ip;
    }
    return "";
  }

  /* ---------- Port-Security ---------- */
  const VERSTOSS = {shutdown: "Shutdown", restrict: "Restrict", protect: "Protect"};
  Z.portSecurity = (s, name) => {
    const g = G(s), z = zustand(s.netz, s.id);
    const zaehler = p => ((z.psVerstoesse || {})[p]) || ((z.errdisabled || {})[p] ? 1 : 0);   /* Sim zählt Verstöße (noch) nicht */
    const gelernt = p => { const x = (z.portsec || {})[p]; return Array.isArray(x) ? x : (x && x.macs) || []; };
    if (name) {
      const k = g.running.ports[name]; if (!k) return {ausgabe: "% Nur Switch-Ports haben Port-Security.", fehler: true};
      const ps = k.portSecurity, st = C.ifStatus(s.netz, g, name);
      const vorgabe = Object.assign({max: 1, verstoss: "shutdown", macs: []}, ps || k.psVorgabe || {});
      const alle = [...vorgabe.macs, ...gelernt(name).filter(m => !vorgabe.macs.includes(m))];
      const letzte = alle.length ? `${IP.macCisco(alle[alle.length - 1])}:${k.accessVlan}` : "0000.0000.0000:0";
      return [`Port Security              : ${ps ? "Enabled" : "Disabled"}`,
              `Port Status                : ${!ps ? "Secure-down" : st.kurz === "err-disabled" ? "Secure-shutdown" : st.kurz === "connected" ? "Secure-up" : "Secure-down"}`,
              `Violation Mode             : ${VERSTOSS[vorgabe.verstoss] || vorgabe.verstoss}`, "Aging Time                 : 0 mins", "Aging Type                 : Absolute",
              "SecureStatic Address Aging : Disabled", `Maximum MAC Addresses      : ${vorgabe.max}`, `Total MAC Addresses        : ${ps ? alle.length : 0}`,
              `Configured MAC Addresses   : ${vorgabe.sticky ? 0 : vorgabe.macs.length}`, `Sticky MAC Addresses       : ${vorgabe.sticky ? vorgabe.macs.length : 0}`,
              `Last Source Address:Vlan   : ${letzte}`, `Security Violation Count   : ${zaehler(name)}`].join("\n");
    }
    const z2 = ["Secure Port  MaxSecureAddr  CurrentAddr  SecurityViolation  Security Action", "                (Count)       (Count)          (Count)",
                "---------------------------------------------------------------------------"];
    for (const p of Modell.PORTS.switch) {
      const ps = g.running.ports[p].portSecurity; if (!ps) continue;
      const anzahl = new Set([...(ps.macs || []), ...gelernt(p)]).size;
      z2.push(rechts(p, 11) + rechts(ps.max, 15) + rechts(anzahl, 13) + rechts(zaehler(p), 19) + rechts(VERSTOSS[ps.verstoss] || ps.verstoss, 17));
    }
    z2.push("---------------------------------------------------------------------------",
            "Total Addresses in System (excluding one mac per port)     : 0", "Max Addresses limit in System (excluding one mac per port) : 8192");
    return z2.join("\n");
  };

  /* ---------- Spanning Tree und EtherChannel (Architektur § 30.5) ----------
     Eine Quelle der Wahrheit ist Sim.stp (berechnet Wurzel, Rollen und Zustände aus Konfiguration
     und Topologie). Die Anzeige erfindet nichts: Fehlt STP, sagt sie das. */
  const ROLLE_TEXT = {root: "Root", designated: "Desg", alternate: "Altn", disabled: "Dis"};
  const ZUSTAND_TEXT = {forwarding: "FWD", blocking: "BLK", listening: "LSN", learning: "LRN", disabled: "DIS"};
  function bidTeile(id){
    const s = String(id || ""), i = s.lastIndexOf(".");
    return i < 0 ? {prio: s, mac: ""} : {prio: s.slice(0, i), mac: s.slice(i + 1)};
  }
  function stpSim(s){
    const sim = h.sim && h.sim();
    if (!sim || !sim.stp) return null;
    return sim.stp;
  }
  Z.spanningTree = s => {
    const g = G(s);
    if (!g.running.stp || !g.running.stp.modus)
      return `% Spanning Tree ist auf ${g.running.hostname || g.name} aus (kein „spanning-tree mode“).\n% Ohne STP endet eine Schleife im Broadcast-Sturm.`;
    const stp = stpSim(s);
    if (!stp) return "% Die Simulation ist nicht geladen – ohne sie gibt es keinen Spanning-Tree-Zustand.";
    const st = stp.stand(s.netz, s.id);
    if (!st) return "% Spanning Tree ist auf diesem Gerät nicht aktiv.";
    const out = [];
    const vlans = Object.keys(st.vlans || {}).map(Number).sort((a, b) => a - b);
    if (!vlans.length) return "% Kein VLAN in der Datenbank – Spanning Tree hat nichts zu tun.";
    for (const vlan of vlans) {
      const x = st.vlans[String(vlan)];
      const r = bidTeile(x.rootId), b = bidTeile(x.bridgeId);
      out.push("", `VLAN${pad(vlan, 4)}`);
      out.push(`  Spanning tree enabled protocol ${x.modus === "rapid-pvst" ? "rstp" : "ieee"}`);
      out.push(`  Root ID    Priority    ${r.prio}`, `             Address     ${IP.macCisco(r.mac)}`);
      if (x.istRoot) out.push("             This bridge is the root");
      out.push(`             Hello Time   ${Math.round(x.hello / 1000)} sec  Max Age ${Math.round(x.maxAge / 1000)} sec  Forward Delay ${Math.round(x.forwardDelay / 1000)} sec`);
      out.push(`  Bridge ID  Priority    ${b.prio}  (priority ${stp.basisPrio(g, vlan)} sys-id-ext ${vlan})`,
               `             Address     ${IP.macCisco(b.mac)}`);
      out.push("", "Interface        Role Sts Cost      Prio.Nbr Type",
               "---------------- ---- --- --------- -------- --------------------------------");
      const reihen = Object.entries(x.ports).filter(([, p]) => p.rolle !== "disabled");
      reihen.sort((a, b2) => {
        const ia = a[0].startsWith("Po") ? Modell.PORTS.switch.indexOf(((g.running.channels || []).find(c => c.id === a[0]) || {}).ports?.[0]) : Modell.PORTS.switch.indexOf(a[0]);
        const ib = b2[0].startsWith("Po") ? Modell.PORTS.switch.indexOf(((g.running.channels || []).find(c => c.id === b2[0]) || {}).ports?.[0]) : Modell.PORTS.switch.indexOf(b2[0]);
        return ia - ib;
      });
      for (const [lk, p] of reihen) {
        const zustand = stp.effektiv(p, x.modus, uhr(s.netz));
        const typ = (p.rolle === "root" || p.rolle === "designated") && !lk.startsWith("Po") && (((g.running.ports[lk] || {}).stp || {}).portfast) ? "P2p Edge" : "P2p";
        out.push(links(lk, 17) + links(ROLLE_TEXT[p.rolle] || p.rolle, 4) + " " + links(ZUSTAND_TEXT[zustand] || zustand, 3) + " " +
                 links(String(p.cost), 10) + links(p.portId || "", 8) + " " + typ);
      }
    }
    return out.join("\n").replace(/\n+$/, "");
  };
  Z.spanningTreeSummary = s => {
    const g = G(s);
    if (!g.running.stp || !g.running.stp.modus)
      return `% Spanning Tree ist auf ${g.running.hostname || g.name} aus (kein „spanning-tree mode“).`;
    const stp = stpSim(s);
    if (!stp) return "% Die Simulation ist nicht geladen.";
    const st = stp.stand(s.netz, s.id);
    if (!st) return "% Spanning Tree ist auf diesem Gerät nicht aktiv.";
    const out = [`Switch is in ${st.modus === "rapid-pvst" ? "rapid-pvst" : "pvst"} mode`];
    const vlans = Object.keys(st.vlans || {}).map(Number).sort((a, b) => a - b);
    const wurzeln = vlans.filter(v => st.vlans[String(v)].istRoot).map(v => `VLAN${pad(v, 4)}`);
    out.push(`Root bridge for: ${wurzeln.length ? wurzeln.join(", ") : "kein VLAN (alle VLANs haben eine andere Wurzel)"}`, "");
    out.push(links("Name", 22) + rechts("Blocking", 10) + rechts("Listening", 11) + rechts("Learning", 10) + rechts("Forwarding", 12));
    out.push(links("-".repeat(20), 22) + rechts("--------", 10) + rechts("---------", 11) + rechts("--------", 10) + rechts("----------", 12));
    for (const v of vlans) {
      const x = st.vlans[String(v)], zaehl = {blocking: 0, listening: 0, learning: 0, forwarding: 0};
      for (const p of Object.values(x.ports)) { const z = stp.effektiv(p, x.modus, uhr(s.netz)); if (z in zaehl) zaehl[z]++; }
      out.push(links(`VLAN${pad(v, 4)}`, 22) + rechts(zaehl.blocking, 10) + rechts(zaehl.listening, 11) + rechts(zaehl.learning, 10) + rechts(zaehl.forwarding, 12));
    }
    const portfast = [], bpdu = [], rootg = [];
    for (const p of Modell.PORTS.switch) {
      const ps = (g.running.ports[p] || {}).stp || {};
      if (ps.portfast) portfast.push(p);
      if (ps.bpduguard) bpdu.push(p);
      if (ps.rootguard) rootg.push(p);
    }
    out.push("", `PortFast is enabled on ${portfast.length} port${portfast.length === 1 ? "" : "s"}${portfast.length ? ": " + portfast.join(", ") : ""}`);
    out.push(`BPDU Guard is enabled on ${bpdu.length} port${bpdu.length === 1 ? "" : "s"}${bpdu.length ? ": " + bpdu.join(", ") : ""}`);
    out.push(`Root Guard is enabled on ${rootg.length} port${rootg.length === 1 ? "" : "s"}${rootg.length ? ": " + rootg.join(", ") : ""}`);
    if (wurzeln.length) out.push("", `This bridge is the root of ${wurzeln.join(", ")}.`);
    return out.join("\n");
  };
  Z.etherchannelSummary = s => {
    const g = G(s), stp = stpSim(s);
    const kanaele = stp ? stp.kanalZustand(s.netz, g) : [];
    const out = [
      "Flags:  D - down        P - bundled in port-channel",
      "        I - stand-alone s - suspended",
      "        H - Hot-standby (LACP only)",
      "        R - Layer3      S - Layer2",
      "        U - in use      f - failed to allocate aggregator",
      "",
      `Number of channel-groups in use: ${kanaele.length}`,
      `Number of aggregators:           ${kanaele.length}`,
      "", "Group  Port-channel  Protocol    Ports",
      "------+-------------+-----------+--------------------------------------------"
    ];
    for (const c of kanaele) {
      const prot = c.modus === "on" ? "-" : "LACP";
      out.push(links(String(c.id).replace(/^Po/, ""), 6) + " " + links(`${c.id}(${c.up ? "SU" : "SD"})`, 12) + links(prot, 11) + " " +
               c.ports.map(p => `${p.port}(${p.status})`).join(" "));
    }
    if (!kanaele.length) out.push("(kein EtherChannel konfiguriert)");
    return out.join("\n");
  };

  /* ---------- CDP (einfach: direkt verkabelte Switches und Router mit Link) ---------- */
  Z.cdp = s => {
    const g = G(s), jetztUhr = uhr(s.netz), z = ["Capability Codes: R - Router, T - Trans Bridge, B - Source Route Bridge",
      "                  S - Switch, H - Host, I - IGMP, r - Repeater, P - Phone,", "                  D - Remote, C - CVTA, M - Two-port Mac Relay", "",
      "Device ID        Local Intrfce     Holdtme    Capability  Platform  Port ID"];
    let n = 0;
    for (const k of s.netz.kabel) {
      const hier = k.a.geraet === g.id ? k.a : k.b.geraet === g.id ? k.b : null; if (!hier) continue;
      const dort = hier === k.a ? k.b : k.a, gg = s.netz.geraete[dort.geraet];
      if (!gg || !(gg.typ === "switch" || gg.typ === "router") || !Modell.linkOben(s.netz, k).oben) continue;
      const cap = gg.typ === "router" ? "R B S I" : "S I";
      z.push(links(gg.running.hostname || gg.name, 17) + links(h.cdpName(hier.port), 18) + links(180 - Math.floor((jetztUhr / 1000) % 60), 6) +
             rechts(cap, 14) + "  " + links(gg.typ === "router" ? "Router" : "Switch", 10) + h.cdpName(dort.port));
      n++;
    }
    z.push("", `Total cdp entries displayed : ${n}`);
    return z.join("\n");
  };

  /* ---------- Uhr, Version, Flash (virtuelle Zeit ab „1. März 1993“, wie ein Gerät ohne gestellte Uhr) ---------- */
  const TAGE = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  Z.uhr = s => {
    const t = Math.max(0, Math.floor(uhr(s.netz))), tag = Math.floor(t / 86400000), r = t % 86400000;
    return `*${pad(Math.floor(r / 3600000))}:${pad(Math.floor(r / 60000) % 60)}:${pad(Math.floor(r / 1000) % 60)}.${pad(r % 1000, 3)} UTC ${TAGE[tag % 7]} Mar ${1 + (tag % 31)} 1993`;
  };
  Z.version = s => {
    const g = G(s), t = Math.floor(uhr(s.netz) / 60000), fw = g.typ === "firewall", sw = g.typ === "switch";
    const z = [`IOS-ähnliche Software (Netzwerk-Labor), Version ${sw ? "15.0" : "15.1"} – Nachbau für das Lernspiel, keine echte Herstellersoftware`, "",
      `${g.running.hostname} uptime is ${Math.floor(t / 1440)} days, ${Math.floor(t / 60) % 24} hours, ${t % 60} minutes`, "System returned to ROM by power-on", ""];
    if (sw) z.push("24 FastEthernet interfaces", "2 Gigabit Ethernet interfaces", "64K bytes of flash-simulated non-volatile configuration memory.",
                   `Base ethernet MAC Address       : ${IP.macCisco(h.macVon(g, "Fa0/1")).replace(/\./g, "").match(/../g).join(":").toUpperCase()}`);
    else z.push(`${(Modell.PORTS[g.typ] || []).length} Gigabit Ethernet interfaces`, fw ? "(Firewall, herstellerneutral)" : "255K bytes of non-volatile configuration memory.");
    z.push("", "Configuration register is 0x2102");
    return z.join("\n");
  };
  Z.flash = s => {
    const g = G(s), datum = "Mar 1 1993 00:00:00 +00:00", dateien = [["-rwx", 4414921, "labor-ios.bin"]];
    const vl = Object.keys((g.flash && g.flash.vlans) || {});
    if (g.typ === "switch" && vl.some(v => v !== "1")) dateien.push(["-rwx", 616 + 40 * vl.length, "vlan.dat"]);
    if (g.typ === "switch" && g.startup) dateien.push(["-rwx", C.konfigText(g, g.startup).length, "config.text"]);
    const gesamt = g.typ === "switch" ? 32514048 : 256487424, belegt = dateien.reduce((x, d) => x + d[1], 0);
    return ["Directory of flash:/", "", ...dateien.map((d, i) => rechts(i + 1, 5) + "  " + d[0] + " " + rechts(d[1], 11) + "  " + datum + "  " + d[2]), "",
            `${gesamt} bytes total (${gesamt - belegt} bytes free)`].join("\n");
  };

  /* ---------- running-config ---------- */
  /* Schein-Hash für „enable secret 5“: sieht aus wie MD5-crypt, ist aber KEIN echter Hash (nur Anzeige). */
  function scheinHash(pw){
    const abc = "./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"; let x = 2166136261; const o = [];
    for (let i = 0; i < 26; i++) { for (const c of String(pw) + i) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } o.push(abc[x % 64]); }
    return "$1$" + o.slice(0, 4).join("") + "$" + o.slice(4).join("");
  }
  C.scheinHash = scheinHash;
  /* Typ-7-Verschleierung (IOS-ähnlich: Form wie echt, Verfahren nur angedeutet – Typ 7 ist ohnehin umkehrbar und kein Schutz) */
  function typ7(pw){ let x = "08"; for (const [i, c] of [...String(pw)].entries()) x += ((c.charCodeAt(0) ^ "dsfd;kfoA,.iyewrkldJKD".charCodeAt((i + 8) % 22)) & 0xff).toString(16).toUpperCase().padStart(2, "0"); return x; }
  C.typ7 = typ7;
  /* Umkehrung von typ7 (das Verfahren ist eine feste XOR-Maske, kein Schutz) – nötig, damit
     „password 7 …“ beim Einlesen wieder als Klartext gespeichert wird (§ 6.2, Datenform stabil). */
  C.ent7 = hex => {
    const t = String(hex == null ? "" : hex).replace(/^08/i, "").replace(/^0x/i, "");
    if (!/^[0-9A-Fa-f]+$/.test(t) || t.length % 2) return null;
    let o = "";
    for (let i = 0; i < t.length; i += 2) o += String.fromCharCode(parseInt(t.substr(i, 2), 16) ^ "dsfd;kfoA,.iyewrkldJKD".charCodeAt(((i / 2) + 8) % 22));
    return o;
  };
  /* Typ-Präfixe 0 (Klartext), 5 (MD5-artig), 7 (verschleiert) – Anzeige und Einlesen deckungsgleich (§ 6.2) */
  const istTypisiert = w => /^[057]\s+\S/.test(String(w == null ? "" : w));
  C.istTypisiert = istTypisiert;
  function psZeilen(k){
    const ps = k.portSecurity || k.psVorgabe; if (!ps) return [];
    const z = [];
    if (ps.max != null && ps.max !== 1) z.push(` switchport port-security maximum ${ps.max}`);
    if (ps.verstoss && ps.verstoss !== "shutdown") z.push(` switchport port-security violation ${ps.verstoss}`);
    if (k.portSecurity) z.push(" switchport port-security");
    if (ps.sticky) z.push(" switchport port-security mac-address sticky");
    for (const m of ps.macs || []) z.push(` switchport port-security mac-address ${ps.sticky ? "sticky " : ""}${IP.macCisco(m)}`);
    return z;
  }
  /* Zeilen innerhalb eines interface-Blocks (ohne Kopfzeile) */
  C.ifZeilen = function(g, name, k){
    const art = h.ifArt(g, name), z = [];
    if (!k) return z;
    if (k.beschreibung) z.push(` description ${k.beschreibung}`);
    if (art === "port") {
      if (Number(k.accessVlan) !== 1) z.push(` switchport access vlan ${k.accessVlan}`);
      if (Number(k.nativeVlan) !== 1) z.push(` switchport trunk native vlan ${k.nativeVlan}`);
      if (k.trunkErlaubt !== "all" && Array.isArray(k.trunkErlaubt)) z.push(` switchport trunk allowed vlan ${k.trunkErlaubt.length ? h.vlanListeText(k.trunkErlaubt) : "none"}`);
      if (k.modus === "trunk") z.push(" switchport mode trunk");
      else if (Number(k.accessVlan) !== 1 || k.portSecurity || k.psVorgabe) z.push(" switchport mode access");
      const kanal = ((g.running.channels || [])).find(c => Array.isArray(c.ports) && c.ports.includes(name));
      if (kanal) z.push(` channel-group ${String(kanal.id).replace(/^Po/, "")} mode ${kanal.modus || "on"}`);
      if (k.stp) {
        if (k.stp.portfast) z.push(" spanning-tree portfast");
        if (k.stp.bpduguard) z.push(" spanning-tree bpduguard enable");
        if (k.stp.rootguard) z.push(" spanning-tree rootguard");
      }
      z.push(...psZeilen(k));
      if (((g.running.snooping || {}).vertraut || []).includes(name)) z.push(" ip dhcp snooping trust");
      if (k.shutdown) z.push(" shutdown");
      return z;
    }
    if (art === "sub" && k.vlan != null) z.push(` encapsulation dot1Q ${k.vlan}${k.nativ ? " native" : ""}`);
    if (k.ip) z.push(` ip address ${k.ip} ${k.maske}`);
    else if (art !== "sub") z.push(" no ip address");
    /* SLAAC (Architektur § 34.2): Der Befehl muss den Roundtrip überstehen. */
    if (k.ip6auto) z.push(" ipv6 address autoconfig");
    /* Statische IPv6-Adressen (Architektur § 28.1): so schreiben, wie „ipv6 address“ sie annimmt. */
    for (const a of Array.isArray(k.ip6) ? k.ip6 : []) {
      if (!a || (a.quelle || "statisch") !== "statisch" || !IP6.gueltig(a.adresse)) continue;
      const p = IP6.praefixZahl(a.praefix);
      if (p !== null) z.push(` ipv6 address ${IP6.normal(a.adresse)}/${p}`);
    }
    if (k.aclIn) z.push(` ip access-group ${k.aclIn} in`);
    if (k.aclOut) z.push(` ip access-group ${k.aclOut} out`);
    for (const x of k.helper || []) z.push(` ip helper-address ${x}`);
    if (k.nat) z.push(` ip nat ${k.nat}`);
    /* OSPF-Schnittstellenwerte (Architektur § 29.5) – nur was vom Standard abweicht, sonst kein Roundtrip-Verlust. */
    if (k.ospf && typeof k.ospf === "object") {
      if (k.ospf.cost != null) z.push(` ip ospf cost ${k.ospf.cost}`);
      if (k.ospf.priority != null && +k.ospf.priority !== 1) z.push(` ip ospf priority ${k.ospf.priority}`);
      if (k.ospf.hello != null && +k.ospf.hello !== 10) z.push(` ip ospf hello-interval ${k.ospf.hello}`);
      if (k.ospf.dead != null && +k.ospf.dead !== 40) z.push(` ip ospf dead-interval ${k.ospf.dead}`);
    }
    /* Router-Ports und SVIs sind ab Werk administrativ aus; der Up-Zustand muss als no shutdown
       in der Anzeige stehen, sonst verliert der Roundtrip ihn (§ 6.1). Switch-Ports sind ab Werk an. */
    if (art === "phys" || art === "svi") z.push(k.shutdown ? " shutdown" : " no shutdown");
    else if (k.shutdown) z.push(" shutdown");
    return z;
  };
  function lineZeilen(g, k){
    const l = k.lines || {}, z = [];
    /* Nur konfigurierte Zeilen zeigen: ein Default-Block würde beim Einspielen eine Datenform erzeugen,
       die es vorher nicht gab (Roundtrip-Verlust, § 6.1). */
    /* Kopfzeile immer zeigen (Abschnittsfilter „| section line …“ braucht sie), Attribute nur, wenn gesetzt. */
    const block = (kopf, x) => {
      z.push(kopf);
      x = x || {};
      if (x.passwort) z.push(` password ${istTypisiert(x.passwort) ? x.passwort : (k.pwVerschluesseln ? "7 " + typ7(x.passwort) : x.passwort)}`);
      if (x.logsync) z.push(" logging synchronous");
      if (x.login === "local") z.push(" login local"); else if (x.login === false) z.push(" no login"); else if (x.login) z.push(" login");
      if (x.transport) z.push(` transport input ${x.transport}`);
    };
    block("line con 0", l.con);
    block("line vty 0 4", l.vty);
    if (g.typ === "switch") block("line vty 5 15", l.vty);
    return z;
  }
  C.aclZeilen = function(name, a){
    const std = a.typ === "standard";
    if (a.benannt) return [`ip access-list ${std ? "standard" : "extended"} ${name}`, ...a.regeln.map(r => " " + C.regelText(r, std, "conf"))];
    return a.regeln.map(r => `access-list ${name} ${C.regelText(r, std, "conf")}`);
  };
  C.natZeilen = function(nat){
    const z = [];
    for (const x of (nat && nat.statisch) || [])
      z.push(x.proto ? `ip nat inside source static ${x.proto} ${x.innen} ${x.innenPort} ${x.aussen} ${x.aussenPort}` : `ip nat inside source static ${x.innen} ${x.aussen}`);
    for (const x of (nat && nat.dynamisch) || [])
      z.push(`ip nat inside source list ${x.acl} interface ${h.langName(x.aus)}${x.overload ? " overload" : ""}`);
    return z;
  };
  C.routeZeile = x => `ip route ${x.netz} ${x.maske}` + (x.aus ? ` ${h.langName(x.aus)}` : "") + (x.nh ? ` ${x.nh}` : "") + ((x.ad || 1) !== 1 ? ` ${x.ad}` : "");
  /* Vollständige Pool-Zeilen (CLI-02, Architektur § 6.1): lease, domain-name und Reservierungen gehören
     dazu, sonst verliert "setzen → show running-config → wieder einspielen" Werte. Die Zeilen sind so
     formatiert, dass die eigene Konsole sie wieder annimmt (Typ-Präfixe, exit aus dem Host-Modus). */
  const poolLeaseZeile = sek => {
    if (sek % 86400 === 0) return String(sek / 86400);
    if (sek % 3600 === 0) return Math.floor(sek / 86400) + " " + Math.floor((sek % 86400) / 3600);
    return Math.floor(sek / 86400) + " " + Math.floor((sek % 86400) / 3600) + " " + Math.floor((sek % 3600) / 60);
  };
  C.poolZeilen = p => {
    const z = [`ip dhcp pool ${p.name}`];
    if (p.netz) z.push(` network ${p.netz} ${p.maske}`);
    if (p.gw) z.push(` default-router ${p.gw}`);
    if (p.dns) z.push(` dns-server ${p.dns}`);
    if (p.leaseS != null && p.leaseS !== "") z.push(Number(p.leaseS) === 0 ? " lease infinite" : ` lease ${poolLeaseZeile(Number(p.leaseS) || 0)}`);
    if (p.domain) z.push(` domain-name ${p.domain}`);
    for (const r of p.reservierungen || []) {
      z.push(` host ${r.name || "reserviert"}`);
      if (r.mac) z.push(`  hardware-address ${IP.macCisco(r.mac)}`);
      if (r.ip) z.push(`  ip ${r.ip}`);
      z.push(" exit");
    }
    return z;
  };
  C.bannerZeile = text => {
    const d = ["^C", "#", "$", "%", "&"].find(x => !String(text).includes(x)) || "^C";
    return `banner motd ${d}${text}${d}`;
  };
  function iosText(g, k){
    const r = g.typ === "router", z = [];
    /* Nur Zeilen, die die eigene Konsole wieder annimmt (Phantom-Regel § 6.1): reine Komfort-Defaults
       wie version/service timestamps/boot-marker entfallen. */
    z.push("!", k.pwVerschluesseln ? "service password-encryption" : "no service password-encryption", "!",
           `hostname ${k.hostname}`, "!");
    if (k.enableSecret) z.push(`enable secret ${istTypisiert(k.enableSecret) ? k.enableSecret : "5 " + scheinHash(k.enableSecret)}`, "!");
    for (const [n, b] of Object.entries(k.benutzer || {})) {
      const pw = istTypisiert(b.pw) ? b.pw : (b.art === "password" ? (k.pwVerschluesseln ? "7 " + typ7(b.pw) : "0 " + b.pw) : "5 " + scheinHash(b.pw));
      z.push(`username ${n} ${b.art === "password" ? "password" : "secret"} ${pw}`);
    }
    if (Object.keys(k.benutzer || {}).length) z.push("!");
    z.push("!");
    if (r) {
      const d = k.dhcp || {};
      if ((d.ausgeschlossen || []).length) { for (const x of d.ausgeschlossen) z.push(`ip dhcp excluded-address ${x.von}${x.bis && x.bis !== x.von ? " " + x.bis : ""}`); z.push("!"); }
      for (const p of d.pools || []) z.push(...C.poolZeilen(p), "!");
    }
    if (k.domainLookup === false) z.push("no ip domain-lookup", "!");
    if (k.domainName) z.push(`ip domain-name ${k.domainName}`, "!");
    if (r && k.ipv6 && k.ipv6.unicastRouting) z.push("ipv6 unicast-routing", "!");
    if (r && k.ra && k.ra.an) z.push("ipv6 nd ra", "!");
    if (r) for (const x of k.routen6 || []) {
      if (!x || !IP6.gueltig(x.netz)) continue;
      const p = IP6.praefixZahl(x.praefix); if (p === null) continue;
      z.push(`ipv6 route ${IP6.normal(x.netz)}/${p}` + (x.aus ? ` ${h.langName(x.aus)}` : "") +
             (IP6.gueltig(x.nh) ? ` ${IP6.normal(x.nh)}` : "") + ((x.ad == null ? 1 : +x.ad) !== 1 ? ` ${x.ad}` : ""));
    }
    if (r && (k.routen6 || []).length) z.push("!");
    /* OSPFv2 (Architektur § 29.1/§ 29.5): der ganze Prozess in IOS-Schreibweise, wiedereinspielbar. */
    if (r && k.ospf && k.ospf.prozess) {
      z.push(`router ospf ${k.ospf.prozess}`);
      if (k.ospf.routerId) z.push(` router-id ${k.ospf.routerId}`);
      for (const n of k.ospf.netze || []) z.push(` network ${n.netz} ${n.wc} area ${+n.area}`);
      for (const p of k.ospf.passive || []) z.push(` passive-interface ${h.langName(p)}`);
      z.push(...(k.ospf.defaultOriginate ? [" default-information originate"] : []), "!");
    }
    /* D3: ip ssh version 2 kennt der Parser heute nicht – ehrlich als Kommentar statt als Scheinbefehl. */
    if (k.sshSchluessel) z.push("! SSH aktiv – „ip ssh version 2“ folgt in 3.1 (CLI-05)");
    if (!r) {
      if (k.stp && k.stp.modus) z.push(`spanning-tree mode ${k.stp.modus}`);
      const prios = (k.stp && k.stp.prioritäten) || {};
      for (const v of Object.keys(prios).map(Number).sort((a, b) => a - b))
        z.push(`spanning-tree vlan ${v} priority ${prios[String(v)]}`);
      if ((k.stp && k.stp.modus) || Object.keys(prios).length) z.push("!");
      if (k.snooping && k.snooping.an) z.push("ip dhcp snooping");
      z.push("!");
    }
    const namen = r ? h.ifSortieren(Object.keys(k.if || {})) : [...Modell.PORTS.switch, ...h.ifSortieren(Object.keys(k.svi || {}).map(v => "Vlan" + v))];
    for (const n of namen) {
      const ik = r ? k.if[n] : /^Vlan/.test(n) ? k.svi[n.slice(4)] : k.ports[n];
      z.push(`interface ${h.langName(n)}`, ...C.ifZeilen(g, n, ik), "!");
    }
    if (r) {
      z.push("!");
      const nat = C.natZeilen(k.nat), rt = (k.routen || []).map(C.routeZeile);
      if (nat.length || rt.length) z.push(...nat, ...rt, "!");
      const acls = k.acls || {}, reihe = aclReihe(acls);
      const benannt = reihe.filter(n => acls[n].benannt), nummer = reihe.filter(n => !acls[n].benannt);
      for (const n of benannt) z.push(...C.aclZeilen(n, acls[n]), "!");
      if (nummer.length) { for (const n of nummer) z.push(...C.aclZeilen(n, acls[n])); z.push("!"); }
    } else {
      if (k.defaultGateway) z.push(`ip default-gateway ${k.defaultGateway}`);
      z.push("!");
    }
    if (k.banner) z.push(C.bannerZeile(k.banner), "!");
    z.push(...lineZeilen(g, k), "!", "end");
    return z.join("\n");
  }
  /* Firewall: herstellerneutrale Darstellung (konfiguriert wird im Inspektor) */
  function fwText(g, k){
    const z = ["! Firewall-Konfiguration (herstellerneutral, IOS-ähnliche Darstellung)",
               "! nicht wiedereinspielbar – Regeln, Zonen und NAT stellt der Inspektor ein (§ 6.1)", "!", `hostname ${k.hostname}`, "!"];
    for (const [n, i] of Object.entries(k.if || {})) {
      z.push(`interface ${h.langName(n)}`);
      if (i.zone) z.push(` zone ${i.zone}`);
      z.push(i.ip ? ` ip address ${i.ip} ${i.maske}` : " no ip address");
      if (i.shutdown) z.push(" shutdown");
      z.push("!");
    }
    for (const x of k.routen || []) z.push(C.routeZeile(x).replace(/^ip /, ""));
    if ((k.routen || []).length) z.push("!");
    for (const r of k.regeln || [])
      z.push(`regel ${r.id} von ${r.von} nach ${r.nach} proto ${r.proto} quelle ${r.quelle} ziel ${r.ziel}${r.port ? " port " + r.port : ""} ${r.aktion}${r.aktiv === false ? " inaktiv" : ""}` +
             (r.text ? `   ! ${r.text}` : ""));
    if ((k.regeln || []).length) z.push("regel standard verwerfen   ! implizit am Ende", "!");
    for (const x of (k.nat && k.nat.quellNat) || []) z.push(`nat quelle ${x.von} -> ${x.nach}`);
    for (const x of (k.nat && k.nat.weiterleitung) || []) z.push(`weiterleitung ${x.proto} ${x.aussenPort} -> ${x.ziel}:${x.zielPort}`);
    z.push("!", "end");
    return z.join("\n");
  }
  C.konfigText = function(g, k){
    if (!g || !k) return null;
    if (g.typ === "router" || g.typ === "switch") return iosText(g, k);
    if (g.typ === "firewall") return fwText(g, k);
    return null;
  };
  C.runningConfig = g => C.konfigText(g, g && g.running);
  Z.showRun = (s, ifName) => {
    const g = G(s);
    if (ifName) {
      const ik = h.ifKonfig(g, ifName);
      if (!ik) return {ausgabe: `% ${h.langName(ifName)} ist nicht konfiguriert.`, fehler: true};
      const text = [`interface ${h.langName(ifName)}`, ...C.ifZeilen(g, ifName, ik), "end"].join("\n");
      return `Building configuration...\n\nCurrent configuration : ${text.length} bytes\n!\n${text}`;
    }
    const text = C.runningConfig(g);
    return `Building configuration...\n\nCurrent configuration : ${text.length} bytes\n${text}`;
  };
  Z.showStart = s => {
    const g = G(s);
    if (!g.startup) return {ausgabe: "startup-config is not present", hinweis: "Noch nichts gesichert. „copy running-config startup-config“ (oder „write memory“) sichert die laufende Konfiguration."};
    const text = C.konfigText(g, g.startup);
    return `Using ${text.length} out of ${g.typ === "switch" ? 65536 : 262136} bytes\n${text}`;
  };

  /* ---------- ping / traceroute (IOS) ---------- */
  const unbekannt = (s, ziel) => ({ausgabe: `Translating "${ziel}"` + (K(s).domainLookup !== false ? "...domain server (255.255.255.255)" : "") +
    "\n% Unrecognized host or address, or protocol not running.", fehler: true,
    tipp: "Auf Routern und Switches testest du mit der IP-Adresse – einen DNS-Server kennt das Gerät hier nicht."});
  const keineSim = () => ({ausgabe: "% Die Simulation ist noch nicht geladen.", fehler: true});
  C.iosPing = function(s, ziel, o = {}){
    if (!IP.gueltig(ziel)) return unbekannt(s, ziel);
    const sim = h.sim(); if (!sim || typeof sim.ping !== "function") return keineSim();
    const anzahl = o.anzahl || 5, ip = IP.zuText(IP.zuZahl(ziel));
    const r = sim.ping(s.netz, s.id, ip, {anzahl, ttl: null, quelle: o.quelle || null}) || {};
    const antw = (r.antworten || []).slice(0, anzahl);
    /* IOS-Zeichen (Cisco: „Understanding the Ping and Traceroute Commands“): ! Antwort, . Zeitüberschreitung,
       U Unreachable empfangen, & TTL abgelaufen. Eine lokal gescheiterte ARP-Auflösung zeigt IOS als „.“. */
    const art = a => a.art || (a.ok ? "echo" : a.grund === "TTL_EXPIRED" ? "time-exceeded" : a.von ? "unreachable" : "timeout");
    const zeichen = antw.map(a => art(a) === "echo" ? "!" : art(a) === "time-exceeded" ? "&" : art(a) === "unreachable" && !a.lokal ? "U" : ".").join("");
    const ok = antw.filter(a => art(a) === "echo"), rtt = ok.map(a => Math.round(a.rtt || 0));
    const z = ["Type escape sequence to abort.", `Sending ${anzahl}, 100-byte ICMP Echos to ${ip}, timeout is 2 seconds:`];
    if (o.quelle) z.push(`Packet sent with a source address of ${o.quelle} `);
    for (let i = 0; i < zeichen.length; i += 70) z.push(zeichen.slice(i, i + 70));
    let quote = `Success rate is ${Math.floor(ok.length * 100 / anzahl)} percent (${ok.length}/${anzahl})`;
    if (ok.length) quote += `, round-trip min/avg/max = ${Math.min(...rtt)}/${Math.floor(rtt.reduce((a, b) => a + b, 0) / rtt.length)}/${Math.max(...rtt)} ms`;
    z.push(quote);
    let hinweis = null;
    if (zeichen[0] === "." && ok.length) hinweis = "Das erste Paket ging verloren, weil erst ARP die MAC-Adresse auflösen musste. Beim nächsten Ping steht sie im Cache.";
    else if (!ok.length) hinweis = "„.“ heißt: keine Antwort in 2 Sekunden. „U“ heißt: ein Router meldet „nicht erreichbar“. Wo es hakt, zeigt die Simulation unten Schritt für Schritt.";
    return {ausgabe: z.join("\n"), trace: r.trace || null, hinweis};
  };
  const TR_CODE = {host: "!H", net: "!N", admin: "!A", port: "!P"};
  const TR_GRUND = {ACL_DENY: "!A", FW_DENY: "!A", NO_ROUTE: "!N", HOST_UNREACHABLE: "!H", ARP_NO_REPLY: "!H"};
  C.iosTraceroute = function(s, ziel){
    if (!IP.gueltig(ziel)) return unbekannt(s, ziel);
    const sim = h.sim(); if (!sim || typeof sim.traceroute !== "function") return keineSim();
    const ip = IP.zuText(IP.zuZahl(ziel));
    const r = sim.traceroute(s.netz, s.id, ip, {maxHops: 30}) || {};
    const z = ["Type escape sequence to abort.", `Tracing the route to ${ip}`, "VRF info: (vrf in name/id, vrf out name/id)"];
    for (const hop of r.hops || []) {
      const nr = rechts(hop.nr, 3);
      if (!hop.ip) { z.push(`${nr}  *  *  * `); continue; }
      const sym = hop.grund && hop.grund !== "TTL_EXPIRED" && hop.grund !== "TIMEOUT" && (TR_CODE[hop.code] || TR_GRUND[hop.grund]);
      if (sym) { z.push(`${nr} ${hop.ip} ${sym}  ${sym}  ${sym} `); continue; }
      const rtts = hop.rtts && hop.rtts.length ? hop.rtts.slice(0, 3) : [hop.rtt != null ? hop.rtt : 2 * hop.nr];
      while (rtts.length < 3) rtts.push(rtts[rtts.length - 1]);
      z.push(`${nr} ${hop.ip} ` + rtts.map(t => t == null ? "*" : `${Math.round(t)} msec`).join(" "));
    }
    return {ausgabe: z.join("\n"), trace: r.trace || null,
      hinweis: "Jede Zeile ist ein Router auf dem Weg. „*“ = keine Antwort (TTL-Test ohne Rückmeldung), „!H/!N/!A“ = Host/Netz nicht erreichbar bzw. von einer ACL verboten."};
  };
})();
