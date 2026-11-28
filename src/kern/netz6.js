"use strict";
/* ---------- IPv6-Helfer (Fassung 4.0, Architektur § 28.2) ----------
   128 Bit, gerechnet mit BigInt; Textausgabe nach RFC 5952 (klein, ohne führende Nullen,
   längste Nullfolge genau einmal als "::"). Kein DOM, keine Uhr, kein Zufall.
   IPv4 bleibt unverändert in netz.js – IP6 ist additiv und ersetzt nichts. */
const IP6 = (() => {
  const B0 = BigInt(0), B1 = BigInt(1), B8 = BigInt(8), B16 = BigInt(16), B64 = BigInt(64), B128 = BigInt(128);
  const MAX = (B1 << B128) - B1;

  function zuBigInt(s){
    let t = String(s == null ? "" : s).trim().toLowerCase();
    if (!t || t.includes("%") || t.includes(" ")) return null;   /* Zonen-ID (fe80::1%eth0) nicht im Modell */
    /* Eingebettete IPv4 (::ffff:192.168.1.1) in zwei Hex-Gruppen übersetzen. */
    if (t.includes(".")) {
      const m = /^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(t);
      if (!m) return null;
      const v4 = IP.zuZahl(m[2]);
      if (v4 === null) return null;
      t = m[1] + ((v4 >>> 16) & 0xffff).toString(16) + ":" + (v4 & 0xffff).toString(16);
    }
    const teile = t.split("::");
    if (teile.length > 2) return null;
    let links, rechts;
    if (teile.length === 2) {
      links = teile[0] ? teile[0].split(":") : [];
      rechts = teile[1] ? teile[1].split(":") : [];
      if (links.some(x => x === "") || rechts.some(x => x === "")) return null;
      if (links.length + rechts.length > 7) return null;          /* "::" muss mindestens eine Gruppe ersetzen */
    } else {
      links = t.split(":");
      if (links.length !== 8) return null;
      rechts = [];
    }
    const alle = teile.length === 2
      ? [...links, ...Array(8 - links.length - rechts.length).fill("0"), ...rechts]
      : links;
    if (alle.length !== 8) return null;
    let n = B0;
    for (const g of alle) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
      n = (n << B16) | BigInt(parseInt(g, 16));
    }
    return n;
  }

  function zuText(n){
    if (typeof n !== "bigint" || n < B0 || n > MAX) return null;
    const g = [];
    for (let i = 7; i >= 0; i--) g.push(Number((n >> BigInt(i * 16)) & BigInt(0xffff)));
    let best = -1, bestLen = 0;
    for (let i = 0; i < 8;) {
      if (g[i] !== 0) { i++; continue; }
      let j = i; while (j < 8 && g[j] === 0) j++;
      if (j - i > bestLen) { best = i; bestLen = j - i; }
      i = j;
    }
    const hex = x => x.toString(16);
    if (bestLen < 2) return g.map(hex).join(":");
    return g.slice(0, best).map(hex).join(":") + "::" + g.slice(best + bestLen).map(hex).join(":");
  }

  const gueltig = s => zuBigInt(s) !== null;
  const normal = s => { const n = zuBigInt(s); return n === null ? null : zuText(n); };

  function praefixZahl(s){
    if (typeof s === "number") return Number.isInteger(s) && s >= 0 && s <= 128 ? s : null;
    const t = String(s == null ? "" : s).trim();
    if (/^\d{1,3}$/.test(t)) { const p = +t; return p <= 128 ? p : null; }
    const m = /\/(\d{1,3})\s*$/.exec(t);
    if (!m) return null;
    const p = +m[1];
    return p <= 128 ? p : null;
  }

  const maske = p => {
    const k = praefixZahl(p);
    if (k === null) return null;
    return k === 0 ? B0 : (MAX << BigInt(128 - k)) & MAX;
  };

  function netz(adresse, praefix){
    const n = typeof adresse === "bigint" ? adresse : zuBigInt(adresse);
    const m = maske(praefix);
    if (n === null || m === null) return null;
    return n & m;
  }

  const gleich = (a, b) => { const x = zuBigInt(a), y = zuBigInt(b); return x !== null && y !== null && x === y; };

  function imNetz(adresse, netzAdresse, praefix){
    const n = zuBigInt(adresse), z = netz(netzAdresse, praefix);
    if (n === null || z === null) return false;
    return (n & maske(praefix)) === z;
  }

  const linkLocal = s => imNetz(s, "fe80::", 10);
  const multicast = s => imNetz(s, "ff00::", 8);

  function cidr(adresse, praefix){
    const p = praefixZahl(praefix), z = netz(adresse, p);
    return p === null || z === null ? null : zuText(z) + "/" + p;
  }

  function ausCidr(s){
    const t = String(s == null ? "" : s).trim();
    const p = praefixZahl(t);
    if (p === null) return null;
    const a = t.replace(/\/.*$/, "");
    const n = zuBigInt(a);
    if (n === null) return null;
    return { adresse: zuText(n), praefix: p, netz: zuText(netz(n, p)) };
  }

  /* Solicited-Node-Multicast ff02::1:ffXX:XXXX aus den letzten 24 Bit. */
  function solicitedNode(adresse){
    const n = zuBigInt(adresse);
    if (n === null) return null;
    const basis = zuBigInt("ff02::1:ff00:0");
    return basis | (n & BigInt(0xffffff));
  }

  /* EUI-64 aus MAC: FF:FE einfügen, U/L-Bit (Bit 1 des ersten Bytes) umdrehen.
     praefix darf ein Präfix ("2001:db8:10::/64") oder eine Adresse sein; Standard fe80::/64. */
  function eui64(mac, praefix){
    const h = String(mac == null ? "" : mac).replace(/[^0-9a-f]/gi, "").toLowerCase();
    if (h.length !== 12) return null;
    const b = [];
    for (let i = 0; i < 12; i += 2) b.push(parseInt(h.slice(i, i + 2), 16));
    b[0] ^= 0x02;
    const id = [b[0], b[1], b[2], 0xff, 0xfe, b[3], b[4], b[5]];
    let n = B0;
    for (const x of id) n = (n << B8) | BigInt(x);
    const p = praefix == null ? "fe80::/64" : String(praefix);
    const z = netz(p.replace(/\/.*$/, ""), 64);
    if (z === null) return null;
    return (z & (MAX << B64)) | n;
  }

  const plus = (adresse, k) => { const n = zuBigInt(adresse); return n === null ? null : n + BigInt(k); };
  const vergleich = (a, b) => { const x = zuBigInt(a), y = zuBigInt(b); return x === null || y === null ? null : (x < y ? -1 : x > y ? 1 : 0); };

  return {zuBigInt, zuText, gueltig, normal, praefixZahl, maske, netz, gleich, imNetz, linkLocal, multicast,
          cidr, ausCidr, solicitedNode, eui64, plus, vergleich};
})();
