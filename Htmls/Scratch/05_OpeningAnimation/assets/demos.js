/* 片頭動畫特效技巧 — 積木圖、完整程式、小實驗
   小實驗的算法和昀宸的積木一樣（每一格＝1/30 秒）；「尺寸」積木在 Scratch 會四捨五入，這裡也照做。 */
(function () {
  'use strict';
  var FPS = 30;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 積木圖 ----------
  BLK.auto(SCRIPTS);
  document.querySelectorAll('[data-full]').forEach(function (el) {
    var n = el.getAttribute('data-full'), h = '';
    Object.keys(SPRITES[n]).forEach(function (sp) {
      h += '<div class="sp"><h4>🎭 ' + sp + '</h4><div class="row">';
      for (var i = 0; i < SPRITES[n][sp]; i++) h += '<div class="blkbox"><div data-blk="' + n + '/' + sp + '/' + i + '"></div></div>';
      h += '</div></div>';
    });
    el.innerHTML = h;
    el.querySelectorAll('[data-blk]').forEach(function (b) { BLK.render(b, SCRIPTS[b.getAttribute('data-blk')]); });
  });

  // ---------- 小清單（存在這台電腦） ----------
  document.querySelectorAll('[data-save]').forEach(function (c) {
    var k = 'opening-fx:' + c.getAttribute('data-save');
    try { c.checked = localStorage.getItem(k) === '1'; } catch (e) {}
    c.addEventListener('change', function () { try { localStorage.setItem(k, c.checked ? '1' : '0'); } catch (e) {} });
  });

  // ---------- 共用 ----------
  function q(root, k) { return root.querySelector('[data-k="' + k + '"]'); }
  function ctx2d(cv) {
    var r = window.devicePixelRatio || 1, W = cv.width, H = cv.height;
    if (!cv._scaled) { cv.width = W * r; cv.height = H * r; cv._W = W; cv._H = H; cv._scaled = 1; }
    var c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); return c;
  }
  function frames(fn, done) {            // 每 1/30 秒呼叫 fn(第幾格)，fn 回傳 false 就停
    var i = 0, t0 = null, stop = false;
    function tick(t) {
      if (stop) return;
      if (t0 === null) t0 = t;
      var want = Math.floor((t - t0) / (1000 / FPS));
      while (i <= want) { if (fn(i++) === false) { stop = true; if (done) done(); return; } }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    return function () { stop = true; };
  }
  function r1(x) { return Math.round(x * 10) / 10; }
  function place(img, c, x, y, size, stageW) {   // 照 Scratch 座標擺造型（舞台 480×360）
    var s = stageW / 480, k = size / 100;
    img.style.width = (c.w * k * s) + 'px';
    img.style.left = ((240 + x - c.cx * k) * s) + 'px';
    img.style.top = ((180 - y - c.cy * k) * s) + 'px';
  }

  var DEMOS = {
    // ---------- 範例 1：等速 vs 越掉越快 ----------
    fall: function (root) {
      var cv = q(root, 'cv'), out = q(root, 'out'), stop = null;
      function draw(ya, yb, n) {
        var c = ctx2d(cv), W = cv._W, H = cv._H, s = (H - 30) / 360;
        c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#F2DDBF'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); c.setLineDash([]);
        c.font = 'bold 14px "Microsoft JhengHei",sans-serif'; c.fillStyle = '#7F6A55';
        c.fillText('等速：每格 10 步', 14, 20); c.fillText('越掉越快：10、11、12…', W / 2 + 14, 20);
        [[ya, W / 4, '#2F7FD8'], [yb, W * 3 / 4, '#E8820C']].forEach(function (a) {
          var y = 28 + a[0] * s;
          if (y < H) { c.fillStyle = a[2]; c.fillRect(a[1] - 34, y, 68, 24); }
        });
        c.fillStyle = '#4A3622'; c.fillText('第 ' + n + ' 格', W - 80, H - 8);
      }
      draw(0, 0, 0);
      q(root, 'go').addEventListener('click', function () {
        if (stop) stop();
        var ya = 0, yb = 0, v = 10, doneA = 0, doneB = 0;
        stop = frames(function (i) {
          if (i > 0) { if (ya < 360) ya += 10; if (yb < 360) { yb += v; v += 1; } }
          if (!doneA && ya >= 360) doneA = i; if (!doneB && yb >= 360) doneB = i;
          draw(ya, yb, i);
          out.textContent = '掉出 360 步：等速 ' + (doneA ? doneA + ' 格' : '…') + '，越掉越快 ' + (doneB ? doneB + ' 格' : '…');
          return !(doneA && doneB) && i < 120;
        });
      });
    },

    // ---------- 範例 2：剩下距離 ÷ N ----------
    ease: function (root) {
      var cv = q(root, 'cv'), out = q(root, 'out'), sl = q(root, 'n'), stop = null;
      function sim(n) {      // 和昀宸的積木一樣：重複直到 四捨五入(x) = -160
        var x = 210, dir = 90, pts = [[x, dir]];
        while (Math.round(x) !== -160 && pts.length < 600) { x += (-160 - x) / n; dir -= (-160 - x); pts.push([x, dir]); }
        return pts;
      }
      function draw(pts, upto) {
        var c = ctx2d(cv), W = cv._W, H = cv._H, X = function (x) { return (x + 240) / 480 * W; }, Y = H / 2 + 10;
        c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#F2DDBF'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, Y + 26); c.lineTo(W, Y + 26); c.stroke();
        c.fillStyle = '#2FA67A'; c.fillRect(X(-160) - 1, Y - 40, 3, 70);
        c.font = 'bold 13px "Microsoft JhengHei",sans-serif'; c.fillText('終點 -160', X(-160) + 6, Y - 30);
        c.fillStyle = '#7F6A55'; c.fillText('起點 210', X(210) - 70, Y - 30);
        for (var i = 0; i <= upto && i < pts.length; i++) { c.fillStyle = '#E8820C'; c.beginPath(); c.arc(X(pts[i][0]), Y + 34, 3, 0, 7); c.fill(); }
        var p = pts[Math.min(upto, pts.length - 1)];
        c.save(); c.translate(X(p[0]), Y); c.rotate((p[1] - 90) * Math.PI / 180);
        c.fillStyle = '#F7A531'; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill();
        c.strokeStyle = '#8F4500'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -22); c.stroke();
        c.restore();
      }
      function info(pts) {
        var n = +sl.value, d = [];
        for (var i = 1; i <= 4 && i < pts.length; i++) d.push(r1(pts[i - 1][0] - pts[i][0]));
        out.textContent = '第 ' + (pts.length - 1) + ' 格停下（約 ' + r1((pts.length - 1) / FPS) + ' 秒）。前 4 步走了：' + d.join('、');
      }
      function run() {
        if (stop) stop();
        var pts = sim(+sl.value); q(root, 'nv').textContent = sl.value; info(pts);
        if (reduce) { draw(pts, pts.length); return; }
        stop = frames(function (i) { draw(pts, i); return i < pts.length - 1; });
      }
      sl.addEventListener('input', function () { var pts = sim(+sl.value); q(root, 'nv').textContent = sl.value; info(pts); draw(pts, pts.length); });
      q(root, 'go').addEventListener('click', run);
      var p0 = sim(5); info(p0); draw(p0, p0.length);
    },

    // ---------- 範例 2：字跟著球 ----------
    follow: function (root) {
      var st = q(root, 'st'), sl = q(root, 'x'), out = q(root, 'out');
      var ball = new Image(), word = new Image();
      ball.src = COSTUMES['2/開場-球/costume1'].src; ball.alt = '球'; word.alt = '字';
      st.appendChild(word); st.appendChild(ball);
      function upd() {
        var x = +sl.value, W = st.clientWidth;
        q(root, 'xv').textContent = x;
        var a = Math.abs(Math.round(x)), d = a / 27, n = Math.round(d) + 1, k = ((n - 1) % 7) + 1, name = String(k - 1);
        var c = COSTUMES['2/開場-字/' + name];
        if (c && c.w > 0) { word.style.display = ''; word.src = c.src; place(word, c, 50, 0, 70, W); } else word.style.display = 'none';
        place(ball, COSTUMES['2/開場-球/costume1'], x, 0, 107.75, W);
        out.textContent = '|' + Math.round(x) + '| = ' + a + '，÷ 27 = ' + r1(d) + '，四捨五入 = ' + Math.round(d) + '，+1 = 第 ' + n + ' 個造型' +
          (n > 7 ? '（超過 7 個，Scratch 從頭數 → 第 ' + k + ' 個）' : '') + ' → 名字「' + name + '」' + (name === '0' ? '（空白）' : '');
      }
      sl.addEventListener('input', upd); window.addEventListener('resize', upd); ball.onload = upd; upd();
    },

    // ---------- 範例 2：彈簧 ----------
    spring: function (root) {
      var cv = q(root, 'cv'), out = q(root, 'out'), A = q(root, 'a'), B = q(root, 'b'), S = q(root, 's'), FIX = q(root, 'fix');
      var TARGET = 110;
      function sim() {
        var a = +A.value, b = +B.value, size = +S.value, Q = 10, pts = [size], fix = FIX.checked;
        for (var i = 0; i < 150; i++) {
          if (!fix && Math.round(Q) === 0) break;
          if (fix && Math.abs(Q) < 0.5 && Math.abs(TARGET - size) < 0.5) break;
          Q = (TARGET - Math.round(size)) / a + Q * b;     // 「尺寸」積木回傳的是四捨五入的值
          size += Q; pts.push(size);
        }
        if (fix) pts.push(TARGET);
        return pts;
      }
      function draw(pts) {
        var c = ctx2d(cv), W = cv._W, H = cv._H, L = 46, R = 12, T = 14, Bm = 28;
        var lo = 50, hi = 170, n = Math.max(30, pts.length);
        var X = function (i) { return L + (W - L - R) * i / n; }, Y = function (v) { return T + (H - T - Bm) * (hi - v) / (hi - lo); };
        c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
        c.font = '12px "Microsoft JhengHei",sans-serif'; c.fillStyle = '#7F6A55'; c.strokeStyle = '#F2DDBF'; c.lineWidth = 1;
        [60, 80, 100, 120, 140, 160].forEach(function (v) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(W - R, Y(v)); c.stroke(); c.fillText(v, 12, Y(v) + 4); });
        c.fillText('格 →', W - 40, H - 8);
        c.strokeStyle = '#2FA67A'; c.setLineDash([6, 4]); c.lineWidth = 2; c.beginPath(); c.moveTo(L, Y(TARGET)); c.lineTo(W - R, Y(TARGET)); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#17734F'; c.fillText('目標 110', W - 70, Y(TARGET) - 6);
        c.strokeStyle = '#E8820C'; c.lineWidth = 3; c.beginPath();
        pts.forEach(function (v, i) { var y = Y(Math.max(lo, Math.min(hi, v))); if (i) c.lineTo(X(i), y); else c.moveTo(X(i), y); }); c.stroke();
        pts.forEach(function (v, i) { c.fillStyle = '#B35F00'; c.beginPath(); c.arc(X(i), Y(Math.max(lo, Math.min(hi, v))), 2.5, 0, 7); c.fill(); });
        var e = pts[pts.length - 1]; c.fillStyle = '#D93C5A'; c.beginPath(); c.arc(X(pts.length - 1), Y(Math.max(lo, Math.min(hi, e))), 6, 0, 7); c.fill();
      }
      function upd() {
        q(root, 'av').textContent = A.value; q(root, 'bv').textContent = B.value; q(root, 'sv').textContent = S.value;
        var pts = sim(), e = pts[pts.length - 1], peak = Math.max.apply(null, pts);
        draw(pts);
        out.textContent = '第 ' + (pts.length - 1) + ' 格停下，尺寸 ' + r1(e) + '（目標 110，最大 ' + r1(peak) + '）' +
          (Math.abs(e - TARGET) >= 1 ? '　⚠ 沒有停在目標' : '　✓ 停在目標');
      }
      [A, B, S].forEach(function (el) { el.addEventListener('input', upd); }); FIX.addEventListener('change', upd); upd();
    },

    // ---------- 範例 3：鏤空遮罩（sin 小實驗會讓它變色） ----------
    mask: function (root) {
      var st = q(root, 'st'), dx = q(root, 'dx'), mode = 'both';
      var base = new Image(), top = new Image(), lit = document.createElement('div');
      base.src = COSTUMES['3/開頭-底/costume1'].src; top.src = COSTUMES['3/開頭-字/costume1'].src; base.alt = '下層：彩色圖'; top.alt = '上層：挖洞的白紙';
      lit.className = 'layer';
      st.appendChild(base); st.appendChild(lit); st.appendChild(top);
      function upd() {
        var W = st.clientWidth;
        q(root, 'dxv').textContent = dx.value;
        place(base, COSTUMES['3/開頭-底/costume1'], 0, 0, 100, W);
        place(top, COSTUMES['3/開頭-字/costume1'], +dx.value, 0, 100, W);
        base.style.visibility = lit.style.visibility = mode === 'top' ? 'hidden' : '';
        top.style.visibility = mode === 'base' ? 'hidden' : '';
        st.classList.toggle('checker', mode === 'top');
      }
      root.querySelectorAll('.seg button').forEach(function (b) {
        b.addEventListener('click', function () {
          mode = b.getAttribute('data-v');
          root.querySelectorAll('.seg button').forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
          upd();
        });
      });
      dx.addEventListener('input', upd); window.addEventListener('resize', upd); top.onload = upd; upd();
      // 給 sin 小實驗用：顏色效果 0～200 繞色相一圈；亮度 ±100 用白／黑的透明層近似
      window.__maskFx = function (color, bright) {
        base.style.filter = 'hue-rotate(' + (color / 200 * 360) + 'deg)';
        lit.style.background = bright >= 0 ? 'rgba(255,255,255,' + bright / 100 + ')' : 'rgba(0,0,0,' + (-bright / 100) + ')';
      };
    },

    // ---------- 範例 3：sin ----------
    sin: function (root) {
      var cv = q(root, 'cv'), out = q(root, 'out'), stop = null;
      // 和昀宸的積木一樣：每一格 顏色、亮度 都改變 sin(計時器×100)×5；亮度限制在 −100～100
      function sim() {
        var pts = [], col = 0, br = 0;
        for (var i = 0; i <= 5 * FPS; i++) {
          var t = i / FPS, s = Math.sin(t * 100 * Math.PI / 180) * 5;
          col += s; br = Math.max(-100, Math.min(100, br + s)); pts.push([t, s, br, col]);
        }
        return pts;
      }
      var P = sim();
      function draw(upto) {
        var c = ctx2d(cv), W = cv._W, H = cv._H, L = 44, R = 10, T = 12, Bm = 26;
        var X = function (t) { return L + (W - L - R) * t / 5; }, Y = function (v) { return T + (H - T - Bm) * (110 - v) / 220; };
        c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
        c.font = '12px "Microsoft JhengHei",sans-serif'; c.lineWidth = 1;
        [-100, -50, 0, 50, 100].forEach(function (v) { c.strokeStyle = v ? '#F2DDBF' : '#CDBBA6'; c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(W - R, Y(v)); c.stroke(); c.fillStyle = '#7F6A55'; c.fillText(v, 6, Y(v) + 4); });
        for (var s = 0; s <= 5; s++) c.fillText(s + ' 秒', X(s) - (s === 5 ? 26 : 8), H - 6);
        function line(idx, color, scale) {
          c.strokeStyle = color; c.lineWidth = 3; c.beginPath();
          P.forEach(function (p, i) { if (i > upto) return; var y = Y(p[idx] * scale); if (i) c.lineTo(X(p[0]), y); else c.moveTo(X(p[0]), y); }); c.stroke();
        }
        line(1, '#2F7FD8', 10); line(2, '#E8820C', 1);
        c.fillStyle = '#2F7FD8'; c.fillText('sin × 5（放大 10 倍畫）', L + 6, T + 12);
        c.fillStyle = '#B35F00'; c.fillText('亮度', L + 6, T + 28);
        if (upto < P.length) { c.strokeStyle = '#D93C5A'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(P[upto][0]), T); c.lineTo(X(P[upto][0]), H - Bm); c.stroke(); }
      }
      draw(P.length);
      out.textContent = '亮度在 ' + r1(P.findIndex(function (p) { return p[2] >= 100; }) / FPS) + ' 秒變成 100（全白）';
      q(root, 'go').addEventListener('click', function () {
        if (stop) stop();
        stop = frames(function (i) {
          var p = P[Math.min(i, P.length - 1)];
          draw(i); if (window.__maskFx) window.__maskFx(p[3], p[2]);
          out.textContent = '計時器 ' + p[0].toFixed(1) + ' 秒　這一格改變 ' + r1(p[1]) + '　亮度 ' + Math.round(p[2]) + '　顏色 ' + Math.round(p[3]);
          return i < P.length - 1;
        }, function () { setTimeout(function () { if (window.__maskFx) window.__maskFx(0, 0); }, 800); });
      });
    }
  };

  document.querySelectorAll('[data-demo]').forEach(function (el) {
    var f = DEMOS[el.getAttribute('data-demo')];
    if (f) f(el);
  });
})();
