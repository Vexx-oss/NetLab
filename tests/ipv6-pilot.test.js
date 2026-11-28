"use strict";
/* IPv6-Pilot (Architektur § 28): Adressen, NDP, ICMPv6, Link-Local, Grenzen.
   Bewusst nur ein Link – IPv6-Routing/ACL6/DHCPv6 sind noch nicht gebaut. */
gruppe("IPv6-Pilot", () => {
  function netzMit6(){
    const n = DATEN.beispiele.salon();
    Modell.setzen(n, "kasse", "if.eth0.ip6", [{adresse: "2001:db8:1::10", praefix: 64}]);
    Modell.setzen(n, "drucker", "if.eth0.ip6", [{adresse: "2001:db8:1::20", praefix: 64}]);
    return n;
  }

  pruefe("Link-Local entsteht aus der MAC (EUI-64) und wird angezeigt", () => {
    const n = netzMit6();
    const a = Sim.ipv6.adressen(n.geraete.drucker);
    const ll = a.find(x => x.art === "link-local");
    const g = a.find(x => x.art === "global");
    erwarte.wahr(!!ll && !!g, "Link-Local und global vorhanden");
    erwarte.wahr(IP6.linkLocal(ll.adresse), ll.adresse);
    erwarte.gleich(g.adresse, "2001:db8:1::20");
    erwarte.gleich(g.praefix, 64);
  });

  pruefe("Ping6 über NDP: NS → NA → Echo Request → Echo Reply", () => {
    const n = netzMit6();
    const r = Sim.ping6(n, "kasse", "2001:db8:1::20");
    erwarte.wahr(r.ok, r.text);
    erwarte.gleich(r.grund, null);
    erwarte.enthaelt(r.text, "Echo Reply");
    const protos = r.trace.ereignisse.map(e => e.proto);
    erwarte.wahr(protos.includes("NDP"), "NDP im Trace");
    erwarte.wahr(protos.includes("ICMPv6"), "ICMPv6 im Trace");
    const ns = r.trace.ereignisse.find(e => e.frame && e.frame.ndp && e.frame.ndp.typ === "ns");
    const na = r.trace.ereignisse.find(e => e.frame && e.frame.ndp && e.frame.ndp.typ === "na");
    erwarte.wahr(!!ns && !!na, "NS und NA kommen vor");
    const req = r.trace.ereignisse.find(e => e.frame && e.frame.icmp6 && e.frame.icmp6.typ === 128);
    const rep = r.trace.ereignisse.find(e => e.frame && e.frame.icmp6 && e.frame.icmp6.typ === 129);
    erwarte.wahr(!!req && !!rep, "Echo Request und Reply kommen vor");
    erwarte.gleich(Object.keys(req.frame), ["eth", "arp", "ip", "icmp", "udp", "tcp", "app", "ip6", "icmp6"]);
  });

  pruefe("Ping6 auf die Link-Local-Adresse des Nachbarn", () => {
    const n = netzMit6();
    const ll = Sim.ipv6.adressen(n.geraete.drucker).find(x => x.art === "link-local");
    const r = Sim.ping6(n, "kasse", ll.adresse);
    erwarte.wahr(r.ok, r.text);
    erwarte.gleich(r.grund, null);
  });

  pruefe("Ohne aktive Schnittstelle: NO_IP6", () => {
    const n = DATEN.beispiele.salon();
    Modell.trennen(n, Modell.kabelAn(n, "kasse", "eth0").kabel.id);
    const r = Sim.ping6(n, "kasse", "2001:db8:1::20");
    erwarte.falsch(r.ok);
    erwarte.gleich(r.grund, "NO_IP6");
  });

  pruefe("Nur Link-Local, Ziel im globalen Netz: NO_IP6_ROUTE", () => {
    const n = DATEN.beispiele.salon();
    const r = Sim.ping6(n, "kasse", "2001:db8:1::20");
    erwarte.falsch(r.ok);
    erwarte.gleich(r.grund, "NO_IP6_ROUTE");
  });

  pruefe("Niemand hat die Adresse: NDP_NO_REPLY", () => {
    const n = netzMit6();
    const r = Sim.ping6(n, "kasse", "2001:db8:1::99");
    erwarte.falsch(r.ok);
    erwarte.gleich(r.grund, "NDP_NO_REPLY");
    erwarte.wahr(r.trace.ereignisse.some(e => e.grund === "NDP_NO_REPLY"));
  });

  pruefe("Fremdes Präfix: NO_IP6_ROUTE (Routing ist im Piloten nicht gebaut)", () => {
    const n = netzMit6();
    const r = Sim.ping6(n, "kasse", "2001:db8:2::20");
    erwarte.falsch(r.ok);
    erwarte.gleich(r.grund, "NO_IP6_ROUTE");
  });

  pruefe("IPv4 bleibt unverändert: Frame-Schlüssel und Ping", () => {
    const n = netzMit6();
    const r = Sim.ping(n, "kasse", "192.168.1.20");
    erwarte.wahr(r.ok, r.text);
    for (const e of r.trace.ereignisse) if (e.frame) {
      erwarte.gleich(Object.keys(e.frame), ["eth", "arp", "ip", "icmp", "udp", "tcp", "app"]);
    }
  });
});
