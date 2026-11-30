/* 動畫字幕技巧 — 積木圖、播放器切換、小實驗
   「同時說話」小實驗照 Scratch 的做法模擬：每秒 30 格；同一格裡每個角色輪流做到「等待」為止，全部做完才畫一次畫面。 */
(function () {
  'use strict';
  var FPS = 30;

  BLK.auto(SCRIPTS);

  // ---------- 小清單（存在這台電腦） ----------
  document.querySelectorAll('[data-save]').forEach(function (c) {
    var k = 'subtitle-fx:' + c.getAttribute('data-save');
    try { c.checked = localStorage.getItem(k) === '1'; } catch (e) {}
    c.addEventListener('change', function () { try { localStorage.setItem(k, c.checked ? '1' : '0'); } catch (e) {} });
  });

  // ---------- 共用 ----------
  function q(root, k) { return root.querySelector('[data-k="' + k + '"]'); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function seg(el, cb) {               // 分段按鈕：回傳目前的值
    var bs = el.querySelectorAll('button');
    bs.forEach(function (b) {
      b.addEventListener('click', function () {
        bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        cb(b);
      });
    });
    return function () { var on = el.querySelector('[aria-pressed=true]'); return on && (on.getAttribute('data-v') || on.getAttribute('data-src')); };
  }
  function sprite(st, key, x, y) {     // 用 Scratch 座標把造型圖放到迷你舞台
    var m = STORY.img[key], im = document.createElement('img');
    im.src = 'assets/img/' + key + '.svg'; im.alt = '';
    im.style.left = (240 + x - m.cx) / 4.8 + '%'; im.style.top = (180 - y - m.cy) / 3.6 + '%';
    im.style.width = m.w / 4.8 + '%';
    st.appendChild(im);
    return { left: x - m.cx, right: x - m.cx + m.w, top: y + m.cy };
  }
  function bar(st, text, cls) {
    var b = document.createElement('div');
    b.className = 'sbar' + (cls ? ' ' + cls : '');
    b.textContent = text;
    st.appendChild(b);
    return b;
  }
  function bubble(st, box, text, think) {   // Scratch 的泡泡：在角色右上方，超出舞台就放左邊
    var b = document.createElement('div');
    b.className = 'bub' + (think ? ' think' : '');
    b.textContent = text;
    st.appendChild(b);
    var W = st.clientWidth / 480, w = b.offsetWidth / W;
    var left = box.right;
    if (left + w > 240) { left = box.left - w; b.classList.add('flip'); }
    left = Math.max(-240, left);
    b.style.left = (240 + left) / 4.8 + '%';
    b.style.bottom = Math.min(96, (180 + box.top) / 3.6 + 2) + '%';
    return b;
  }

  // ---------- 播放器：原版／改良版 ----------
  var ver = document.querySelector('#play [data-k="ver"]');
  if (ver) seg(ver, function (b) { document.getElementById('player').src = b.getAttribute('data-src'); });

  var DEMOS = {
    // ① 泡泡 vs 字幕
    bubble: function (root) {
      var st = q(root, 'st'), who = q(root, 'who'), mode = seg(q(root, 'mode'), function () { reset(); });
      var LINES = [['青蛙', '嗚嗚~我的荷葉船被沖走了！！！', 2.5, true], ['小貓', '怎麼辦？我還要趕路...', 2], ['小貓', '要幫青蛙，還是趕快過河呢？', 2]];
      var boxes, timer = null;
      function reset() {
        clearTimeout(timer);
        st.innerHTML = '<img src="assets/img/bg_river.svg" alt="" style="left:0;top:0;width:100%">';
        boxes = { 小貓: sprite(st, 'cat_walk', -160, -110), 青蛙: sprite(st, 'frog_sad', 70, -120) };
        st.setAttribute('aria-label', '小河場景：小貓在左邊、青蛙在右邊');
      }
      function show(i) {
        st.querySelectorAll('.bub,.sbar').forEach(function (e) { e.remove(); });
        if (i >= LINES.length) return;
        var L = LINES[i];
        if (mode() === 'sub') bar(st, (who.checked ? L[0] + '：' : '') + L[1]);
        else bubble(st, boxes[L[0]], L[1], L[3]);
        timer = setTimeout(function () { show(i + 1); }, L[2] * 1000);
      }
      reset();
      q(root, 'go').addEventListener('click', function () { reset(); show(0); });
      who.addEventListener('change', reset);
    },

    // ③ 名字要一模一樣
    name: function (root) {
      var pick = q(root, 'pick'), text = q(root, 'text'), st = q(root, 'st'), out = q(root, 'out');
      var have = {}; STORY.costumes.forEach(function (c) { have[c] = 1; });
      var seen = {}, lines = STORY.lines.map(function (L) { return L.text; }).filter(function (t) { if (seen[t]) return false; seen[t] = 1; return true; });
      lines.forEach(function (t) { var o = document.createElement('option'); o.value = o.textContent = t; pick.appendChild(o); });
      var prev = lines[0];
      var v = seg(q(root, 'ver'), update);
      pick.addEventListener('change', function () { text.value = pick.value; update(); });
      text.addEventListener('input', update);
      root.querySelectorAll('[data-t]').forEach(function (b) {
        b.addEventListener('click', function () {
          var s = text.value, t = b.getAttribute('data-t');
          if (t === 'half') s = s.replace(/！/g, '!');
          if (t === 'space') s = s + ' ';
          if (t === 'dot') s = s.replace(/(\.\.\.+|……|\.\.)(?!.*\.)/, function (m) { return m.slice(0, -1); }).replace(/。$/, '');
          if (t === 'comma') s = s.replace(/，/g, ',');
          text.value = s; update();
        });
      });
      function show(s) { return esc(s).replace(/ /g, '<mark>␣</mark>'); }
      function closest(s) {           // 最像的造型：前後一樣的字最多
        var best = null, score = -1;
        STORY.costumes.forEach(function (c) {
          var t = c.replace(/^字幕_/, ''), a = 0, b = 0;
          while (a < s.length && a < t.length && s[a] === t[a]) a++;
          while (b < s.length - a && b < t.length - a && s[s.length - 1 - b] === t[t.length - 1 - b]) b++;
          if (a + b > score) { score = a + b; best = { t: t, a: a, b: b }; }
        });
        return best;
      }
      function mark(t, a, b) { return show(t.slice(0, a)) + '<mark>' + (show(t.slice(a, t.length - b)) || '（少了）') + '</mark>' + show(t.slice(t.length - b)); }
      function update() {
        var s = text.value, name = '字幕_' + s;
        st.innerHTML = '';
        if (s === '') { out.innerHTML = '「字幕」是空的 → 字幕條藏起來。'; return; }
        if (have[name]) {
          bar(st, s); prev = s;
          out.innerHTML = '<span class="res-ok">✓ 找到造型「' + show(name) + '」</span>';
          return;
        }
        var c = closest(s), hint = c ? '<br>最像的造型：「字幕_' + mark(c.t, c.a, c.b) + '」，你打的是「' + mark(s, c.a, c.b) + '」' : '';
        if (v() === 'fix') {
          bar(st, '找不到這句字幕的造型（看上面的泡泡）', 'miss');
          var b = bubble(st, { left: -237, right: -60, top: -111 }, s);
          b.style.left = '10%';
          out.innerHTML = '<span class="res-no">✗ 找不到「' + show(name) + '」</span> → 改良版：換成紅色字幕條，泡泡說出那句話。' + hint;
        } else {
          bar(st, prev, 'stale');
          out.innerHTML = '<span class="res-no">✗ 找不到「' + show(name) + '」</span> → Scratch 不換造型，畫面上還是<b>上一句</b>「' + esc(prev) + '」（黃色虛線）。' + hint;
        }
      }
      text.value = lines[0]; update();
    },

    // ④ 同時說話
    clash: function (root) {
      var lanes = q(root, 'lanes'), out = q(root, 'out'), st = q(root, 'st'), sum = q(root, 'sum');
      var path = seg(q(root, 'path'), rebuild), ver = seg(q(root, 'ver'), rebuild), order = seg(q(root, 'order'), rebuild);
      var T = { 找船: '我來幫你找船！', 謝謝: '謝謝你！我載妳過河！', 對不起: '對不起，我要趕路了！', 嗚嗚: '嗚嗚......', 哎呀: '哎呀！跳石頭時，信淋濕了！' };
      function say(t, s, fix) { return [['set', t], ['wait', s], [fix ? 'gclear' : 'clear', t]]; }
      function scripts(p, fix) {
        if (p === 'right') return {
          cat: say(T.找船, 2, fix),
          frog: [['wait', 2]].concat(say(T.謝謝, 2, fix))
        };
        return {
          cat: say(T.對不起, 2, fix).concat(fix ? [['wait', 2]] : [], say(T.哎呀, 2, fix)),
          frog: (fix ? [['wait', 2]] : []).concat(say(T.嗚嗚, 2, fix))
        };
      }
      function sim(sc, first) {
        var ids = first === 'frog' ? ['frog', 'cat'] : ['cat', 'frog'];
        var th = {}; ids.forEach(function (i) { th[i] = { pc: 0, ws: null }; });
        var sub = '', vis = [], tries = [];
        for (var f = 0; f < 20 * FPS; f++) {
          var t = f / FPS, busy = false;
          ids.forEach(function (id) {
            var s = th[id], ops = sc[id];
            while (s.pc < ops.length) {
              var op = ops[s.pc];
              if (op[0] === 'wait') {
                if (s.ws === null) { s.ws = f; break; }
                if ((f - s.ws) / FPS >= op[1] - 1e-9) { s.ws = null; s.pc++; continue; }
                break;
              }
              if (op[0] === 'set') { sub = op[1]; tries.push({ who: id, text: op[1], t: t, dur: ops[s.pc + 1] ? ops[s.pc + 1][1] : 0 }); }
              if (op[0] === 'clear') sub = '';
              if (op[0] === 'gclear' && sub === op[1]) sub = '';
              s.pc++;
            }
            if (s.pc < ops.length) busy = true;
          });
          vis.push(sub);
          if (!busy) { for (var k = 0; k < 9; k++) vis.push(sub); break; }
        }
        return { vis: vis, tries: tries, end: vis.length / FPS };
      }
      var R, stop = null;
      function runs(vis) {
        var r = [], cur = null;
        vis.forEach(function (s, i) {
          if (cur && cur.text === s) cur.n++;
          else { if (cur && cur.text) r.push(cur); cur = { text: s, i: i, n: 1 }; }
        });
        if (cur && cur.text) r.push(cur);
        return r;
      }
      function rebuild() {
        if (stop) { cancelAnimationFrame(stop); stop = null; }
        R = sim(scripts(path(), ver() === 'fix'), order());
        var span = Math.max(4.5, R.end), pct = function (t) { return (t / span * 100).toFixed(2) + '%'; };
        var seen = runs(R.vis), seenText = {};
        seen.forEach(function (r) { seenText[r.text] = (seenText[r.text] || 0) + r.n; });
        var h = '';
        [['cat', '小貓想說'], ['frog', '青蛙想說']].forEach(function (L) {
          h += '<div class="lane"><span class="lb">' + L[1] + '</span><div class="track">';
          R.tries.filter(function (x) { return x.who === L[0]; }).forEach(function (x) {
            h += '<span class="seg2 ' + (seenText[x.text] ? L[0] : 'lost') + '" style="left:' + pct(x.t) + ';width:' + pct(x.dur) + '" title="' + esc(x.text) + '">' + (seenText[x.text] ? '' : '✗ ') + esc(x.text) + '</span>';
          });
          h += '<span class="cur"></span></div></div>';
        });
        h += '<div class="lane"><span class="lb">字幕條<br>（觀看者看到）</span><div class="track">';
        seen.forEach(function (r) { h += '<span class="seg2 seen" style="left:' + pct(r.i / FPS) + ';width:' + pct(r.n / FPS) + '" title="' + esc(r.text) + '">' + esc(r.text) + '</span>'; });
        h += '<span class="cur"></span></div></div><div class="ticks"><i></i><div>';
        for (var s = 0; s <= Math.floor(span); s++) h += '<span style="left:' + pct(s) + '">' + s + ' 秒</span>';
        h += '</div></div>';
        lanes.innerHTML = h;
        var lost = R.tries.filter(function (x) { return !seenText[x.text]; });
        sum.innerHTML = lost.length
          ? '<span class="res-no">✗ 觀看者沒看到：</span>' + lost.map(function (x) { return (x.who === 'cat' ? '小貓' : '青蛙') + '「' + esc(x.text) + '」'; }).join('、')
          : '<span class="res-ok">✓ 每一句都出現了</span>（' + R.tries.map(function (x) { return esc(x.text) + ' ' + (seenText[x.text] / FPS).toFixed(1) + ' 秒'; }).join('、') + '）';
        cursor(0);
      }
      function cursor(f) {
        lanes.querySelectorAll('.cur').forEach(function (c) { c.style.left = (f / FPS / Math.max(4.5, R.end) * 100) + '%'; });
        var s = R.vis[Math.min(f, R.vis.length - 1)];
        st.innerHTML = '';
        if (s) bar(st, s);
        out.textContent = (f / FPS).toFixed(2) + ' 秒（第 ' + f + ' 格）　字幕＝' + (s ? '「' + s + '」' : '（空）');
      }
      q(root, 'go').addEventListener('click', function () {
        if (stop) cancelAnimationFrame(stop);
        var t0 = null;
        function tick(now) {
          if (t0 === null) t0 = now;
          var f = Math.floor((now - t0) / 1000 * FPS);
          cursor(Math.min(f, R.vis.length - 1));
          if (f < R.vis.length - 1) stop = requestAnimationFrame(tick); else stop = null;
        }
        stop = requestAnimationFrame(tick);
      });
      rebuild();
      root.__sim = function (p, v, o) { var r = sim(scripts(p, v === 'fix'), o); var x = runs(r.vis); return { seen: x.map(function (y) { return y.text; }), tries: r.tries.map(function (y) { return y.text; }) }; };
    },

    // 台詞檢查＋產生器
    gen: function (root) {
      var ta = q(root, 'text'), tbl = q(root.closest('section'), 'tbl'), out = q(root, 'out');
      ta.value = ['我是郵差小貓！', '今天要把生日卡送給山上的小狗。', '青蛙：嗚嗚~我的荷葉船被沖走了！！！', '我是郵差小貓！',
        '這一句台詞寫得非常非常長，長到字幕條根本放不下，觀看者也讀不完', 'OK!  出發吧 '].join('\n');
      var uniq = [];
      function check() {
        var seen = {}, rows = '', bad = 0;
        uniq = [];
        ta.value.split('\n').forEach(function (raw, i) {
          if (raw.trim() === '') return;
          var msg = [], w = SPRITE3.textWidth(raw);
          if (raw !== raw.trim()) msg.push('前後有空白（積木裡也要一模一樣，容易打錯，建議刪掉）');
          if (/ {2}/.test(raw)) msg.push('有兩個空白連在一起');
          if (w > SPRITE3.MAXW) msg.push('太長，字幕條放不下（建議 20 個字以內，或拆成兩句）');
          if (/[!?,:;]/.test(raw) && /[一-鿿]/.test(raw)) msg.push('有半形標點（! ? ,），積木裡也要用半形');
          if (seen[raw]) msg.push('和第 ' + seen[raw] + ' 句一樣，只要做一個造型');
          else { seen[raw] = i + 1; uniq.push(raw); }
          var chars = Array.from(raw.trim()).length, secs = Math.max(1.5, Math.ceil(chars / 4 * 2) / 2);
          var serious = msg.some(function (m) { return /太長|前後有空白/.test(m); });
          if (serious) bad++;
          rows += '<tr><td>' + (i + 1) + '</td><td><code>字幕_' + esc(raw).replace(/ /g, '<mark>␣</mark>') + '</code>' +
            '<div class="pv"><div class="mstage barstage"><div class="sbar">' + esc(raw) + '</div></div></div></td><td>' + chars + ' 字<br>停 ' + secs + ' 秒</td>' +
            '<td class="' + (msg.length ? 'bad' : 'ok') + '">' + (msg.length ? msg.map(esc).join('<br>') : '✓') + '</td></tr>';
        });
        tbl.innerHTML = '<thead><tr><th>#</th><th>造型名稱</th><th>長度</th><th>檢查</th></tr></thead><tbody>' + rows + '</tbody>';
        out.textContent = uniq.length + ' 個造型（另加「字幕_找不到」）' + (bad ? '，' + bad + ' 句要修' : '');
      }
      ta.addEventListener('input', check);
      q(root, 'dl').addEventListener('click', function () {
        if (!uniq.length) return;
        var data = SPRITE3.make(uniq), url = URL.createObjectURL(new Blob([data], { type: 'application/x.scratch.sprite3' }));
        var a = document.createElement('a'); a.href = url; a.download = '字幕條.sprite3';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      });
      check();
    }
  };

  document.querySelectorAll('[data-demo]').forEach(function (el) {
    var f = DEMOS[el.getAttribute('data-demo')];
    if (f) f(el);
  });
})();
