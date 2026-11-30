/* sprite3.js — 在瀏覽器裡把「台詞」做成 字幕條.sprite3（不用網路、不用外掛）
   程式和註解來自改良版的「字幕條」（assets/subbar.js），每一句台詞做一個「字幕_○○」造型，最後加紅色「字幕_找不到」。
   造型的字是 Scratch 造型編輯器可以再編輯的文字（和 Scratch 自己存的格式一樣：text-anchor start＋scale 0.5）。
   在 Node 裡也能用（tools/test_headless.js 用它做 .sprite3 再匯入 scratch-vm 測試）。 */
var SPRITE3 = (function () {
  'use strict';

  // ---------- MD5（Scratch 用 md5 當素材檔名） ----------
  function md5(bytes) {
    var K = [], S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
      4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
    for (var i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
    var n = bytes.length, len = ((n + 8) >> 6 << 6) + 64, m = new Uint8Array(len);
    m.set(bytes); m[n] = 0x80;
    var bits = n * 8; for (i = 0; i < 4; i++) m[len - 8 + i] = (bits >>> (8 * i)) & 255;
    m[len - 4] = Math.floor(n / 536870912) & 255;
    var a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476, w = new Int32Array(16);
    for (var off = 0; off < len; off += 64) {
      for (i = 0; i < 16; i++) w[i] = m[off + i * 4] | (m[off + i * 4 + 1] << 8) | (m[off + i * 4 + 2] << 16) | (m[off + i * 4 + 3] << 24);
      var A = a0, B = b0, C = c0, D = d0;
      for (i = 0; i < 64; i++) {
        var F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        F = (F + A + K[i] + w[g]) | 0; A = D; D = C; C = B;
        B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    var out = '';
    [a0, b0, c0, d0].forEach(function (v) { for (var j = 0; j < 4; j++) out += ('0' + ((v >>> (8 * j)) & 255).toString(16)).slice(-2); });
    return out;
  }

  // ---------- ZIP（不壓縮，Scratch 讀得到就好） ----------
  var CRC = (function () { var t = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {               // files: [{name, data(Uint8Array)}]
    var parts = [], central = [], offset = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = utf8(f.name), crc = crc32(f.data), size = f.data.length;
      var head = [].concat([0x50, 0x4b, 3, 4], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(size), u32(size), u16(name.length), u16(0));
      parts.push(new Uint8Array(head), name, f.data);
      central.push(new Uint8Array([].concat([0x50, 0x4b, 1, 2], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(size), u32(size),
        u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), name);
      offset += head.length + name.length + size;
    });
    var csize = central.reduce(function (s, p) { return s + p.length; }, 0);
    var end = new Uint8Array([].concat([0x50, 0x4b, 5, 6], u16(0), u16(0), u16(files.length), u16(files.length), u32(csize), u32(offset), u16(0)));
    var all = parts.concat(central, [end]), total = all.reduce(function (s, p) { return s + p.length; }, 0), out = new Uint8Array(total), pos = 0;
    all.forEach(function (p) { out.set(p, pos); pos += p.length; });
    return out;
  }
  function utf8(s) { return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s) : Uint8Array.from(Buffer.from(s, 'utf8')); }

  // ---------- 字幕條造型 ----------
  // 字的寬度（20 號字）：中文和全形符號約 20，英文數字和半形符號約 11
  function textWidth(s) {
    var w = 0;
    for (var i = 0; i < s.length; i++) w += /[\u0000-ÿ]/.test(s[i]) ? (/[.,:;!'|il ]/.test(s[i]) ? 6 : 11) : 20;
    return w;
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function barSvg(text, fill, stroke) {
    var x = Math.max(16, (474 - textWidth(text)) / 2 + 3);
    return '<svg version="1.1" xmlns="http://www.w3.org/2000/svg" width="474" height="66" viewBox="0,0,474,66">' +
      '<g transform="translate(-3,-113)"><g fill-rule="nonzero" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="10" style="mix-blend-mode: normal">' +
      '<path d="M16,114h448c6.62742,0 12,5.37258 12,12v40c0,6.62742 -5.37258,12 -12,12h-448c-6.62742,0 -12,-5.37258 -12,-12v-40c0,-6.62742 5.37258,-12 12,-12z" fill-opacity="0.86" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/>' +
      '<text transform="translate(' + x.toFixed(3) + ',152.7276) scale(0.5,0.5)" font-size="40" xml:space="preserve" fill="#ffffff" stroke="none" font-family="Sans Serif" font-weight="normal" text-anchor="start" style="mix-blend-mode: normal">' +
      '<tspan x="0" dy="0">' + esc(text) + '</tspan></text></g></g></svg>';
  }
  var MISSING = '找不到這句字幕的造型（看上面的泡泡）';

  // lines：台詞陣列（已去掉重複）。回傳 .sprite3 的 Uint8Array
  function make(lines, template) {
    var tpl = JSON.parse(JSON.stringify(template || SUBBAR));
    var files = [], costumes = [];
    function add(name, svg) {
      var data = utf8(svg), id = md5(data);
      costumes.push({ name: name, bitmapResolution: 1, dataFormat: 'svg', assetId: id, md5ext: id + '.svg', rotationCenterX: 237, rotationCenterY: 67 });
      if (!files.some(function (f) { return f.name === id + '.svg'; })) files.push({ name: id + '.svg', data: data });
    }
    lines.forEach(function (t) { add('字幕_' + t, barSvg(t, '#1e2a2f', '#f7e7b4')); });
    add('字幕_找不到', barSvg(MISSING, '#B3261E', '#FFD7D2'));
    tpl.costumes = costumes; tpl.currentCostume = 0; tpl.visible = false;
    files.unshift({ name: 'sprite.json', data: utf8(JSON.stringify(tpl)) });
    return zip(files);
  }
  return { make: make, md5: md5, textWidth: textWidth, barSvg: barSvg, MAXW: 440 };
})();
if (typeof module !== 'undefined') module.exports = SPRITE3;
