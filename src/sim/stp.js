"use strict";
/* ---------- Simulation: Spanning Tree und EtherChannel (Architektur § 30) ----------
   PVST+ und Rapid-PVST vereinfacht, pro VLAN; Root-Wahl nach Priorität und MAC, Root-Port,
   Designated-Port, Alternate (blockiert), Zustände Blocking/Listening/Learning/Forwarding mit
   Forward-Delay über die virtuelle Zeit. Kein MST, kein UplinkFast/BackboneFast, kein Loop Guard,
   kein PVST+-Interop mit echter Cisco-Hardware.

   Datenform (Vertrag § 30.1):
     switch.running.stp = {modus:"pvst"|"rapid-pvst", prioritäten:{"1":32768}}
     switch.running.ports[p].stp = {portfast, bpduguard, rootguard, cost, priority}
     switch.running.channels = [{id:"Po1", ports:[...], modus:"active"|"passive"|"on"}]
   Laufzeit (nicht im Spielstand): netz.zustand[id].stp = {sig, rootId, bridgeId, vlans, ports, ...}

   Vereinfachungen, die ehrlich so heißen:
   · Der Startzustand gilt als konvergiert; Zustandswechsel nach einer Topologieänderung laufen
     über Listening/Learning/Forwarding (PVST 2×15 s, RSTP 1 s).
   · Ein BPDU wird je Neuberechnung und Port gesendet, nicht in einem echten 2-s-Takt. Im Frame
     stehen die Timer (Hello 2 s, Max Age 20 s, Forward Delay 15 s).
   · Eine ausgefallene Leitung wird sofort erkannt (Link-Zustand), nicht erst nach Max Age.
   · Root Guard blockiert den Port, über den ein besserer Switch die Wurzel werden würde. */

Sim.stp = (() => {
  const HELLO = 2000, MAX_AGE = 20000, FORWARD_DELAY = 15000, RSTP_DELAY = 1000;
  const PRIO_STD = 32768;
  const KOSTEN_FA = 19, KOSTEN_GI = 4;
  const BPDU_ZIEL = "01:80:c2:00:00:00";

  /* ---------- Konfiguration lesen (fehlende Felder = STP aus, alte Spielstände bleiben gültig) ---------- */
  function stpVon(g){
    const s = g && g.running && g.running.stp;
    if (!s || (s.modus !== "pvst" && s.modus !== "rapid-pvst")) return null;
    return s;
  }
  const aktiv = g => !!stpVon(g);
  const istSwitch = g => !!g && g.typ === "switch";
  const portStp = (g, port) => (g && g.running && g.running.ports && g.running.ports[port] && g.running.ports[port].stp) || {};
  const vlanDa = (g, v) => !!(g.flash && g.flash.vlans && g.flash.vlans[String(v)]);
  const vlanZahl = v => +v || 1;

  function vlanListe(e){
    if (Array.isArray(e)) return e.map(Number);
    const r = [];
    for (const teil of String(e == null ? "all" : e).split(",")) {
      const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(teil); if (!m) continue;
      const a = +m[1], b = m[2] ? +m[2] : a;
      for (let v = a; v <= b && v - a < 4096; v++) r.push(v);
    }
    return r;
  }
  function traegtVlan(g, port, v){
    const pc = g.running.ports && g.running.ports[port]; if (!pc) return false;
    if (pc.modus === "trunk") {
      const e = pc.trunkErlaubt;
      if (e == null || e === "all" || e === "") return true;
      if (e === "none") return false;
      return (Array.isArray(e) ? e.map(Number) : vlanListe(e)).includes(+v);
    }
    return vlanZahl(pc.accessVlan) === +v;
  }

  /* ---------- Bridge-ID: Priorität + VLAN (sys-id-ext), Gleichstand über die MAC ---------- */
  function basisPrio(g, vlan){
    const p = (stpVon(g) && stpVon(g).prioritäten) || {};
    const w = p[String(vlan)];
    return w == null || w === "" ? PRIO_STD : Math.max(0, Math.min(61440, (+w || 0)));
  }
  function bridgesMac(g){
    const m = (g && g.hw && g.hw.macs) || {};
    return String(m.svi || m["Fa0/1"] || m["Gi0/1"] || "00:00:00:00:00:00").toLowerCase();
  }
  function macZahl(mac){
    const h = String(mac || "").replace(/[^0-9a-f]/gi, "").slice(0, 12);
    return h.length === 12 ? parseInt(h, 16) : 0;
  }
  function bridgePrio(g, vlan){ return basisPrio(g, vlan) + vlanZahl(vlan); }
  function bridgeId(g, vlan){ return `${bridgePrio(g, vlan)}.${bridgesMac(g)}`; }
  function bidVergleich(a, b){ return bridgePrio(a.g, a.vlan) - bridgePrio(b.g, b.vlan) || macZahl(bridgesMac(a.g)) - macZahl(bridgesMac(b.g)); }
  function bridgeKleiner(a, b){ return bidVergleich(a, b) < 0; }
  const naeher = (a, b) => a.dist !== b.dist ? a.dist < b.dist : (bridgePrio(a.g, a.vlan) - bridgePrio(b.g, b.vlan) || macZahl(bridgesMac(a.g)) - macZahl(bridgesMac(b.g))) < 0;

  /* ---------- EtherChannel ---------- */
  function kanalVon(g, port){
    const cs = g && g.running && g.running.channels;
    if (!Array.isArray(cs)) return null;
    return cs.find(c => c && Array.isArray(c.ports) && c.ports.includes(port)) || null;
  }
  function logisch(g, port){
    const c = kanalVon(g, port);
    return c ? c.id : port;
  }
  function kanalMitgliederUp(netz, g, c){
    return (c.ports || []).filter(p => Modell.portStatus(netz, g.id, p).status === "oben");
  }
  function kanalUp(netz, g, c){
    if (!c) return false;
    const up = kanalMitgliederUp(netz, g, c);
    if (!up.length) return false;
    if (c.modus === "on") return true;                       /* on erzwingt das Bündel */
    for (const p of up) {
      const k = Modell.kabelAn(netz, g.id, p); if (!k) continue;
      const gg = netz.geraete[k.gegen.geraet]; if (!gg || gg.typ !== "switch") continue;
      const cc = kanalVon(gg, k.gegen.port); if (!cc) continue;
      if (c.modus === "active" && (cc.modus === "active" || cc.modus === "passive")) return true;
      if (c.modus === "passive" && cc.modus === "active") return true;
    }
    return false;
  }
  function kanalZustand(netz, g){
    const cs = (g.running && g.running.channels) || [];
    return cs.map(c => {
      const up = kanalUp(netz, g, c);
      const mit = (c.ports || []).map(p => {
        const st = Modell.portStatus(netz, g.id, p);
        const k = Modell.kabelAn(netz, g.id, p);
        const gg = k ? netz.geraete[k.gegen.geraet] : null;
        const cc = gg && gg.typ === "switch" ? kanalVon(gg, k.gegen.port) : null;
        return {port: p, oben: st.status === "oben", remote: cc ? cc.modus : null,
                status: st.status === "oben" && up ? "P" : st.status === "oben" ? "I" : "D"};
      });
      return {id: c.id, modus: c.modus || "on", up, ports: mit};
    });
  }

  /* ---------- Portkosten und Port-ID ---------- */
  function portKosten(g, lk){
    const c = (g.running.channels || []).find(x => x.id === lk);
    const liste = c ? c.ports : [lk];
    let best = null;
    for (const p of liste) {
      const ps = portStp(g, p);
      const k = ps.cost != null && +ps.cost > 0 ? +ps.cost : (/^Fa/.test(p) ? KOSTEN_FA : KOSTEN_GI);
      if (best == null || k < best) best = k;
    }
    return best == null ? KOSTEN_GI : best;
  }
  function portId(g, lk){
    const c = (g.running.channels || []).find(x => x.id === lk);
    const p = c ? c.ports[0] : lk;
    const prio = (+(portStp(g, p).priority) || 128) & 0xff;
    const idx = Math.max(1, Modell.PORTS.switch.indexOf(p) + 1);
    return `${prio}.${idx}`;
  }

  /* ---------- Signatur: ändert sich Topologie oder Konfiguration, wird neu gerechnet ---------- */
  function signatur(netz){
    const teile = [];
    for (const id of Object.keys(netz.geraete || {}).sort()) {
      const g = netz.geraete[id];
      if (!g || g.typ !== "switch") continue;
      const z = (netz.zustand && netz.zustand[id]) || {};
      const ports = Object.keys(g.running.ports || {}).sort().map(p => {
        const pc = g.running.ports[p] || {};
        return [p, pc.modus, pc.accessVlan, pc.trunkErlaubt, pc.nativeVlan, !!pc.shutdown, pc.stp || null,
                z.errdisabled && z.errdisabled[p] ? 1 : 0];
      });
      teile.push([id, !!g.an, g.running.stp || null, ports,
        (g.running.channels || []).map(c => [c.id, (c.ports || []).slice(), c.modus]),
        Object.keys((g.flash && g.flash.vlans) || {}).sort(), bridgesMac(g)]);
    }
    for (const k of netz.kabel || []) teile.push([k.id, k.a.geraet, k.a.port, k.b.geraet, k.b.port, Modell.linkOben(netz, k).oben ? 1 : 0]);
    return JSON.stringify(teile);
  }

  /* ---------- BPDU Guard (vor der Wahl: ein Switch am Endgeräteport schaltet ihn ab) ---------- */
  function bpduGuardAnwenden(L){
    const netz = L.netz;
    for (const g of Object.values(netz.geraete || {})) {
      if (!istSwitch(g) || !aktiv(g)) continue;
      const z = Sim._z(L, g.id);
      for (const port of Object.keys(g.running.ports || {})) {
        const ps = portStp(g, port);
        if (!ps.portfast || !ps.bpduguard) continue;
        if (z.errdisabled && z.errdisabled[port]) continue;
        const k = Modell.kabelAn(netz, g.id, port); if (!k) continue;
        if (!Modell.linkOben(netz, k.kabel).oben) continue;
        const gg = netz.geraete[k.gegen.geraet];
        if (!gg || gg.typ !== "switch" || !aktiv(gg)) continue;
        z.errdisabled ||= {}; z.errdisabled[port] = true;
        Modell.macsVergessen(netz, g.id, port); Sim._cacheNeu(L);
        Sim._log(L, "verwerfen", g.id, port, null,
          `${g.name} ${port}: BPDU Guard ist auf einem PortFast-Port aktiv und es kommt eine BPDU vom Switch ${gg.name} herein. Der Port wird abgeschaltet (err-disabled).`,
          {grund: "BPDU_GUARD", proto: "STP"});
      }
    }
  }

  /* ---------- Graph je VLAN ---------- */
  function kantenBauen(netz, nodes, vlan){
    const kanten = [], gesehen = new Set();
    for (const k of netz.kabel || []) {
      const ga = netz.geraete[k.a.geraet], gb = netz.geraete[k.b.geraet];
      if (!ga || !gb || ga.typ !== "switch" || gb.typ !== "switch") continue;
      if (!nodes.includes(ga) || !nodes.includes(gb)) continue;
      if (!Modell.linkOben(netz, k).oben) continue;
      if (!traegtVlan(ga, k.a.port, vlan) || !traegtVlan(gb, k.b.port, vlan)) continue;
      const ca = kanalVon(ga, k.a.port), cb = kanalVon(gb, k.b.port);
      if (ca && !kanalUp(netz, ga, ca)) continue;
      if (cb && !kanalUp(netz, gb, cb)) continue;
      const la = ca ? ca.id : k.a.port, lb = cb ? cb.id : k.b.port;
      const key = [ga.id, la, gb.id, lb].sort().join("|");
      if (gesehen.has(key)) continue;                        /* ein Bündel zählt als EIN Link */
      gesehen.add(key);
      kanten.push({a: ga.id, b: gb.id, pa: k.a.port, pb: k.b.port, la, lb,
                   costA: portKosten(ga, la), costB: portKosten(gb, lb), key});
    }
    return kanten;
  }
  function komponenten(nodes, kanten){
    const adj = {};
    for (const g of nodes) adj[g.id] = [];
    for (const e of kanten) { if (adj[e.a] && adj[e.b]) { adj[e.a].push(e); adj[e.b].push(e); } }
    const gesehen = new Set(), comps = [];
    for (const g of nodes) {
      if (gesehen.has(g.id)) continue;
      const stapel = [g.id], liste = [];
      while (stapel.length) {
        const id = stapel.pop(); if (gesehen.has(id)) continue;
        gesehen.add(id); liste.push(id);
        for (const e of adj[id] || []) { const n = e.a === id ? e.b : e.a; if (!gesehen.has(n)) stapel.push(n); }
      }
      comps.push(liste);
    }
    return comps;
  }
  /* Dijkstra vom Wurzel-Switch nach außen. Kosten einer Kante = Kosten des Ports, über den der
     Frame den NEUEN Switch verlässt (Empfangsseite). Gleichstand: kleinere Bridge-ID des Vaters,
     dann kleinere Port-ID. */
  function wahl(netz, comp, kanten, rootId, vlan){
    const gVon = id => netz.geraete[id];
    const dist = {}, vor = {};
    for (const id of comp) { dist[id] = Infinity; vor[id] = null; }
    dist[rootId] = 0;
    const offen = new Set(comp);
    while (offen.size) {
      let u = null;
      for (const id of offen) if (u == null || dist[id] < dist[u]) u = id;
      if (u == null || dist[u] === Infinity) break;
      offen.delete(u);
      for (const e of kanten) {
        let v = null, kosten = 0;
        if (e.a === u && offen.has(e.b)) { v = e.b; kosten = e.costB; }
        else if (e.b === u && offen.has(e.a)) { v = e.a; kosten = e.costA; }
        if (v == null) continue;
        const nd = dist[u] + kosten;
        const alt = vor[v];
        let besser = nd < dist[v];
        if (!besser && nd === dist[v] && alt) {
          const bu = {g: gVon(u), vlan, dist: 0}, bv = {g: gVon(alt.von), vlan, dist: 0};
          if (naeher(bu, bv)) besser = true;
          else if (!naeher(bv, bu)) {
            const neuPort = e.a === u ? e.la : e.lb, altPort = alt.port;
            const rang = x => { const i = Modell.PORTS.switch.indexOf(x); return i < 0 ? 999 : i; };
            if (rang(neuPort) < rang(altPort)) besser = true;
          }
        }
        if (besser) {
          dist[v] = nd;
          vor[v] = {edge: e, von: u, port: e.a === u ? e.la : e.lb, phys: e.a === u ? e.pa : e.pb};
        }
      }
    }
    return {dist, vor};
  }

  function rootguardAuf(netz, g, lk){
    const c = (g.running.channels || []).find(x => x.id === lk);
    const liste = c ? c.ports : [lk];
    return liste.some(p => !!portStp(g, p).rootguard);
  }

  function baueVlan(L, g, vlan, sig, alt, kanten, rollen, rootId, dist, vor, guard){
    const jetzt = L.t;
    const modus = stpVon(g).modus;
    const ports = {};
    const teile = new Map();
    for (const p of Object.keys(g.running.ports || {})) {
      const c = kanalVon(g, p), lk = c ? c.id : p;
      let e = teile.get(lk);
      if (!e) { e = {lk, c, phys: [p]}; teile.set(lk, e); } else e.phys.push(p);
    }
    for (const e of teile.values()) {
      const c = e.c;
      const up = c ? kanalUp(L.netz, g, c) && e.phys.some(p => Modell.portStatus(L.netz, g.id, p).status === "oben")
                   : Modell.portStatus(L.netz, g.id, e.lk).status === "oben";
      const traegt = e.phys.some(p => traegtVlan(g, p, vlan));
      const gesperrt = guard && guard.has(`${g.id}|${e.lk}|${vlan}`);
      let rolle = "disabled", ziel = "disabled", schutz = null;
      if (up && traegt) {
        const r = rollen[e.lk];
        if (gesperrt) { rolle = "alternate"; ziel = "blocking"; schutz = "root"; }
        else if (r) { rolle = r.rolle; ziel = r.ziel; }
        else { rolle = "designated"; ziel = "forwarding"; }   /* Port zu einem Endgerät */
      }
      const altP = alt && alt.vlans && alt.vlans[String(vlan)] && alt.vlans[String(vlan)].ports
        ? alt.vlans[String(vlan)].ports[e.lk] : null;
      const sofort = !alt || !alt.vlans || !alt.vlans[String(vlan)];
      let seit = jetzt;
      if (altP) {
        if (altP.rolle === rolle && altP.ziel === ziel) seit = altP.seit != null ? altP.seit : jetzt;
      }
      const eintrag = {rolle, ziel, seit, sofort: sofort || false,
                       cost: portKosten(g, e.lk), portId: portId(g, e.lk)};
      if (schutz) eintrag.schutz = schutz;
      if (altP && altP.rolle === rolle && altP.ziel === ziel) eintrag.sofort = !!altP.sofort;
      ports[e.lk] = eintrag;
    }
    return {vlan: +vlan, modus, rootId, bridgeId: bridgeId(g, vlan), rootCost: dist[g.id] == null ? 0 : dist[g.id],
            istRoot: rootId === bridgeId(g, vlan), rootPort: vor[g.id] ? vor[g.id].port : null,
            hello: HELLO, maxAge: MAX_AGE, forwardDelay: modus === "rapid-pvst" ? RSTP_DELAY : FORWARD_DELAY, ports};
  }

  function neuRechnen(L, sig){
    const netz = L.netz, jetzt = L.t;
    const switches = Object.values(netz.geraete || {}).filter(g => g.typ === "switch");
    const alt = {};
    for (const g of switches) alt[g.id] = (Sim._z(L, g.id).stp || null);
    const alleVlan = [...new Set(switches.flatMap(g => Object.keys((g.flash && g.flash.vlans) || {}).map(Number)))].sort((a, b) => a - b);
    const ergebnis = {};
    for (const g of switches) ergebnis[g.id] = {};

    for (const vlan of alleVlan) {
      const nodes = switches.filter(g => aktiv(g) && vlanDa(g, vlan));
      if (!nodes.length) continue;
      let kanten = kantenBauen(netz, nodes, vlan);
      /* Root Guard: der Port, über den ein besserer Switch die Wurzel würde, wird blockiert. */
      const guardWeg = new Set(), guardBlockiert = new Set();
      for (let runde = 0; runde < 12; runde++) {
        let geschnitten = false;
        for (const comp of komponenten(nodes, kanten)) {
          const ids = comp.map(id => netz.geraete[id]);
          const root = ids.slice().sort((a, b) => bidVergleich({g: a, vlan}, {g: b, vlan}))[0];
          const {dist, vor} = wahl(netz, comp, kanten, root.id, vlan);
          for (const id of comp) {
            if (id === root.id) continue;
            const v = vor[id]; if (!v) continue;
            const g = netz.geraete[id];
            if (!rootguardAuf(netz, g, v.port)) continue;
            kanten = kanten.filter(e => e !== v.edge);
            geschnitten = true;
            guardBlockiert.add(`${id}|${v.port}|${vlan}`);
            const key = `${id}|${v.port}|${vlan}`;
            if (!guardWeg.has(key) && L) {
              guardWeg.add(key);
              Sim._log(L, "verwerfen", id, v.phys, null,
                `${g.name} ${v.phys}: Root Guard – die BPDU von ${netz.geraete[v.von] ? netz.geraete[v.von].name : v.von} bietet eine bessere Wurzel (${bridgeId(netz.geraete[v.von], vlan)}). Der Port wird blockiert (root-inconsistent), damit dieser Switch nicht die Wurzel übernimmt.`,
                {grund: "STP_ROOT_MISMATCH", proto: "STP"});
            }
            break;
          }
          if (geschnitten) break;
        }
        if (!geschnitten) break;
      }

      const comps = komponenten(nodes, kanten);
      for (const comp of comps) {
        const ids = comp.map(id => netz.geraete[id]);
        const root = ids.slice().sort((a, b) => bidVergleich({g: a, vlan}, {g: b, vlan}))[0];
        const {dist, vor} = wahl(netz, comp, kanten, root.id, vlan);
        const rollen = {};
        const setzeRolle = (id, lk, wert) => { (rollen[id] ||= {})[lk] = wert; };
        for (const e of kanten) {
          if (!comp.includes(e.a) || !comp.includes(e.b)) continue;
          const A = {id: e.a, dist: dist[e.a], g: netz.geraete[e.a], vlan};
          const B = {id: e.b, dist: dist[e.b], g: netz.geraete[e.b], vlan};
          const aNah = naeher(A, B) || (!naeher(B, A) && bridgeKleiner({g: A.g, vlan}, {g: B.g, vlan}));
          const desg = aNah ? "a" : "b";
          if (desg === "a") {
            setzeRolle(e.a, e.la, {rolle: "designated", ziel: "forwarding"});
            const istRootPort = vor[e.b] && vor[e.b].edge === e;
            setzeRolle(e.b, e.lb, istRootPort ? {rolle: "root", ziel: "forwarding"} : {rolle: "alternate", ziel: "blocking"});
          } else {
            setzeRolle(e.b, e.lb, {rolle: "designated", ziel: "forwarding"});
            const istRootPort = vor[e.a] && vor[e.a].edge === e;
            setzeRolle(e.a, e.la, istRootPort ? {rolle: "root", ziel: "forwarding"} : {rolle: "alternate", ziel: "blocking"});
          }
        }
        for (const id of comp) {
          const g = netz.geraete[id];
          ergebnis[id][String(vlan)] = baueVlan(L, g, vlan, sig, alt[id], kanten, rollen[id] || {}, bridgeId(root, vlan), dist, vor, guardBlockiert);
        }
      }
    }

    for (const g of switches) {
      const z = Sim._z(L, g.id);
      if (!aktiv(g)) { delete z.stp; continue; }
      const vlans = ergebnis[g.id] || {};
      const erst = vlans["1"] || Object.values(vlans)[0] || null;
      z.stp = {sig: signatur(netz), modus: stpVon(g).modus, vlans,
               rootId: erst ? erst.rootId : bridgeId(g, 1), bridgeId: erst ? erst.bridgeId : bridgeId(g, 1),
               rootCost: erst ? erst.rootCost : 0, rootPort: erst ? erst.rootPort : null,
               ports: erst ? erst.ports : {}};
    }
    /* Topologieänderung melden: ein Switch, der einen weiterleitenden Port verliert, schickt eine TCN. */
    const tcn = [];
    for (const g of switches) {
      const a = alt[g.id];
      if (!aktiv(g) || !a || !a.vlans) continue;
      for (const v of Object.keys(ergebnis[g.id] || {})) {
        const altV = a.vlans[v], neuV = ergebnis[g.id][v];
        if (!altV || !neuV) continue;
        const verloren = Object.entries(altV.ports).some(([lk, p]) => p.ziel === "forwarding" && (!neuV.ports[lk] || neuV.ports[lk].ziel !== "forwarding"));
        if (verloren) tcn.push({id: g.id, vlan: +v});
      }
    }
    bpduSenden(L, switches);
    tcnSenden(L, tcn);
  }

  function tcnSenden(L, liste){
    if (!L || !liste || !liste.length) return;
    for (const x of liste) {
      const g = L.netz.geraete[x.id]; if (!g || !aktiv(g)) continue;
      const z = Sim._z(L, g.id).stp; if (!z) continue;
      const st = z.vlans[String(x.vlan)]; if (!st || st.istRoot) continue;
      let lk = st.rootPort;
      if (!lk) {
        const e = Object.entries(st.ports).find(([, p]) => p.rolle === "designated" && p.ziel === "forwarding");
        lk = e ? e[0] : null;
      }
      if (!lk) continue;
      const c = (g.running.channels || []).find(y => y.id === lk);
      const phys = c ? (kanalMitgliederUp(L.netz, g, c)[0] || null) : (Modell.portStatus(L.netz, g.id, lk).status === "oben" ? lk : null);
      if (!phys) continue;
      const k = Modell.kabelAn(L.netz, g.id, phys); if (!k) continue;
      const gg = L.netz.geraete[k.gegen.geraet];
      if (!gg || gg.typ !== "switch" || !aktiv(gg)) continue;
      const pc = g.running.ports[phys];
      const f = Sim._frame({
        eth: {src: (g.hw.macs && g.hw.macs[phys]) || bridgesMac(g), dst: BPDU_ZIEL, typ: "STP",
              vlan: pc && pc.modus === "trunk" && x.vlan !== (+pc.nativeVlan || 1) ? x.vlan : null},
        bpdu: {typ: "tcn", rootId: st.rootId, bridgeId: st.bridgeId, cost: st.rootCost,
               portId: (st.ports[lk] || {}).portId || "", timers: {hello: HELLO / 1000, maxAge: MAX_AGE / 1000, forwardDelay: FORWARD_DELAY / 1000}},
      });
      Sim._senden(L, g.id, phys, f, `${g.name} meldet eine Topologieänderung (TCN) an ${gg.name} – ein Port hat den Forwarding-Zustand verloren.`);
    }
  }

  /* ---------- BPDUs: senden (nie als Daten weiterleiten) ---------- */
  function bpduSenden(L, switches){
    if (!L || L.stpBpdu) return;
    L.stpBpdu = true;
    for (const g of switches) {
      if (!aktiv(g)) continue;
      const z = Sim._z(L, g.id).stp; if (!z) continue;
      for (const [vkey, st] of Object.entries(z.vlans)) {
        const vlan = +vkey;
        /* Ein BPDU je Port und VLAN-repräsentativem Durchlauf; Designated-Ports sprechen. */
        const gesendet = new Set();
        for (const [lk, p] of Object.entries(st.ports)) {
          if (p.rolle !== "designated") continue;
          const c = (g.running.channels || []).find(x => x.id === lk);
          const phys = c ? (kanalMitgliederUp(L.netz, g, c)[0] || null) : (Modell.portStatus(L.netz, g.id, lk).status === "oben" ? lk : null);
          if (!phys || gesendet.has(phys)) continue;
          const k = Modell.kabelAn(L.netz, g.id, phys); if (!k) continue;
          const gg = L.netz.geraete[k.gegen.geraet];
          if (!gg || gg.typ !== "switch" || !aktiv(gg)) continue;
          gesendet.add(phys);
          const pc = g.running.ports[phys];
          const typ = z.modus === "rapid-pvst" ? "rstp" : "config";
          const f = Sim._frame({
            eth: {src: (g.hw.macs && g.hw.macs[phys]) || bridgesMac(g), dst: BPDU_ZIEL, typ: "STP",
                  vlan: pc && pc.modus === "trunk" && vlan !== (+pc.nativeVlan || 1) ? vlan : null},
            bpdu: {typ, rootId: st.rootId, bridgeId: st.bridgeId, cost: st.rootCost, portId: p.portId,
                   timers: {hello: HELLO / 1000, maxAge: MAX_AGE / 1000, forwardDelay: (z.modus === "rapid-pvst" ? RSTP_DELAY : FORWARD_DELAY) / 1000}},
          });
          Sim._senden(L, g.id, phys, f,
            `${g.name} sendet eine ${typ === "rstp" ? "RSTP-" : "STP-"}BPDU an ${BPDU_ZIEL}: Wurzel ${st.rootId}, eigene Bridge ${st.bridgeId}, Kosten ${st.rootCost} (VLAN ${vlan}).`);
        }
      }
    }
  }

  /* ---------- Empfang: BPDUs werden nie gelernt oder weitergeleitet ---------- */
  function empfangen(L, g, port, f){
    if (!g || g.typ !== "switch" || !f || !f.bpdu) return false;
    const z = Sim._z(L, g.id);
    const pc = g.running.ports && g.running.ports[port];
    const ps = portStp(g, port);
    if (pc && ps.portfast && ps.bpduguard && !(z.errdisabled && z.errdisabled[port])) {
      z.errdisabled ||= {}; z.errdisabled[port] = true;
      Modell.macsVergessen(L.netz, g.id, port); Sim._cacheNeu(L);
      Sim._log(L, "verwerfen", g.id, port, f,
        `${g.name} ${port}: BPDU Guard – auf dem PortFast-Port kommt eine BPDU an. Der Port wird abgeschaltet (err-disabled).`,
        {grund: "BPDU_GUARD", proto: "STP"});
      return true;
    }
    if (!aktiv(g)) {
      Sim._log(L, "verwerfen", g.id, port, f,
        `${g.name} hat Spanning Tree aus – die BPDU wird nicht ausgewertet und nie als Daten weitergeleitet.`,
        {harmlos: true, proto: "STP"});
      return true;
    }
    const st = z.stp;
    if (ps.rootguard && st && f.bpdu.rootId && rootIdKleiner(f.bpdu.rootId, st.rootId)) {
      Sim._log(L, "verwerfen", g.id, port, f,
        `${g.name} ${port}: Root Guard – die BPDU nennt die bessere Wurzel ${f.bpdu.rootId}. Der Port bleibt blockiert (root-inconsistent).`,
        {grund: "STP_ROOT_MISMATCH", proto: "STP"});
      return true;
    }
    Sim._log(L, "empfangen", g.id, port, f,
      `${g.name} erhält eine BPDU (${f.bpdu.typ}) von ${f.bpdu.bridgeId}; Wurzel ${f.bpdu.rootId}, Kosten ${f.bpdu.cost}. BPDUs werden ausgewertet, nie als Daten weitergeleitet.`,
      {proto: "STP"});
    return true;
  }
  function rootIdKleiner(a, b){
    const pa = /^(\d+)\./, pb = /^(\d+)\./;
    const ma = pa.exec(String(a)), mb = pb.exec(String(b));
    if (!ma || !mb) return false;
    const za = +ma[1], zb = +mb[1];
    if (za !== zb) return za < zb;
    return macZahl(String(a).slice(String(a).indexOf(".") + 1)) < macZahl(String(b).slice(String(b).indexOf(".") + 1));
  }

  /* ---------- Zustand und Durchlass ---------- */
  function effektiv(p, modus, jetzt){
    if (!p) return "disabled";
    if (p.ziel !== "forwarding") return p.ziel;
    if (p.sofort) return "forwarding";
    const dt = Math.max(0, jetzt - (p.seit || 0));
    if (modus === "rapid-pvst") return dt >= RSTP_DELAY ? "forwarding" : "learning";
    if (dt >= 2 * FORWARD_DELAY) return "forwarding";
    if (dt >= FORWARD_DELAY) return "learning";
    return "listening";
  }
  function portZustand(netz, g, lk, vlan){
    const z = (netz.zustand && netz.zustand[g.id] && netz.zustand[g.id].stp) || null;
    if (!z) return null;
    const st = z.vlans[String(vlan)]; if (!st) return null;
    const p = st.ports[lk]; if (!p) return null;
    return effektiv(p, z.modus, +((netz.zustand && netz.zustand._uhr) || 0));
  }
  function einmal(L, key, fn){
    if (!L) return;
    L.stpE ||= new Set();
    if (L.stpE.has(key)) return;
    L.stpE.add(key); fn();
  }
  function darfSenden(L, g, port, vlan){
    if (!aktiv(g)) return true;
    const c = kanalVon(g, port);
    if (c && !kanalUp(L.netz, g, c)) {
      einmal(L, `ec|${g.id}|${c.id}`, () => Sim._log(L, "verwerfen", g.id, port, null,
        `${g.name}: EtherChannel ${c.id} ist nicht aktiv (Modus ${c.modus}, Gegenstelle passt nicht oder kein Port up). Frames werden nicht gesendet.`,
        {grund: "ETHERCHANNEL_DOWN", proto: "STP"}));
      return false;
    }
    const lk = c ? c.id : port;
    const z = Sim._z(L, g.id).stp; if (!z) return true;
    const st = z.vlans[String(vlan)]; if (!st) return true;
    const p = st.ports[lk]; if (!p) return true;
    const zu = effektiv(p, z.modus, L.t);
    if (zu === "forwarding") return true;
    if (p.schutz === "root") {
      einmal(L, `stp-root|${g.id}|${lk}|${vlan}`, () => Sim._log(L, "verwerfen", g.id, port, null,
        `${g.name} ${port} (VLAN ${vlan}): Root Guard hält den Port blockiert (root-inconsistent) – dahinter bietet ein Switch eine bessere Wurzel an. Datenframes werden nicht weitergeleitet.`,
        {grund: "STP_ROOT_MISMATCH", proto: "STP"}));
      return false;
    }
    einmal(L, `stp|${g.id}|${lk}|${vlan}`, () => Sim._log(L, "verwerfen", g.id, port, null,
      `${g.name} ${port} (VLAN ${vlan}): Spanning Tree hält den Port in Zustand ${zu} (Rolle ${p.rolle}). Datenframes werden nicht weitergeleitet, BPDUs schon – so entsteht kein Kreis.`,
      {grund: "STP_BLOCKED", proto: "STP"}));
    return false;
  }
  function darfEmpfangen(L, g, port, vlan){
    if (!aktiv(g)) return true;
    const c = kanalVon(g, port);
    if (c && !kanalUp(L.netz, g, c)) {
      einmal(L, `ec|${g.id}|${c.id}`, () => Sim._log(L, "verwerfen", g.id, port, null,
        `${g.name}: EtherChannel ${c.id} ist nicht aktiv – der Frame wird verworfen.`,
        {grund: "ETHERCHANNEL_DOWN", proto: "STP"}));
      return false;
    }
    const lk = c ? c.id : port;
    const z = Sim._z(L, g.id).stp; if (!z) return true;
    const st = z.vlans[String(vlan)]; if (!st) return true;
    const p = st.ports[lk]; if (!p) return true;
    const zu = effektiv(p, z.modus, L.t);
    if (zu === "forwarding") return true;
    if (p.schutz === "root") {
      einmal(L, `stp-in-root|${g.id}|${lk}|${vlan}`, () => Sim._log(L, "verwerfen", g.id, port, null,
        `${g.name} ${port} (VLAN ${vlan}): Root Guard – der Port ist blockiert (root-inconsistent). Der eingehende Datenframe wird verworfen.`,
        {grund: "STP_ROOT_MISMATCH", proto: "STP"}));
      return false;
    }
    einmal(L, `stp-in|${g.id}|${lk}|${vlan}`, () => Sim._log(L, "verwerfen", g.id, port, null,
      `${g.name} ${port} (VLAN ${vlan}): Der Port ist von Spanning Tree blockiert (${zu}); der eingehende Datenframe wird verworfen.`,
      {grund: "STP_BLOCKED", proto: "STP"}));
    return false;
  }
  function ausgang(L, g, port){
    const c = kanalVon(g, port);
    if (!c) return port;
    if (!kanalUp(L.netz, g, c)) {
      einmal(L, `ec|${g.id}|${c.id}`, () => Sim._log(L, "verwerfen", g.id, port, null,
        `${g.name}: EtherChannel ${c.id} ist nicht aktiv – es gibt keinen sendefähigen Port.`,
        {grund: "ETHERCHANNEL_DOWN", proto: "STP"}));
      return null;
    }
    const up = kanalMitgliederUp(L.netz, g, c);
    if (!up.length) return null;
    return up.includes(port) ? port : up[0];
  }

  /* ---------- Öffentlicher Einstieg ---------- */
  function bereit(L, g){
    if (!L || !istSwitch(g) || !g.running) return null;
    if (!aktiv(g)) {
      const z0 = Sim._z(L, g.id);
      if (z0.stp) delete z0.stp;
      return null;
    }
    const sig0 = signatur(L.netz);
    let z = Sim._z(L, g.id);
    if (z.stp && z.stp.sig === sig0) return z.stp;
    bpduGuardAnwenden(L);
    neuRechnen(L, signatur(L.netz));
    return (Sim._z(L, g.id).stp) || null;
  }
  /* Anzeige/Test: rechnet ohne Datenframe. */
  function lesen(netz, id){
    const g = netz.geraete[id];
    if (!istSwitch(g)) return null;
    return bereit(Sim._lauf(netz, {art: "lesen"}), g);
  }
  function stand(netz, id){
    const g = netz.geraete[id];
    if (!istSwitch(g)) return null;
    const z = (netz.zustand && netz.zustand[id] && netz.zustand[id].stp) || null;
    if (z && z.sig === signatur(netz)) return z;
    return lesen(netz, id);
  }
  const istAus = (netz, g, port) => !!(netz && netz.zustand && netz.zustand[g.id] && netz.zustand[g.id].errdisabled && netz.zustand[g.id].errdisabled[port]);

  return {aktiv, bereit, lesen, stand, signatur, empfangen, darfSenden, darfEmpfangen, ausgang,
          kanalVon, kanalUp, kanalZustand, logisch, portZustand, effektiv, portKosten, portId,
          bridgeId, bridgePrio, basisPrio, bridgesMac, istAus, BPDU_ZIEL,
          HELLO, MAX_AGE, FORWARD_DELAY, RSTP_DELAY, PRIO_STD};
})();
