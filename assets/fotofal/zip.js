/* Minimális ZIP-készítő (tömörítés nélkül – a JPEG úgysem tömöríthető tovább). */
(function () {
  'use strict';
  var T = null;
  function crcTabla() {
    T = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  }
  function crc32(u8) {
    if (!T) crcTabla();
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function dosIdo(d) {
    return {
      t: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
      d: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
    };
  }
  // fajlok: [{nev: 'a.jpg', adat: Uint8Array, ido: Date}]
  function zip(fajlok) {
    var reszek = [], kozponti = [], off = 0, enc = new TextEncoder();
    fajlok.forEach(function (f) {
      var nev = enc.encode(f.nev), crc = crc32(f.adat), m = dosIdo(f.ido || new Date()), n = f.adat.length;
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, m.t, true); h.setUint16(12, m.d, true); h.setUint32(14, crc, true);
      h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nev.length, true); h.setUint16(28, 0, true);
      reszek.push(h.buffer, nev, f.adat);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, m.t, true); c.setUint16(14, m.d, true); c.setUint32(16, crc, true);
      c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nev.length, true);
      c.setUint32(42, off, true);
      kozponti.push(c.buffer, nev);
      off += 30 + nev.length + n;
    });
    var kMeret = kozponti.reduce(function (s, b) { return s + b.byteLength; }, 0);
    var v = new DataView(new ArrayBuffer(22));
    v.setUint32(0, 0x06054b50, true); v.setUint16(8, fajlok.length, true); v.setUint16(10, fajlok.length, true);
    v.setUint32(12, kMeret, true); v.setUint32(16, off, true);
    return new Blob(reszek.concat(kozponti, [v.buffer]), { type: 'application/zip' });
  }
  window.FotofalZip = zip;
})();
