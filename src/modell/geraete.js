"use strict";
/* ---------- Modell: Geräte, Ports, Kabel, Konfiguration als reine Daten ----------
   Vertrag: Architektur.md § 4. Kein DOM, keine Uhr. Alles hier ist JSON-sicher. */
const Modell = (() => {
  const TYPEN = ["pc", "server", "switch", "router", "firewall", "internet", "nas", "ap", "notebook"];
  const NAMEN = {pc: "PC", server: "Server", switch: "Switch", router: "Router", firewall: "Firewall", internet: "Internet", nas: "NAS", ap: "AP", notebook: "Notebook"};
  const IOS = {switch: true, router: true, firewall: true};
  /* notebook ist ein Endgerät wie PC/Server/NAS (Adresse, DHCP-Client, Terminal), nur mit Funkkarte.
     ap ist kein HOST: er hat keine eigene Adresse, er brückt (Architektur § 33). */
  const HOST = {pc: true, server: true, nas: true, notebook: true};
  const range = (pre, a, b) => Array.from({length: b - a + 1}, (_, i) => pre + (a + i));
  const PORTS = {
    pc: ["eth0"], server: ["eth0"], nas: ["eth0", "eth1"], notebook: ["wlan0"],
    switch: [...range("Fa0/", 1, 24), "Gi0/1", "Gi0/2"],
    router: ["Gi0/0", "Gi0/1", "Gi0/2"],
    firewall: ["Gi0/0", "Gi0/1", "Gi0/2", "Gi0/3"],
    internet: ["wan0", "wan1", "wan2", "wan3"],
    /* Der AP hat genau eine Kabel- und eine Funkseite (Vertrag § 33.1). */
    ap: ["Gi0/0", "wlan0"],
  };
  /* Dienst → Transport/Port (Server-Seite) */
  const DIENSTPORTS = {
    http: {proto: "tcp", port: 80, name: "Webserver (HTTP)"}, https: {proto: "tcp", port: 443, name: "Webserver (HTTPS)"},
    dns: {proto: "udp", port: 53, name: "DNS-Server"}, dhcp: {proto: "udp", port: 67, name: "DHCP-Server"},
    datei: {proto: "tcp", port: 445, name: "Dateifreigabe (SMB)"}, ssh: {proto: "tcp", port: 22, name: "SSH"},
    druck: {proto: "tcp", port: 9100, name: "Druckdienst (RAW)"},
  };
  const DEFAULT_VLANS = () => ({"1": {name: "default"}});
  /* Betriebssystem (Phase C): Endgeräte Windows oder Linux (Standard: PC Windows, Server/NAS Linux), Rest IOS-ähnlich.
     Gespeichert wird nur eine Abweichung vom Standard (geraet.os), alte Netze brauchen keine Migration. */
  const OS_STANDARD = {pc: "windows", server: "linux", nas: "linux", notebook: "windows"};
  function osVon(g){
    if (!g) return null;
    if (IOS[g.typ]) return "ios";
    if (!HOST[g.typ]) return null;
    return g.os === "linux" || g.os === "windows" ? g.os : OS_STANDARD[g.typ] || "windows";
  }

  function hostIf(){ return {an: true, dhcp: false, ip: "", maske: "", gw: "", dns: "", ip6: [], ip6auto: false, gw6: ""}; }
  function switchPort(){ return {modus: "access", accessVlan: 1, trunkErlaubt: "all", nativeVlan: 1, shutdown: false, beschreibung: "", portSecurity: null}; }
  function routerIf(){ return {ip: "", maske: "", shutdown: true, beschreibung: "", nat: null, aclIn: null, aclOut: null, helper: [], ip6: []}; }
  function subIf(vlan){ return {vlan: vlan == null ? null : +vlan, nativ: false, ip: "", maske: "", shutdown: false, beschreibung: "", nat: null, aclIn: null, aclOut: null, helper: [], ip6: []}; }

  function werkszustand(typ, name){
    const hn = name || NAMEN[typ];
    switch (typ) {
      case "pc": case "server": case "nas": case "notebook": {
        const k = {hostname: hn, if: {}, dienste: {}};
        for (const p of PORTS[typ]) k.if[p] = hostIf();
        if (typ !== "pc" && typ !== "notebook") k.dienste = {
          http: {an: typ === "server"}, https: {an: false},
          dns: {an: false, eintraege: []},
          dhcp: {an: false, pools: []},
          datei: {an: typ === "nas"}, ssh: {an: false}, druck: {an: false},
        };
        /* WLAN-Lite (Architektur § 33.1): Das Notebook kennt eine SSID und eine PSK.
           Die Funkstrecke ist ein Kabel wlan0 ↔ wlan0; Modell.linkOben prüft die Anmeldung. */
        if (typ === "notebook") k.wlan = {ssid: "Firma", psk: "firmen-wlan"};
        return k;
      }
      case "ap": {
        /* AP als Brücke: wlan0 (ungetaggt) ↔ Gi0/0 (Trunk, Tag = VLAN der SSID).
           Werkszustand: zwei SSIDs, wie sie ein Empfangs-AP üblicherweise hat. */
        return {hostname: hn, wlan: {uplink: "Gi0/0", ssids: [
          {name: "Firma", vlan: 10, security: "wpa2-psk", psk: "firmen-wlan"},
          {name: "Gast", vlan: 20, security: "wpa2-psk", psk: "gast-wlan"},
        ]}};
      }
      case "switch": {
        const ports = {}; for (const p of PORTS.switch) ports[p] = switchPort();
        /* snooping: DHCP-Snooping (Architektur § 10.1). Vertraute Ports sind die Richtung zum Server. */
        return {hostname: hn, enableSecret: null, banner: "", ports, svi: {"1": {ip: "", maske: "", shutdown: true, ip6: []}}, defaultGateway: "",
                snooping: {an: false, vertraut: []}};
      }
      case "router": {
        const ifs = {}; for (const p of PORTS.router) ifs[p] = routerIf();
        /* dhcp.an: IOS hat den DHCP-Dienst standardmäßig an – fehlendes `an` gilt als an (alte Spielstände). */
        return {hostname: hn, enableSecret: null, banner: "", if: ifs, routen: [], acls: {}, nat: {statisch: [], dynamisch: []},
                dhcp: {an: true, ausgeschlossen: [], pools: []},
                ipv6: {unicastRouting: false}, ra: {an: false, gueltigSek: 1800}, routen6: [],
                /* OSPFv2 (Architektur § 29.1): fehlend/null = kein OSPF (alte Spielstände bleiben gültig). */
                ospf: null};
      }
      case "firewall": {
        const ifs = {}; for (const p of PORTS.firewall) ifs[p] = {ip: "", maske: "", zone: null, shutdown: false, ip6: []};
        return {hostname: hn, if: ifs, routen: [], regeln: [], nat: {quellNat: [], weiterleitung: []}};
      }
      case "internet": {
        const ifs = {}; for (const p of PORTS.internet) ifs[p] = {ip: "", maske: "", ip6: []};
        return {hostname: "Internet", if: ifs, routen: [], server: [
          {name: "www.beispiel.de", ip: "198.51.100.10", dienste: ["http", "https"]},
          {name: "dns.beispiel.de", ip: "198.51.100.53", dienste: ["dns"]},
        ]};
      }
    }
    throw new Error("Unbekannter Gerätetyp " + typ);
  }

  /* FNV-1a für stabile MACs aus Gerät+Port */
  function hash(s){ let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function alleMacs(netz){ const s = new Set(); for (const g of Object.values(netz.geraete)) for (const m of Object.values(g.hw?.macs || {})) s.add(m); return s; }
  function macsVergeben(netz, g){
    const vergeben = alleMacs(netz); g.hw = {macs: {}};
    for (const p of PORTS[g.typ]) {
      let salz = 0, mac;
      do { mac = IP.macAus(hash(`${g.id}/${p}/${salz++}`)); } while (vergeben.has(mac));
      vergeben.add(mac); g.hw.macs[p] = mac;
    }
  }

  const neu = () => ({v: 1, geraete: {}, kabel: [], zustand: {_uhr: 0}});
  function freieId(netz, typ){
    const kurz = {pc: "pc", server: "srv", switch: "sw", router: "r", firewall: "fw", internet: "inet", nas: "nas", ap: "ap", notebook: "nb"}[typ];
    let i = 1; while (netz.geraete[kurz + i]) i++; return kurz + i;
  }
  function freierName(netz, typ){
    const basis = {pc: "PC", server: "Server", switch: "SW", router: "R", firewall: "FW", internet: "Internet", nas: "NAS", ap: "AP", notebook: "Notebook"}[typ];
    if (typ === "internet") return "Internet";
    const namen = new Set(Object.values(netz.geraete).map(g => g.name));
    let i = 1; while (namen.has(basis + i)) i++; return basis + i;
  }
  /* Gerät anlegen: Modell.geraet(netz, "router", {id:"r1", name:"R1", x:300, y:200}) */
  function geraet(netz, typ, o = {}){
    if (!PORTS[typ]) throw new Error("Unbekannter Gerätetyp " + typ);
    const id = o.id || freieId(netz, typ);
    if (netz.geraete[id]) throw new Error("Gerät existiert schon: " + id);
    const name = o.name || freierName(netz, typ);
    const g = {id, typ, skin: o.skin || null, name, x: o.x ?? 100, y: o.y ?? 100, an: o.an ?? true, hw: null,
               running: werkszustand(typ, name), startup: null, flash: typ === "switch" ? {vlans: DEFAULT_VLANS()} : {}};
    macsVergeben(netz, g);
    netz.geraete[id] = g;
    return g;
  }
  function entfernen(netz, id){
    netz.kabel = netz.kabel.filter(k => k.a.geraet !== id && k.b.geraet !== id);
    delete netz.geraete[id]; delete netz.zustand[id];
  }
  const ports = g => PORTS[g.typ].slice();
  function kabelAn(netz, id, port){
    for (const k of netz.kabel) {
      if (k.a.geraet === id && k.a.port === port) return {kabel: k, gegen: k.b};
      if (k.b.geraet === id && k.b.port === port) return {kabel: k, gegen: k.a};
    }
    return null;
  }
  function freierPort(netz, id, gegenTyp){
    const g = netz.geraete[id]; if (!g) return null;
    let liste = ports(g);
    if (g.typ === "switch" && gegenTyp && !HOST[gegenTyp]) liste = [...liste.filter(p => p.startsWith("Gi")), ...liste.filter(p => !p.startsWith("Gi"))];
    /* Der AP bekommt Funk-Clients an wlan0, Kabel an Gi0/0 – nie umgekehrt. */
    if (g.typ === "ap" && gegenTyp) liste = gegenTyp === "notebook" ? ["wlan0", "Gi0/0"] : ["Gi0/0", "wlan0"];
    return liste.find(p => !kabelAn(netz, id, p)) || null;
  }
  function freieKabelId(netz){ let i = 1; const s = new Set(netz.kabel.map(k => k.id)); while (s.has("k" + i)) i++; return "k" + i; }
  /* verbinden(netz, {geraet:"pc1"}, {geraet:"sw1", port:"Fa0/3"}) */
  function verbinden(netz, a, b){
    const ga = netz.geraete[a.geraet], gb = netz.geraete[b.geraet];
    if (!ga || !gb) return {fehler: "Gerät nicht gefunden."};
    if (ga === gb) return {fehler: "Ein Gerät kann nicht mit sich selbst verbunden werden."};
    const pa = a.port || freierPort(netz, ga.id, gb.typ), pb = b.port || freierPort(netz, gb.id, ga.typ);
    if (!pa) return {fehler: `${ga.name} hat keinen freien Anschluss mehr.`};
    if (!pb) return {fehler: `${gb.name} hat keinen freien Anschluss mehr.`};
    if (!PORTS[ga.typ].includes(pa)) return {fehler: `${ga.name} hat keinen Anschluss ${pa}.`};
    if (!PORTS[gb.typ].includes(pb)) return {fehler: `${gb.name} hat keinen Anschluss ${pb}.`};
    /* Der Funkport wlan0 ist keine Buchse: Er verbindet nur Notebook und Access Point
       (Funkstrecke, Architektur § 33.1). Alles andere wäre ein Kabel in eine Antenne. */
    if ((pa === "wlan0") !== (pb === "wlan0")) return {fehler: "wlan0 ist die Funkstrecke: Nur Notebook und Access Point lassen sich so verbinden."};
    if (pa === "wlan0" && !((ga.typ === "notebook" && gb.typ === "ap") || (ga.typ === "ap" && gb.typ === "notebook")))
      return {fehler: "wlan0 verbindet ein Notebook mit einem Access Point – nicht zwei gleiche Geräte."};
    if (kabelAn(netz, ga.id, pa)) return {fehler: `${ga.name} ${pa} ist schon belegt.`};
    if (kabelAn(netz, gb.id, pb)) return {fehler: `${gb.name} ${pb} ist schon belegt.`};
    const k = {id: freieKabelId(netz), a: {geraet: ga.id, port: pa}, b: {geraet: gb.id, port: pb}};
    if (pa === "wlan0") k.art = "wlan";                    /* Anzeige: gestrichelte Strecke (UI.ebenen) */
    netz.kabel.push(k);
    return k;
  }
  function trennen(netz, kabelId){
    const k = netz.kabel.find(x => x.id === kabelId); if (!k) return false;
    netz.kabel = netz.kabel.filter(x => x !== k);
    macsVergessen(netz, k.a.geraet, k.a.port); macsVergessen(netz, k.b.geraet, k.b.port);
    return true;
  }
  /* Ist der Port administrativ und elektrisch oben (ohne Kabelbetrachtung)? */
  function portAn(netz, id, port){
    const g = netz.geraete[id]; if (!g) return {an: false, grund: "DEVICE_OFF"};
    if (!g.an) return {an: false, grund: "DEVICE_OFF"};
    const k = g.running;
    if (HOST[g.typ]) return k.if[port] && k.if[port].an === false ? {an: false, grund: "PORT_SHUTDOWN"} : {an: true};
    if (g.typ === "switch") {
      if (k.ports[port]?.shutdown) return {an: false, grund: "PORT_SHUTDOWN"};
      if (netz.zustand?.[id]?.errdisabled?.[port]) return {an: false, grund: "PORTSEC_VIOLATION"};
      return {an: true};
    }
    if (g.typ === "router" || g.typ === "firewall") return k.if[port]?.shutdown ? {an: false, grund: "PORT_SHUTDOWN"} : {an: true};
    return {an: true};
  }
  function linkOben(netz, kabel){
    for (const s of [kabel.a, kabel.b]) { const p = portAn(netz, s.geraet, s.port); if (!p.an) return {oben: false, grund: p.grund, seite: s}; }
    const w = wlanAnmeldung(netz, kabel.a, kabel.b);
    if (w) return {oben: false, grund: w.grund, seite: w.seite};
    return {oben: true, grund: null};
  }
  /* WLAN-Anmeldung (Architektur § 33.1): Die Funkstrecke ist ein Kabel notebook.wlan0 ↔ ap.wlan0.
     Geprüft werden SSID und PSK; `open` nimmt jede PSK an. null = nicht betroffen oder angemeldet. */
  function wlanAnmeldung(netz, a, b){
    if (!a || !b || a.port !== "wlan0" || b.port !== "wlan0") return null;
    const ga = netz.geraete[a.geraet], gb = netz.geraete[b.geraet];
    if (!ga || !gb) return null;
    const ap = ga.typ === "ap" ? ga : gb.typ === "ap" ? gb : null;
    const nb = ap === ga ? gb : ga;
    const seite = ap === ga ? b : a;
    if (!ap || nb.typ !== "notebook") return {grund: "WLAN_SSID", seite};
    const w = nb.running.wlan || {};
    const ssid = ((ap.running.wlan && ap.running.wlan.ssids) || []).find(s => s && s.name === w.ssid);
    if (!ssid) return {grund: "WLAN_SSID", seite};
    if (ssid.security === "open") return null;
    if (!ssid.psk || String(w.psk == null ? "" : w.psk) !== String(ssid.psk)) return {grund: "WLAN_AUTH", seite};
    return null;
  }
  /* Portstatus für die Anzeige: "oben" | "unten" | "frei" | "aus" */
  function portStatus(netz, id, port){
    const ka = kabelAn(netz, id, port), pa = portAn(netz, id, port);
    if (!pa.an) return {status: "aus", grund: pa.grund};
    if (!ka) return {status: "frei", grund: "LINK_DOWN"};
    const l = linkOben(netz, ka.kabel);
    return l.oben ? {status: "oben", grund: null} : {status: "unten", grund: l.grund};
  }

  /* Pfade: "if.eth0.gw", "if.Gi0/0.10.ip" (Subinterface), "ports.Fa0/5.accessVlan", "svi.1.ip" */
  function pfad(p){
    if (Array.isArray(p)) return p.slice();
    const s = String(p).split(".");
    if (s[0] === "if" && s.length >= 3 && /\//.test(s[1]) && /^\d+$/.test(s[2])) s.splice(1, 2, s[1] + "." + s[2]);
    return s;
  }
  function lesen(obj, p){ let o = obj; for (const k of pfad(p)) { if (o == null) return undefined; o = o[k]; } return o; }
  /* Konfigurationswert setzen (running). Legt fehlende Subinterfaces an. Räumt Laufzeit auf. */
  function setzen(netz, id, p, wert){
    const g = netz.geraete[id]; if (!g) throw new Error("Gerät nicht gefunden: " + id);
    const s = pfad(p); let o = g.running;
    for (let i = 0; i < s.length - 1; i++) {
      const k = s[i];
      if (o[k] == null) {
        if (s[i-1] === "if" && g.typ === "router" && /\.\d+$/.test(k)) o[k] = subIf(null);
        else if (s[i-1] === "svi") o[k] = {ip: "", maske: "", shutdown: true};
        else o[k] = {};
      }
      o = o[k];
    }
    o[s[s.length - 1]] = tief(wert);
    if (s[0] === "hostname" && IOS[g.typ]) g.name = wert;
    aufraeumen(netz, id, s);
    return g;
  }
  function loeschen(netz, id, p){
    const g = netz.geraete[id]; if (!g) throw new Error("Gerät nicht gefunden: " + id);
    const s = pfad(p); let o = g.running;
    for (let i = 0; i < s.length - 1; i++) { o = o?.[s[i]]; if (o == null) return; }
    if (Array.isArray(o)) o.splice(+s[s.length-1], 1); else delete o[s[s.length - 1]];
    aufraeumen(netz, id, s);
  }
  function laufzeit(netz, id){ return (netz.zustand ||= {_uhr: 0})[id] ||= {}; }
  function macsVergessen(netz, id, port){
    const z = netz.zustand?.[id]; if (!z?.mac) return;
    for (const tab of Object.values(z.mac)) for (const [m, e] of Object.entries(tab)) if (e.port === port) delete tab[m];
  }
  function aufraeumen(netz, id, s){
    const z = laufzeit(netz, id);
    if (s[0] === "if" || s[0] === "svi" || s[0] === "routen") { z.arp = {}; }
    if (s[0] === "if" && (s[2] === "dhcp" || s[2] === "ip" || s[2] === "maske") && z.dhcp) delete z.dhcp[s[1]];
    if (s[0] === "ports" && (s[2] === "shutdown" || s[2] === "modus" || s[2] === "accessVlan")) macsVergessen(netz, id, s[1]);
    if (s[0] === "nat") z.nat = [];
    /* OSPF (Architektur § 29): jede Änderung an OSPF oder an einer beteiligten Schnittstelle
       verwirft die Laufzeit-Nachbarschaft; der nächste Lauf verhandelt neu (deterministisch). */
    if (s[0] === "ospf" || (s[0] === "if" && (s[2] === "ospf" || s[2] === "ip" || s[2] === "maske" || s[2] === "shutdown"))) delete z.ospf;
  }
  function geraetSetzen(netz, id, feld, wert){
    const g = netz.geraete[id];
    if (feld === "an") {
      g.an = !!wert;
      if (!g.an) netz.zustand[id] = {};                         /* Strom aus: Laufzeit weg */
      if (!g.an) for (const k of netz.kabel) { const gg = k.a.geraet === id ? k.b : k.b.geraet === id ? k.a : null; if (gg) macsVergessen(netz, gg.geraet, gg.port); }
    } else if (feld === "name") { g.name = wert; if (IOS[g.typ] || HOST[g.typ]) g.running.hostname = wert; }
    else g[feld] = wert;
  }
  /* VLAN-Datenbank (Switch, flash:vlan.dat) */
  function vlan(netz, id, nr, name){
    const g = netz.geraete[id]; const v = g.flash.vlans ||= DEFAULT_VLANS();
    if (name === null) { if (String(nr) !== "1") delete v[String(nr)]; }
    else v[String(nr)] = {name: name || ("VLAN" + String(nr).padStart(4, "0"))};
  }
  const speichern = g => { g.startup = tief(g.running); };
  function neustart(netz, id){
    const g = netz.geraete[id];
    g.running = g.startup ? tief(g.startup) : werkszustand(g.typ, IOS[g.typ] ? NAMEN[g.typ] : g.name);
    if (IOS[g.typ]) g.name = g.running.hostname;
    netz.zustand[id] = {};
    for (const k of netz.kabel) { const gg = k.a.geraet === id ? k.b : k.b.geraet === id ? k.a : null; if (gg) macsVergessen(netz, gg.geraet, gg.port); }
  }
  /* write erase: startup-config löschen (vlan.dat bleibt!) */
  const startupLoeschen = g => { g.startup = null; };
  const kopie = netz => tief(netz);
  /* SLAAC-Adressen entstehen im Betrieb (Router Advertisement) und sind keine Konfiguration:
     sie zählen beim Vergleich „running = startup“ nicht mit. */
  const ohneDynamik = o => {
    if (!o || typeof o !== "object") return o;
    if (Array.isArray(o)) return o.map(ohneDynamik);
    const r = {};
    for (const [k, v] of Object.entries(o)) {
      if (k === "ip6" && Array.isArray(v)) r[k] = v.filter(a => !a || a.quelle !== "slaac");
      else r[k] = ohneDynamik(v);
    }
    return r;
  };
  const gleich = (a, b) => JSON.stringify(ohneDynamik(a)) === JSON.stringify(ohneDynamik(b));
  const ungespeichert = g => !!g && (IOS[g.typ]) && !gleich(g.running, g.startup ?? werkszustand(g.typ, NAMEN[g.typ]));

  /* Alle konfigurierten L3-Adressen eines Geräts (für Prüfungen und Anzeige) */
  function adressen(g){
    const k = g.running, r = [];
    if (HOST[g.typ]) for (const [p, i] of Object.entries(k.if)) { if (!i.dhcp && i.ip) r.push({port: p, ip: i.ip, maske: i.maske}); }
    if (g.typ === "router" || g.typ === "firewall" || g.typ === "internet") for (const [p, i] of Object.entries(k.if)) { if (i.ip) r.push({port: p, ip: i.ip, maske: i.maske}); }
    if (g.typ === "switch") for (const [v, i] of Object.entries(k.svi || {})) if (i.ip) r.push({port: "Vlan" + v, ip: i.ip, maske: i.maske});
    return r;
  }

  /* Struktur-Invarianten (KRN-06): MAC-Eindeutigkeit, Adress-Syntax auf ALLEN L3-Typen
     (Router/Firewall/Internet/SVI — nicht nur Hosts, KRN-B08), Routen (Syntax, Ausgangs-
     Schnittstelle, Next Hop), VLAN-Verweise (Access/Native/Trunk/SVI) und Kabel (Gerät, Port,
     Doppelbelegung, Selbstverbindung). Nur harte Widersprüche — saubere Netze melden nichts. */
  function invarianten(netz){
    const w = [];
    const add = (code, geraet, feld, text) => w.push({geraet, feld, code, text});
    const macs = {};
    for (const g of Object.values(netz.geraete || {})) {
      for (const [p, m] of Object.entries((g.hw && g.hw.macs) || {})) {
        if (!m) continue;
        const k = String(m).toLowerCase();
        if (macs[k]) {
          add("DUP_MAC", g.id, "hw.macs." + p, `MAC ${m} ist doppelt vergeben (auch ${macs[k].geraet} ${macs[k].port}).`);
          if (!macs[k].gemeldet) { add("DUP_MAC", macs[k].geraet, "hw.macs." + macs[k].port, `MAC ${m} ist doppelt vergeben (auch ${g.id} ${p}).`); macs[k].gemeldet = true; }
        } else macs[k] = {geraet: g.id, port: p};
      }
    }
    const belegt = {};
    for (const kabel of netz.kabel || []) {
      for (const [seite, seiteDaten] of [["a", kabel.a], ["b", kabel.b]]) {
        if (!seiteDaten) { add("KABEL_GERAET", null, "kabel." + kabel.id + "." + seite, `Kabel ${kabel.id} hat keine Seite ${seite}.`); continue; }
        const g = netz.geraete[seiteDaten.geraet];
        if (!g) { add("KABEL_GERAET", null, "kabel." + kabel.id + "." + seite, `Kabel ${kabel.id} zeigt auf unbekanntes Gerät ${seiteDaten.geraet}.`); continue; }
        if (!PORTS[g.typ].includes(seiteDaten.port)) add("KABEL_PORT", g.id, "kabel." + kabel.id + "." + seite, `${g.name} hat keinen Anschluss ${seiteDaten.port} (Kabel ${kabel.id}).`);
        const schluessel = seiteDaten.geraet + "/" + seiteDaten.port;
        if (belegt[schluessel]) add("KABEL_DOPPELT", g.id, "port." + seiteDaten.port, `${g.name} ${seiteDaten.port} ist doppelt verkabelt (Kabel ${belegt[schluessel]} und ${kabel.id}).`);
        belegt[schluessel] = kabel.id;
      }
      if (kabel.a && kabel.b && kabel.a.geraet === kabel.b.geraet) add("KABEL_SELBST", kabel.a.geraet, "kabel." + kabel.id, `Kabel ${kabel.id} verbindet ein Gerät mit sich selbst.`);
    }
    const l3 = (g, feld, i) => {
      if (!i) return;
      if (i.ip && !IP.gueltig(i.ip)) add("IP_SYNTAX", g.id, feld + ".ip", `„${i.ip}“ ist keine gültige IPv4-Adresse.`);
      if (i.maske && !IP.maskeGueltig(i.maske)) add("MASK_SYNTAX", g.id, feld + ".maske", `„${i.maske}“ ist keine gültige Subnetzmaske.`);
      if (i.ip && IP.gueltig(i.ip) && !i.maske) add("MASK_EMPTY", g.id, feld + ".maske", "Ohne Subnetzmaske ist die Adresse unvollständig.");
    };
    for (const g of Object.values(netz.geraete || {})) {
      const k = g.running || {};
      if (g.typ === "router" || g.typ === "firewall" || g.typ === "internet")
        for (const [p, i] of Object.entries(k.if || {})) l3(g, "if." + p, i);
      if (g.typ === "switch")
        for (const [v, i] of Object.entries(k.svi || {})) l3(g, "svi." + v, i);
      if (g.typ === "router" || g.typ === "firewall" || g.typ === "internet") {
        for (const r of k.routen || []) {
          if (!IP.gueltig(r.netz) || !IP.maskeGueltig(r.maske)) add("ROUTE_SYNTAX", g.id, "routen", `Route ${r.netz || "?"}/${r.maske || "?"} hat Netz oder Maske falsch.`);
          if (r.aus && !(r.aus in (k.if || {}))) add("ROUTE_AUS", g.id, "routen", `Route ${r.netz || "?"} zeigt auf die fehlende Schnittstelle ${r.aus}.`);
          if (r.nh != null && r.nh !== "" && !IP.gueltig(r.nh)) add("ROUTE_NH", g.id, "routen", `Route ${r.netz || "?"} hat den ungültigen Next Hop „${r.nh}“.`);
        }
      }
      if (g.typ === "switch") {
        const vlans = (g.flash && g.flash.vlans) || {};
        for (const [p, po] of Object.entries(k.ports || {})) {
          if (po.accessVlan != null && !vlans[String(po.accessVlan)]) add("VLAN_MISSING", g.id, "ports." + p + ".accessVlan", `VLAN ${po.accessVlan} fehlt in der VLAN-Datenbank (${g.name} ${p}).`);
          if (po.nativeVlan != null && !vlans[String(po.nativeVlan)]) add("VLAN_MISSING", g.id, "ports." + p + ".nativeVlan", `VLAN ${po.nativeVlan} fehlt in der VLAN-Datenbank (${g.name} ${p}).`);
          if (Array.isArray(po.trunkErlaubt)) for (const v of po.trunkErlaubt) if (!vlans[String(v)]) add("VLAN_MISSING", g.id, "ports." + p + ".trunkErlaubt", `VLAN ${v} fehlt in der VLAN-Datenbank (Trunk ${p}).`);
        }
        for (const v of Object.keys(k.svi || {})) if (!vlans[String(v)]) add("VLAN_MISSING", g.id, "svi." + v, `Zum SVI ${v} fehlt das VLAN in der Datenbank.`);
      }
    }
    return w;
  }

  /* Live-Prüfung für den Inspektor. Nur Tippfehler und offensichtliche Widersprüche,
     keine Lösungsverrate: „Gateway liegt nicht im eigenen Netz“ sagt ein echter Windows-Dialog auch. */
  function pruefen(netz){
    const w = [], ipsGesehen = {};
    const add = (geraet, feld, code, text) => w.push({geraet, feld, code, text});
    for (const g of Object.values(netz.geraete)) {
      const k = g.running;
      if (HOST[g.typ]) for (const [p, i] of Object.entries(k.if)) {
        if (i.dhcp) continue;
        const f = `if.${p}`;
        if (i.ip && !IP.gueltig(i.ip)) add(g.id, f + ".ip", "IP_SYNTAX", `„${i.ip}“ ist keine gültige IPv4-Adresse (vier Zahlen 0–255, getrennt durch Punkte).`);
        if (i.maske && !IP.maskeGueltig(i.maske)) add(g.id, f + ".maske", "MASK_SYNTAX", `„${i.maske}“ ist keine gültige Subnetzmaske (erst nur Einsen, dann nur Nullen).`);
        if (i.ip && IP.gueltig(i.ip) && !i.maske) add(g.id, f + ".maske", "MASK_EMPTY", "Ohne Subnetzmaske weiß der Rechner nicht, welche Adressen im eigenen Netz liegen.");
        if (IP.gueltig(i.ip) && IP.maskeGueltig(i.maske)) {
          if (IP.istNetzadresse(i.ip, i.maske)) add(g.id, f + ".ip", "IP_IS_NET", `${i.ip} ist die Netzadresse von ${IP.cidr(i.ip, i.maske)} und kein Host.`);
          if (IP.istBroadcast(i.ip, i.maske)) add(g.id, f + ".ip", "IP_IS_BC", `${i.ip} ist die Broadcastadresse von ${IP.cidr(i.ip, i.maske)} und kein Host.`);
          if (i.gw && IP.gueltig(i.gw) && !IP.gleichesNetz(i.ip, i.gw, i.maske)) add(g.id, f + ".gw", "GW_WRONG_SUBNET", `Gateway ${i.gw} liegt nicht im Netz ${IP.cidr(i.ip, i.maske)}.`);
          if (i.gw && i.gw === i.ip) add(g.id, f + ".gw", "GW_SELF", "Das Gateway ist die eigene Adresse. Gemeint ist der Router.");
        }
        if (i.gw && !IP.gueltig(i.gw)) add(g.id, f + ".gw", "IP_SYNTAX", `„${i.gw}“ ist keine gültige Gateway-Adresse.`);
        if (i.dns && !IP.gueltig(i.dns)) add(g.id, f + ".dns", "IP_SYNTAX", `„${i.dns}“ ist keine gültige DNS-Server-Adresse.`);
      }
      for (const a of adressen(g)) if (IP.gueltig(a.ip)) (ipsGesehen[a.ip] ||= []).push({g, a});
    }
    for (const [ip, liste] of Object.entries(ipsGesehen)) if (liste.length > 1)
      for (const {g, a} of liste) {
        /* KRN-B08: Das Feld muss zum Gerätetyp passen; beim Switch hieß es früher fälschlich if.Vlan1.ip. */
        const feld = g.typ === "switch" ? `svi.${String(a.port).replace(/^Vlan/, "")}.ip` : `if.${a.port}.ip`;
        add(g.id, feld, "DUP_IP", `${ip} ist mehrfach vergeben (${liste.map(x => x.g.name).join(", ")}).`);
      }
    w.push(...invarianten(netz));
    return w;
  }

  return {TYPEN, NAMEN, PORTS, DIENSTPORTS, IOS, HOST, OS_STANDARD, osVon, werkszustand, subIf, switchPort, routerIf, hostIf,
          neu, geraet, entfernen, ports, kabelAn, freierPort, verbinden, trennen, portAn, linkOben, wlanAnmeldung, portStatus,
          pfad, lesen, setzen, loeschen, geraetSetzen, vlan, laufzeit, macsVergessen, speichern, neustart, startupLoeschen,
          kopie, gleich, ungespeichert, adressen, pruefen, konfig: g => g.running};
})();
