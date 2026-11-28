"use strict";
/* ---------- Injektoren-Matrix (2.1 S7 · WIS-04, Architektur § 17.5) ----------
   Zusicherungen:
     (a) Jede SIMULIERBARE Fertigkeit hat mindestens drei Injektor-Zuordnungen. IPv6 und WLAN werden
         inhaltlich geübt, nicht paketweise simuliert – für sie gibt es bewusst keinen Injektor (§17.1);
         die Ausnahmen sind namentlich geführt und dürfen keine Zuordnung haben.
         lab.stp ist eine dritte, BENANNTE Ausnahme: Das Modell kennt kein Spanning Tree
         (src/sim/switch.js:5); ehrlich sind nur zwei Fälle – die Doppelverkabelung mit echtem
         Broadcast-Sturm (stp-doppelkabel, STP ist standardmäßig aus) und der BPDU-Guard-Endzustand (STP ist seit 4.0 gebaut)
         markierter Portabschaltung. Die beiden früher zusätzlich gelisteten L3-Routing-Schleifen
         (schleife, route-kreis-ttl) sind KEINE STP-Fälle und zählen deshalb nicht mehr.
     (b) Kein Injektor ist ein Duplikat eines anderen: Die Wirkung wird gemessen, nicht beschrieben.
         Fingerabdruck = Diff zwischen gesundem und gebautem Netz (Spiel.plan.diff) über Vorlage und
         Seed. Zwei Namen mit demselben Abdruck sind derselbe Fehler – das war der Befund an
         stp-doppelkabel/stp-rootfalsch (WIS-04, beides Doppelverkabelung) und ist jetzt rot.
     (c) Die zehn S7-Injektoren brechen das Startnetz wirklich (Grund aus ihrer gruende-Liste) und ihre
         Lösung heilt jedes Netz-Ziel. Gemessen über den echten Weg
         (Spiel.ticketBauen → Sim.pruefeZiel → Spiel.loesungAnwenden), nicht über die Beschreibung.
   Kein neuer Sim-Grund, keine Änderung an src/sim/ – alle Gründe stehen in Sim.GRUENDE. */
gruppe("Injektoren: Matrix S7", () => {
  /* Zwei namentliche Ausnahmen ohne jeden Injektor (§ 17.1: kein Paket-/Funk-Modell). */
  const AUSNAHME_KEIN = { "lab.ipv6": "§17.1: kein Paket-Sim-Modell" };
  /* Eine benannte Ausnahme von der Drei-Zuordnungen-Regel: ehrlich sind nur zwei L2-Fälle. */
  const AUSNAHME_DRITTE = {
    "lab.stp": "STP ist seit 4.0 gebaut, aber per Standard aus (der Sturm bleibt sichtbar). Die Doppelverkabelung zeigt den STORM, der BPDU-Guard-Fall den Endzustand; L3-Routing-Schleifen zählen nicht als STP.",
  };
  const zuordnung = () => {
    const z = {};
    for (const inj of Object.values(Spiel.INJEKTOREN || {})) for (const s of inj.skills || []) z[s] = (z[s] || 0) + 1;
    return z;
  };

  pruefe("S7: jede simulierbare Fertigkeit hat >=3 Injektor-Zuordnungen (ipv6 ohne, lab.stp benannt)", () => {
    const z = zuordnung();
    const zuWenig = DATEN.skills.map(s => s.id)
      .filter(id => !AUSNAHME_KEIN[id] && !AUSNAHME_DRITTE[id] && (z[id] || 0) < 3)
      .map(id => id + " (" + (z[id] || 0) + ")");
    erwarte.gleich(zuWenig, [], "Fertigkeiten mit weniger als drei Injektor-Zuordnungen");
    for (const id of Object.keys(AUSNAHME_KEIN)) erwarte.gleich(z[id] || 0, 0, id + " ist namentliche Ausnahme und hat keinen Injektor");
    erwarte.wahr(Object.values(AUSNAHME_DRITTE).every(g => String(g).trim().length > 20), "Ausnahme lab.stp ist begründet");
    erwarte.gleich(Object.keys(Spiel.INJEKTOREN).length, 58, "58 Injektoren (55 + 3 WLAN-Lite aus 4.1)");
  });

  pruefe("S7/WIS-04: lab.stp hat genau zwei ehrliche L2-Fälle und keine falsch zugeordneten L3-Schleifen", () => {
    const stp = Object.values(Spiel.INJEKTOREN).filter(i => (i.skills || []).includes("lab.stp")).map(i => i.name).sort();
    erwarte.gleich(stp, ["stp-doppelkabel", "stp-rootfalsch"], "lab.stp-Injektoren");
    const erklaerung = String((Spiel.INJEKTOREN["stp-rootfalsch"] || {}).erklaerung || "");
    erwarte.passt(erklaerung, /BPDU Guard/i, "stp-rootfalsch erklärt den BPDU-Guard-Fall");
    erwarte.passt(erklaerung, /Endzustand|abgeschaltet/i, "und markiert ihn als Endzustand (STP/BPDU Guard sind seit 4.0 gebaut)");
    for (const l3 of ["schleife", "route-kreis-ttl"]) {
      const inj = Spiel.INJEKTOREN[l3] || {};
      erwarte.falsch((inj.skills || []).includes("lab.stp"), l3 + " ist eine Routing-Schleife und nennt lab.stp nicht mehr");
    }
  });

  /* (b) Duplikat-Probe: Wirkung als Diff gesund → kaputt, über Vorlage und Seed. */
  const wirkung = () => {
    const abdruecke = new Map();
    for (const inj of Object.values(Spiel.INJEKTOREN)) {
      const sigs = [];
      for (const vorlage of inj.vorlagen || []) {
        for (const seed of [1, 2]) {
          let def = null;
          try {
            def = Spiel.ticketBauen({id: "matrix-wirkung-" + inj.name + "-" + vorlage + "-" + seed, vorlage,
              vSeed: seed * 101, injektoren: [{name: inj.name, wahl: seed}], stufe: "E"});
          } catch (e) { continue; }
          if (!def || !(def.injektoren || []).includes(inj.name)) continue;
          const gesund = Spiel.vorlagen[vorlage].bauen(Zufall(seed * 101), {}).netz;
          const kaputt = def.netz(Zufall(1));
          sigs.push(JSON.stringify(Spiel.plan.diff(gesund, kaputt)));
        }
      }
      if (sigs.length) abdruecke.set(inj.name, JSON.stringify(sigs.slice().sort()));
    }
    return abdruecke;
  };

  pruefe("WIS-04: kein Injektor ist ein Duplikat eines anderen (Wirkungs-Fingerabdruck)", () => {
    const abdruecke = wirkung();
    erwarte.wahr(abdruecke.size >= 50, "genug Injektoren gemessen: " + abdruecke.size);
    const gruppen = new Map();
    for (const [name, sig] of abdruecke) {
      if (!gruppen.has(sig)) gruppen.set(sig, []);
      gruppen.get(sig).push(name);
    }
    const doppelt = [...gruppen.values()].filter(g => g.length > 1).map(g => g.sort()).sort();
    if (doppelt.length) console.log("Injektoren-Matrix · gleiche Wirkung: " + JSON.stringify(doppelt));
    erwarte.gleich(doppelt, [], "Injektor-Paare mit identischer Wirkung");
  });

  /* Die zehn neuen Fälle mit dem GEMESSENEN Grund (Messskript analysis/NetLab/drafts/s7/messung.js). */
  const NEU = [
    {name: "subif-aus", vorlagen: ["praxis"], grund: "PORT_SHUTDOWN"},
    {name: "datei-dienst-aus", vorlagen: ["buero", "praxis"], grund: "SERVICE_OFF"},
    {name: "dhcp-gateway-falsch", vorlagen: ["buero"], grund: "GW_WRONG_SUBNET"},
    {name: "fw-zone-falsch", vorlagen: ["dmz"], grund: "FW_DENY"},
    {name: "nat-acl-zu-klein", vorlagen: ["lan", "buero", "praxis"], grund: "NAT_MISSING"},
    {name: "portsec-max-falsch", vorlagen: ["lan", "praxis", "standorte"], grund: "PORTSEC_VIOLATION"},
    {name: "route-kreis-ttl", vorlagen: ["standorte"], grund: "ARP_NO_REPLY"},
    {name: "helper-falsch", vorlagen: ["buero"], grund: "DHCP_NO_OFFER"},
    {name: "nas-rechte-falsch", vorlagen: ["standorte"], grund: "SERVICE_OFF"},
    /* WIS-04: stp-rootfalsch war die zweite Doppelverkabelung. Er ist jetzt der ehrliche
       BPDU-Guard-Endzustand: Das Modell schaltet den Port ab (PORT_SHUTDOWN), die Erklärung
       sagt ausdrücklich, dass STP/BPDU Guard seit 4.0 gebaut sind und dieser Fall den Endzustand zeigt. */
    {name: "stp-rootfalsch", vorlagen: ["standorte"], grund: "PORT_SHUTDOWN"},
  ];

  for (const f of NEU) {
    pruefe("S7-Injektor " + f.name + ": bricht wirklich (" + f.grund + ") und die Lösung heilt", () => {
      const inj = Spiel.INJEKTOREN[f.name];
      erwarte.wahr(!!inj, f.name + " ist nicht angemeldet");
      erwarte.wahr((inj.gruende || []).includes(f.grund), f.name + ": " + f.grund + " steht nicht in gruende");
      let gebaut = 0;
      for (const vorlage of f.vorlagen) for (const seed of [1, 2, 3]) {
        const wo = f.name + "/" + vorlage + "/Seed " + seed;
        const def = Spiel.ticketBauen({id: "matrix-" + f.name + "-" + vorlage + "-" + seed, vorlage,
          vSeed: seed * 101, injektoren: [{name: f.name, wahl: seed}], stufe: "E"});
        erwarte.wahr(!!def, wo + ": kein Ticket gebaut");
        if (!def) continue;
        const erwartet = def.ziele.filter(z => z.erwartet);
        erwarte.wahr(erwartet.length >= 1, wo + ": kein gebrochenes Ziel");
        if (erwartet.length) {
          const start = def.netz(Zufall(1));
          const r = Sim.pruefeZiel(start, erwartet[0]);
          erwarte.falsch(r.ok, wo + ": Startnetz bricht das erste Ziel nicht");
          erwarte.gleich(r.grund, f.grund, wo + ": gemessener Grund");
        }
        const heil = def.netz(Zufall(1));
        Spiel.loesungAnwenden(heil, def.loesung);
        const offen = def.ziele.filter(z => !Spiel.istArbeitsziel(z)).filter(z => { try { return !Sim.pruefeZiel(heil, z).ok; } catch (e) { return true; } }).map(z => z.text);
        erwarte.gleich(offen, [], wo + ": Lösung heilt nicht");
        gebaut++;
      }
      erwarte.gleich(gebaut, f.vorlagen.length * 3, f.name + ": geprüfte Fälle");
    });
  }

  /* ---------- WIS-05 (W3, 31.10.2026): drei Grundcodes ohne Injektor ----------
     Befund inhalt-wiki F-04 (P1): NATIVE_MISMATCH, DHCP_LEASE_EXPIRED und DHCP_SNOOPING_BLOCKED
     standen in Wiki/Lehrtext, wurden aber nie als Fehler vorgeführt. Geprüft wird deshalb die
     Vollständigkeit der Grundcode-Deckung: Jeder Sim-Grund ist entweder über einen Injektor
     erreichbar ODER hier namentlich begründet. Falsifizierbar in beide Richtungen: ein neuer
     Sim-Grund ohne Eintrag = rot; ein Injektor, der einen der Ausnahmen-Gründe übernimmt = rot
     (Ausnahme veraltet); eine Ausnahme ohne echten Sim-Grund = rot. Die 55 alten Injektoren bleiben, 4.1 ergänzt drei WLAN-Fälle. */
  const AUSNAHME_GRUNDCODE = {
    "NATIVE_MISMATCH": "SIM-02: Der Grund wird als WARNUNG geloggt (src/sim/switch.js, warnung:true) und ist per Vertrag § 5.2 keine Ursache – er bricht kein Ziel. Ein Injektor darauf wäre ein Schein-Fall.",
    "DHCP_LEASE_EXPIRED": "Der Lease-Ablauf ist eine Zeitfolge (Sim.vergehen); das Handticket buero-sicherheit-5 zeigt ihn bereits. Ein Injektor müsste Zeit im Injektor steuern und würde die 55-Injektor-Zusage samt W4-Dex/Fehlerdex-Tests verändern – als namentliche Ausnahme geführt.",
    "DHCP_SNOOPING_BLOCKED": "Der Grund erscheint im Trace der Snooping-Diagnose (src/sim/switch.js als verwerfendes Ereignis), als Zielgrund meldet die Simulation aber DHCP_NO_OFFER – ein Injektor mit diesem Grund als erstem Zielgrund wäre ein Schein-Fall.",
    "IPV6_DISABLED": "IPv6-Pilot (§ 28.4): Der Grund gehört zum IPv6-Stapel und wird erst mit dem IPv6-Handticket/Injektor belegt; im Piloten gibt es noch keinen Injektor.",
    "NO_IP6": "IPv6-Pilot (§ 28.4): Adressierung wird im Piloten über den eigenen IPv6-Test geprüft; ein Handticket folgt mit der IPv6-Welle.",
    "NDP_NO_REPLY": "IPv6-Pilot (§ 28.4): Der Nachbar-Ausfall wird im IPv6-Pilot-Test ausgelöst; ein Injektor folgt mit der IPv6-Welle.",
    "RA_MISSING": "IPv6-Pilot (§ 28.4): Router Advertisement ist im Piloten nur als Grund vorgesehen; SLAAC/RA-Injektor folgt mit der IPv6-Welle.",
    "NO_IP6_ROUTE": "IPv6-Pilot (§ 28.4): IPv6-Routing ist im Piloten ausdrücklich nicht gebaut; der Grund wird im Pilot-Test geprüft, ein Injektor folgt mit dem Routing-Nachtrag.",
    "OSPF_NEIGHBOR_DOWN": "OSPF (§ 29): Der Grund wird mit der OSPF-Welle eingeführt; Injektoren und Handtickets folgen im selben Squad, bis dahin als Ausnahme geführt.",
    "OSPF_AREA_MISMATCH": "OSPF (§ 29): Area-Mismatch wird in der OSPF-Welle mit Handticket und Injektor belegt; bis dahin als Ausnahme geführt.",
    "OSPF_MTU_MISMATCH": "OSPF (§ 29): MTU-Mismatch wird in der OSPF-Welle mit Handticket belegt; bis dahin als Ausnahme geführt.",
    "OSPF_PASSIVE": "OSPF (§ 29): passive-interface wird in der OSPF-Welle mit Handticket belegt; bis dahin als Ausnahme geführt.",
    "STP_BLOCKED": "Spanning Tree (§ 30): Der blockierte Port wird in der STP-Welle mit Handticket und Injektor belegt; bis dahin als Ausnahme geführt.",
    "STP_ROOT_MISMATCH": "Spanning Tree (§ 30): Die falsche Root Bridge wird in der STP-Welle mit Handticket belegt; bis dahin als Ausnahme geführt.",
    "BPDU_GUARD": "Spanning Tree (§ 30): BPDU Guard wird in der STP-Welle mit Handticket belegt; bis dahin als Ausnahme geführt.",
    "ETHERCHANNEL_DOWN": "EtherChannel (§ 30): Der nicht aktive Bund wird in der STP-Welle mit Handticket belegt; bis dahin als Ausnahme geführt.",
    "WLAN_VLAN": "WLAN-Lite (§ 33): Der Grund entsteht im AP-Uplink, aber kein Injektor bricht ihn als erstes Ziel (die WLAN-Injektoren decken PSK, SSID und die fehlende Gäste-ACL). Als namentliche Ausnahme geführt."
  };

  pruefe("WIS-05: Grundcodes ohne Injektor sind namentlich begründet – neue Lücke wird rot", () => {
    const fs = require("fs"), path = require("path");
    const codes = Object.keys(Sim.GRUENDE || {});
    const genutzt = new Set(Object.values(Spiel.INJEKTOREN).flatMap(i => i.gruende || []));
    const ohne = codes.filter(c => !genutzt.has(c)).sort();
    erwarte.gleich(ohne, Object.keys(AUSNAHME_GRUNDCODE).sort(), "Grundcodes ohne Injektor");
    const f = [];
    for (const [code, grund] of Object.entries(AUSNAHME_GRUNDCODE)) {
      if (!Sim.GRUENDE[code]) f.push(code + ": ist kein Sim-Grund (Eintrag veraltet)");
      if (String(grund).trim().length < 40) f.push(code + ": Begründung fehlt/zu knapp");
      if (genutzt.has(code)) f.push(code + ": inzwischen von einem Injektor belegt – Ausnahme entfernen");
    }
    erwarte.gleich(f, []);
    erwarte.gleich(codes.length, 50, "Sim.GRUENDE: 34 alte + 5 IPv6 + 8 OSPF/STP + 3 WLAN (§ 28–30, § 33)");
    /* Der Kern der NATIVE-MISMATCH-Ausnahme wird an der Quelle belegt, nicht behauptet. */
    const quelleSwitch = fs.readFileSync(path.join(__dirname, "..", "src", "sim", "switch.js"), "utf8");
    erwarte.passt(quelleSwitch, /NATIVE_MISMATCH[^\n]*warnung:\s*true/, "NATIVE_MISMATCH wird als Warnung geloggt (SIM-02)");
    erwarte.gleich(Object.keys(Spiel.INJEKTOREN).length, 58, "WIS-05 bläht die Injektoren nicht auf (58)");
  });
});
