"use strict";
/* IPv6-Adresshelfer (Architektur § 28.2, Fassung 4.0). Reine Funktionen, keine Simulation. */
gruppe("IPv6-Adressen", () => {
  pruefe("RFC 5952: Kürzung, Nullfolge, Kleinschreibung", () => {
    const f = [
      ["2001:0db8:0000:0000:0000:0000:0000:0001", "2001:db8::1"],
      ["2001:0DB8:0000:0000:0000:0000:0000:0001", "2001:db8::1"],
      ["0000:0000:0000:0000:0000:0000:0000:0000", "::"],
      ["0000:0000:0000:0000:0000:0000:0000:0001", "::1"],
      ["2001:db8:0:1:1:1:1:1", "2001:db8:0:1:1:1:1:1"],
      ["2001:db8:0:0:1:0:0:1", "2001:db8::1:0:0:1"],
      ["::ffff:192.168.1.1", "::ffff:c0a8:101"],
      ["2001:db8::192.168.1.1", "2001:db8::c0a8:101"],
    ];
    for (const [eingabe, soll] of f) erwarte.gleich(IP6.normal(eingabe), soll, eingabe);
  });

  pruefe("Ungültige Adressen werden abgewiesen", () => {
    for (const s of ["", ":::", "1:2:3:4:5:6:7", "1:2:3:4:5:6:7:8:9", "12345::", "gggg::",
                     "2001:db8::1::2", "1:2:3:4:5:6:7:8%eth0", "192.168.1.1", "::1.2.3.999"]) {
      erwarte.gleich(IP6.zuBigInt(s), null, s);
      erwarte.falsch(IP6.gueltig(s), s);
    }
  });

  pruefe("Präfix, Netz und CIDR", () => {
    erwarte.gleich(IP6.cidr("2001:db8:abcd:12::1", 64), "2001:db8:abcd:12::/64");
    erwarte.gleich(IP6.cidr("2001:db8:abcd:12::1", "56"), "2001:db8:abcd::/56");
    erwarte.gleich(IP6.cidr("2001:db8::1", 0), "::/0");
    erwarte.gleich(IP6.cidr("2001:db8::1", 128), "2001:db8::1/128");
    erwarte.wahr(IP6.imNetz("2001:db8:1::5", "2001:db8:1::", 64));
    erwarte.falsch(IP6.imNetz("2001:db8:2::5", "2001:db8:1::", 64));
    erwarte.gleich(IP6.praefixZahl("2001:db8::/129"), null);
    erwarte.gleich(IP6.praefixZahl(64), 64);
    erwarte.gleich(IP6.praefixZahl("64"), 64);
  });

  pruefe("Link-Local und Multicast", () => {
    erwarte.wahr(IP6.linkLocal("fe80::1"));
    erwarte.wahr(IP6.linkLocal("febf::1"));
    erwarte.falsch(IP6.linkLocal("fec0::1"));
    erwarte.wahr(IP6.multicast("ff02::1"));
    erwarte.falsch(IP6.multicast("2001:db8::1"));
    erwarte.gleich(IP6.zuText(IP6.solicitedNode("2001:db8::1")), "ff02::1:ff00:1");
    erwarte.gleich(IP6.zuText(IP6.solicitedNode("2001:db8::abcd:1234")), "ff02::1:ffcd:1234");
  });

  pruefe("EUI-64: FF:FE und U/L-Bit", () => {
    erwarte.gleich(IP6.zuText(IP6.eui64("00:1a:2b:3c:4d:01")), "fe80::21a:2bff:fe3c:4d01");
    erwarte.gleich(IP6.zuText(IP6.eui64("001a.2b3c.4d01", "2001:db8:10::/64")), "2001:db8:10:0:21a:2bff:fe3c:4d01");
    erwarte.gleich(IP6.eui64("00:1a:2b:3c:4d", "fe80::/64"), null);
  });

  pruefe("Rundlauf über 2000 zufällige Adressen", () => {
    const z = Zufall(11);
    for (let t = 0; t < 2000; t++) {
      const g = Array.from({length: 8}, () => z.zahl(65536).toString(16));
      const roh = g.join(":");
      const text = IP6.normal(roh);
      if (text === null) throw new Error("gültige Adresse abgewiesen: " + roh);
      const zurueck = IP6.normal(text);
      erwarte.gleich(zurueck, text, roh);
    }
  });
});
