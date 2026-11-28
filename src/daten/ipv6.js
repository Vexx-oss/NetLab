"use strict";
/* ---------- IPv6-Routing und SLAAC: zwei Handtickets (Architektur § 34.3) ----------
   ipv6-02: Eine statische IPv6-Route fehlt – die Filiale ist per IPv6 nicht erreichbar.
   ipv6-03: Der Router bewirbt sein Präfix nicht – der Host bleibt ohne globale Adresse (SLAAC).
   Beide bauen auf der Standort-Vorlage (zwei Router, eine Transferstrecke) und ergänzen
   IPv6-Adressen im `umbau`. Kein Injektor: der Fehler steckt in der IPv6-Konfiguration selbst;
   die Ziele prüft die echte Simulation über `proto: "icmp6"` (Sim.ping6). */
(() => {
  const T = DATEN.ticketSpec;

  /* Adressplan, deterministisch aus dem Seed der Vorlage (rollen.a = 10…210). */
  function plan(r){
    const b = `2001:db8:${r.a}`;
    return {n1: `${b}:1::`, n2: `${b}:2::`, tr: `${b}:12::`};
  }
  function adressen(n, r, o = {}){
    const p = plan(r);
    const set6 = (id, port, adresse) => {
      Modell.setzen(n, id, `if.${port}.ip6`, [{adresse, praefix: 64}]);
      Modell.setzen(n, id, `if.${port}.shutdown`, false);
    };
    set6("r1", "Gi0/0", p.n1 + "1"); set6("r2", "Gi0/0", p.n2 + "1");
    set6("r1", "Gi0/1", p.tr + "1"); set6("r2", "Gi0/1", p.tr + "2");
    Modell.setzen(n, "r1", "ipv6.unicastRouting", true);
    Modell.setzen(n, "r2", "ipv6.unicastRouting", true);
    if (o.hosts) {
      Modell.setzen(n, "verkauf", "if.eth0.ip6", [{adresse: p.n1 + "21", praefix: 64}]);
      Modell.setzen(n, "verkauf", "if.eth0.gw6", p.n1 + "1");
      Modell.setzen(n, "werkstatt", "if.eth0.ip6", [{adresse: p.n2 + "21", praefix: 64}]);
      Modell.setzen(n, "werkstatt", "if.eth0.gw6", p.n2 + "1");
    }
    if (o.srv) Modell.setzen(n, "srv", "if.eth0.ip6", [{adresse: p.n1 + "10", praefix: 64}]);
    if (o.slaacHost) {
      Modell.setzen(n, "verkauf", "if.eth0.ip6", []);
      Modell.setzen(n, "verkauf", "if.eth0.ip6auto", true);
    }
    /* Rückweg der Filiale steht immer; der Hinweg fehlt im Fehlerfall. */
    Modell.setzen(n, "r2", "routen6", [{netz: p.n1 + "0", praefix: 64, nh: p.tr + "1", aus: null, ad: 1}]);
    if (o.routeHin) Modell.setzen(n, "r1", "routen6", [{netz: p.n2 + "0", praefix: 64, nh: p.tr + "2", aus: null, ad: 1}]);
    if (o.ra) Modell.setzen(n, "r1", "ra.an", true);
    return p;
  }

  /* ===== ipv6-02 (AP1, Karriere 6): fehlende statische IPv6-Route ===== */
  DATEN.tickets.push(T({
    id: "ipv6-02", reihe: 16, kunde: "autohaus", karriere: 6, stufe: "AP1", vorlage: "standorte", vSeed: 87, minuten: 9,
    injektoren: [], skills: ["lab.ipv6", "lab.route"],
    umbau(n, r){ adressen(n, r, {hosts: true, routeHin: false}); },
    zieleFn(n, r){ return [{typ: "erreichbar", von: "verkauf", nach: plan(r).n2 + "21", proto: "icmp6",
      text: "Die Werkstatt erreicht den Server der Zentrale über IPv6"}]; },
    loesungFn(n, r){
      const p = plan(r);
      return [{geraet: "r1", setzen: {routen6: [{netz: p.n2 + "0", praefix: 64, nh: p.tr + "2", aus: null, ad: 1}]},
        text: `R-Zentrale: statische IPv6-Route zu ${p.n2}0/64 über ${p.tr}2 eintragen (ipv6 route).`}];
    },
    hilfen: {frage: ["IPv4 läuft zwischen den Standorten, IPv6 nicht. Was fehlt im Router der Zentrale für das IPv6-Netz der Filiale?"],
      bereich: [{geraet: "r1"}, {geraet: "r2"}, {geraet: "verkauf"}],
      konkret: ["`show ipv6 route` auf R-Zentrale zeigt kein Zielnetz der Filiale. Die Route muss auf den Next Hop der Transferstrecke zeigen."]},
    titel: "IPv6 zwischen Zentrale und Filiale ausgefallen",
    briefing: "Hallo,\nwir haben IPv6 auf beiden Standorten eingerichtet. Aus der Filiale erreichen wir die Zentrale, umgekehrt aber nicht. Bitte heute klären.\n\nK. Wagner, Autohaus Wagner",
    symptom: "Guten Tag, seit der Umstellung auf IPv6 erreichen wir aus der Zentrale die Werkstatt in der Filiale nicht mehr. Die IPv4-Adressen funktionieren weiter, und in der Filiale selbst kommt man auf den Server. Unsere Techniker sagen, auf den Rechnern sei alles richtig eingetragen. Bitte prüfen Sie, warum die Pakete die Zentrale nicht verlassen.",
    erklaerung: "IPv6 routet wie IPv4 hop-by-hop: Jeder Router braucht für das Zielnetz eine Route (verbunden oder statisch). Der Rückweg der Filiale steht, der Hinweg der Zentrale fehlt – deshalb kommt der Ping nicht an, und ohne Antwort bleibt auch die Gegenrichtung stumm. `show ipv6 route` macht die Lücke sichtbar; `ipv6 route <netz>/<präfix> <next-hop>` schließt sie.",
    quelle: "RFC 8200 (IPv6) · RFC 4291 (Adressarchitektur) · Cisco IOS IPv6 Configuration Guide: Implementing Static Routes for IPv6",
    lohn: {euro: 180, ruf: 4}}));

  /* ===== ipv6-03 (AP2, Karriere 6): SLAAC ohne Router Advertisement ===== */
  DATEN.tickets.push(T({
    id: "ipv6-03", reihe: 17, kunde: "autohaus", karriere: 6, stufe: "AP2", vorlage: "standorte", vSeed: 88, minuten: 8,
    injektoren: [], skills: ["lab.ipv6", "lab.gateway"],
    umbau(n, r){ adressen(n, r, {srv: true, slaacHost: true, ra: false}); },
    zieleFn(n, r){ return [{typ: "erreichbar", von: "verkauf", nach: plan(r).n1 + "10", proto: "icmp6",
      text: "Der Verkaufs-PC bekommt per SLAAC eine Adresse und erreicht den Server"}]; },
    loesungFn(){
      return [{geraet: "r1", setzen: {"ra.an": true, "ipv6.unicastRouting": true},
        text: "R-Zentrale: Router Advertisements einschalten (ipv6 unicast-routing, ipv6 nd ra)."}];
    },
    hilfen: {frage: ["Der PC hat nur eine fe80-Adresse. Woher soll er Präfix und Gateway bekommen, wenn nicht vom Router?"],
      bereich: [{geraet: "verkauf"}, {geraet: "r1"}],
      konkret: ["Am PC ist SLAAC eingeschaltet, am Router fehlt aber das Router Advertisement. Ohne RA bleibt nur die Link-Local-Adresse (RA_MISSING)."]},
    titel: "Neuer PC ohne IPv6-Adresse",
    briefing: "Hallo,\nunser neuer Verkaufs-PC hat keine IPv6-Adresse bekommen, obwohl das Netz läuft. Die anderen Rechner gehen. Bitte kurz nachsehen.\n\nK. Wagner, Autohaus Wagner",
    symptom: "Guten Tag, wir haben im Verkauf einen neuen PC aufgestellt. Er zeigt nur eine Adresse mit fe80 an und kommt nicht auf den Server. Ein Kollege hat die Einstellungen mit seinem Rechner verglichen, dort steht eine lange IPv6-Adresse. Der Router wurde zuletzt neu gestartet, weil wir die Firmware aktualisiert haben.",
    erklaerung: "SLAAC braucht Router Advertisements: Der Router bewirbt sein /64-Präfix, der Host bildet daraus per EUI-64 seine globale Adresse und übernimmt die Link-Local-Adresse des Routers als Gateway. Fehlt das RA (weil „ipv6 nd ra“ aus ist oder „ipv6 unicast-routing“ fehlt), bleibt der Host bei seiner Link-Local-Adresse – der Ping scheitert mit RA_MISSING, lange bevor eine Route ins Spiel kommt.",
    quelle: "RFC 4861 (Neighbor Discovery, Router Advertisement) · RFC 4862 (IPv6 Stateless Address Autoconfiguration)",
    lohn: {euro: 165, ruf: 4}}));
})();
