/* 互動小實驗：用和 Scratch 程式「一樣的算法」在網頁上演示效果（不含任何 .sb3 程式）。
   每個實驗一格（requestAnimationFrame）＝ Scratch 的一格（約 1/30 秒；這裡固定每 33 毫秒算一次）。 */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const FRAME = 1000 / 30;
  function loop(step) {            // 固定 30 格／秒
    let last = performance.now(), acc = 0;
    function f(t) { acc += t - last; last = t; while (acc >= FRAME) { step(); acc -= FRAME; } requestAnimationFrame(f); }
    requestAnimationFrame(f);
  }
  const r1 = x => Math.round(x * 10) / 10;

  // ---------------- 第 1 課：點一下才算
  function demoClick(root) {
    const good = $('[data-k=good]', root), bad = $('[data-k=bad]', root);
    const gN = $('[data-k=gn]', root), bN = $('[data-k=bn]', root);
    let g = 0, b = 0, overBad = false, downBad = false, gState = 0; // gState: 0 等放開 1 等按下 2 等放開
    let mouseDown = false, overGood = false;
    const upd = () => { gN.textContent = g; bN.textContent = b; };
    window.addEventListener('pointerdown', () => { mouseDown = true; });
    window.addEventListener('pointerup', () => { mouseDown = false; });
    good.addEventListener('pointerenter', () => overGood = true); good.addEventListener('pointerleave', () => overGood = false);
    bad.addEventListener('pointerenter', () => overBad = true); bad.addEventListener('pointerleave', () => overBad = false);
    loop(() => {
      // 錯誤寫法：重複無限次 如果 碰到鼠標 且 滑鼠鍵被按下 → 次數 +1
      if (overBad && mouseDown) { b++; }
      // 正確寫法：等放開 → 等(碰到且按下) → 等放開 → +1
      if (gState === 0 && !mouseDown) gState = 1;
      else if (gState === 1 && overGood && mouseDown) gState = 2;
      else if (gState === 2 && !mouseDown) { g++; gState = 0; }
      upd();
    });
    $('[data-k=reset]', root).onclick = () => { g = b = 0; upd(); };
  }

  // ---------------- 第 2 課：按鈕動態
  function demoHover(root) {
    const btn = $('[data-k=btn]', root), out = $('[data-k=out]', root), div = $('[data-k=div]', root), dv = $('[data-k=dv]', root);
    let size = 100, over = false;
    btn.addEventListener('pointerenter', () => over = true); btn.addEventListener('pointerleave', () => over = false);
    loop(() => {
      const d = +div.value; dv.textContent = d;
      const target = over ? 110 : 100;
      size += (target - size) / d;           // 尺寸改變 ((目標 − 尺寸) ÷ 5)
      btn.style.transform = `translate(-50%,-50%) scale(${size / 100})`;
      btn.style.filter = over ? 'brightness(1.1)' : 'none';
      out.textContent = `尺寸 ${r1(size)}%　亮度 ${over ? 10 : 0}`;
    });
  }

  // ---------------- 第 3 課（挑戰關）：平滑移動 vs 滑行，只顯示效果、不顯示算法
  function demoSmooth(root) {
    const box = $('.stagebox', root), a = $('[data-k=a]', root), g = $('[data-k=g]', root), out = $('[data-k=out]', root);
    const W = () => box.clientWidth, H = () => box.clientHeight;
    let ax = 0, ay = 0, gx = 0, gy = 0, tx = 0, ty = 0, sx = 0, sy = 0, gt = 1, steps = 0, moving = false;
    const place = (el, x, y) => { el.style.left = (W() / 2 + x * W() / 480) + 'px'; el.style.top = (H() / 2 - y * H() / 360) + 'px'; };
    box.addEventListener('pointerdown', e => {
      const r = box.getBoundingClientRect();
      tx = Math.round((e.clientX - r.left) / r.width * 480 - 240); ty = Math.round(180 - (e.clientY - r.top) / r.height * 360);
      sx = gx; sy = gy; gt = 0; steps = 0; moving = true;
    });
    loop(() => {
      if (moving) {
        if (Math.abs(tx - ax) < 1 && Math.abs(ty - ay) < 1) { ax = tx; ay = ty; moving = gt < 1; } else { ax += (tx - ax) / 4; ay += (ty - ay) / 4; steps++; }
        gt = Math.min(1, gt + 1 / 30); gx = sx + (tx - sx) * gt; gy = sy + (ty - sy) * gt;
        out.textContent = `目標 (${tx}, ${ty})　紫色「平」＝平滑移動；灰色「滑」＝內建滑行 1 秒`;
      }
      place(a, ax, ay); place(g, gx, gy);
    });
  }

  // ---------------- 第 4 課：故事卡
  function demoCard(root) {
    const box = $('.stagebox', root), card = $('[data-k=card]', root), out = $('[data-k=out]', root);
    let y = 150, ghost = 100, phase = 'idle', wait = 0, n = 0;
    const draw = () => {
      card.style.top = (50 - y / 360 * 100) + '%'; card.style.opacity = (100 - ghost) / 100;
      card.style.display = phase === 'idle' ? 'none' : 'grid';
      out.textContent = phase === 'idle' ? '按「播放」' : `第 ${n} 張　y = ${r1(y)}　幻影 = ${Math.round(ghost)}　（${phase}）`;
    };
    $('[data-k=play]', root).onclick = () => { n = 0; next(); };
    function next() { n++; if (n > 3) { phase = 'idle'; return; } card.textContent = '故事 ' + n; y = 150; ghost = 100; phase = '滑進來'; }
    loop(() => {
      if (phase === '滑進來') { y += (0 - y) / 8; ghost = Math.max(0, ghost - 4); if (Math.abs(y) < 1) { y = 0; ghost = 0; phase = '停住'; wait = 45; } }
      else if (phase === '停住') { if (--wait <= 0) phase = '滑出去'; }
      else if (phase === '滑出去') { y += (-150 - y) / 8; ghost = Math.min(100, ghost + 3); if (y < -149) next(); }
      draw();
    });
    draw();
  }

  // 第 5、8 課是挑戰關（2026-11-30）：小實驗改成嵌入真的 Scratch 播放器（挑戰/），這裡不放任何作法

  const MAP = { click: demoClick, hover: demoHover, smooth: demoSmooth, card: demoCard };
  document.querySelectorAll('[data-demo]').forEach(el => { try { MAP[el.dataset.demo](el); } catch (e) { console.error(e); } });

  // ---------------- 拼圖零件（只有第 7 課；混了用不到的干擾零件）
  if (window.PIECES && window.BLK) {
    document.querySelectorAll('[data-pieces]').forEach(el => {
      const list = PIECES[el.dataset.pieces] || [];
      el.innerHTML = '';
      list.forEach(p => {
        const wrap = document.createElement('div'); wrap.className = 'pieces';
        const head = document.createElement('div'); BLK.render(head, [p.head]); wrap.appendChild(head);
        const note = document.createElement('div'); note.className = 'note';
        note.textContent = p.extra ? `↓ 下面 ${p.count + p.extra} 塊零件順序被打亂了，其中有 ${p.extra} 塊是用不到的！C 型積木裡面是空的。想想看每一塊在做什麼、哪些該留下：`
          : `↓ 下面 ${p.count} 塊零件順序被打亂了，C 型積木裡面是空的。想想看要怎麼排、哪些要放進 C 型積木裡：`;
        wrap.appendChild(note);
        p.pieces.forEach(b => { const d = document.createElement('div'); BLK.render(d, [b]); wrap.appendChild(d); });
        el.appendChild(wrap);
      });
    });
  }

  // ---------------- 自我檢核（記在這台電腦的瀏覽器）
  document.querySelectorAll('.chk input[type=checkbox]').forEach(cb => {
    const k = 'dynblk_' + cb.id;
    cb.checked = localStorage.getItem(k) === '1';
    cb.onchange = () => { localStorage.setItem(k, cb.checked ? '1' : '0'); mark(); };
  });
  function mark() {
    document.querySelectorAll('.side a[data-l]').forEach(a => {
      const boxes = [...document.querySelectorAll(`#${a.dataset.l} .chk input`)];
      a.classList.toggle('done', boxes.length > 0 && boxes.every(b => b.checked));
    });
  }
  mark();
})();
