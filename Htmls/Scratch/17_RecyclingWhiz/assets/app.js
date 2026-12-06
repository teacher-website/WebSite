/* 資源回收小達人：播放器分頁、積木圖、修了什麼、四個小實驗、自我檢核
   積木資料 SCRIPTS 由 tools/export_blocks.py 從三個 .sb3 轉出；小實驗的算法和 .sb3 一模一樣 */
(function () {
  'use strict';
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function $(id) { return document.getElementById(id); }
  var S = window.SCRIPTS;
  BLK.auto(S);

  function blk(key, cap) {
    var box = document.createElement('div'); box.className = 'blkbox';
    if (cap) { var c = document.createElement('div'); c.className = 'cap'; c.textContent = cap; box.appendChild(c); }
    var d = document.createElement('div');
    if (S[key]) BLK.render(d, S[key]); else d.textContent = '（找不到程式 ' + key + '）';
    box.appendChild(d); return box;
  }
  function seg(el, fn) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      fn(b);
    });
  }
  function img(n) { var i = new Image(); i.src = 'assets/img/' + n + '.svg'; return i; }
  var CAR = img('car');

  // ---------------------------------------------------------------- 玩玩看
  var NOTE = {
    '原版': 'A02_09（模擬）交來的原作，一行都沒改。要攝影機（Facemesh 轉頭）。',
    '頭部': '頭部修正版：修好轉頭判斷、加過關條件、遊戲中顯示分數；沒有攝影機可以用 ← →。',
    '手勢': '手勢修正版：把手舉到鏡頭前，往左右移動開車；沒有攝影機可以用 ← →。'
  };
  seg($('playTabs'), function (b) { $('player').src = '播放/' + b.dataset.p + '/index.html'; $('playNote').textContent = NOTE[b.dataset.p]; });
  $('playNote').textContent = NOTE['原版'];

  // ---------------------------------------------------------------- 修了什麼
  var FIX = [
    ['轉頭判斷：往右轉很難開、臉離開車子自己跑', '錯誤', '原版|偵測', '頭部|偵測',
      ['<b>玩的時候</b>：往左轉到 0.8 就會開；往右轉到 0.25、0.2 車子都不動，要轉到 0.05 才會開。臉離開鏡頭（或被手擋住），車子一路開到最左邊（x −184）。',
       '<b>為什麼</b>：第三個「如果」的中間區寫成 0.1～0.7，0.1～0.3 剛設成「右」又被改回空的。抓不到臉時 0 ÷ 0 不是數字，被當成文字比較，「&gt; 0.7」成立就變成「左」。',
       '<b>怎麼修</b>：0.1 改成 0.3；迴圈最後加「如果 頭寬 &lt; 5 → 頭左右 設為 空的」；再加鍵盤 ← → 備用。',
       '<b>修好後</b>：0.25、0.2、0.05 都往右開；臉離開時車子停在原地；沒有攝影機用鍵盤也能玩。']],
    ['不可回收物有 1/4 看不見', '錯誤', '原版|不可回收掉落', '頭部|不可回收掉落',
      ['<b>玩的時候</b>：有時候突然扣生命，卻沒看到東西掉下來。測試掉了 8 個，3 個是空白的「控制」造型。',
       '<b>為什麼</b>：只有 3 個造型（香蕉、香蕉2〔畫的是蘋果核〕、控制），卻「隨機取數 1 到 4」。3 是空白造型，4 繞回香蕉。',
       '<b>怎麼修</b>：改成「隨機取數 1 到 2」。（可回收物品有 4 種東西，1 到 4 是對的）']],
    ['生命一次掉兩條，遊戲就不會結束', '錯誤', '原版|結束條件1', '頭部|結束條件1',
      ['<b>玩的時候</b>：生命剩 1 條時，兩個不可回收物同時打到 → 生命變 −1，「等待直到 生命值 = 0」永遠等不到，遊戲停不下來。',
       '<b>怎麼修</b>：改成「生命值 &lt; 1」。同一個積木也加上<b>過關條件</b>：「或 遊戲一_分數 &gt; 9」（遊戲二是 &gt; 14）。',
       '<b>修好後</b>：生命變 −1 也馬上結束（0.03 秒）。']],
    ['加上過關：10 分 → 遊戲二、15 分 → 結局', '題目要求', '原版|結束畫面1', '頭部|結束畫面1',
      ['<b>題目三</b>：「請自訂各關卡的通過條件及遊戲結束條件」。原版只有「生命用完」一種結束，沒有過關。',
       '<b>怎麼改</b>：結束畫面顯示完分數後，原本一定「廣播 選單」；改成「如果 遊戲一_分數 &gt; 9 → 字幕 過關! → 廣播 遊戲二_說明，否則 廣播 選單」。遊戲二同樣：&gt; 14 → 過關! → 廣播 結局。',
       '<b>修好後</b>：瀏覽器裡讓電腦追著東西玩，約 35 秒接到第 10 個 → 過關! → 遊戲二說明 → 點一下 → 遊戲二（3 條命）。']],
    ['說明畫面寫出過關條件', '題目要求', '原版|說明1', '頭部|說明1',
      ['<b>題目三</b>：每關開始前要說明玩法。玩家要知道「怎樣算過關」。',
       '<b>怎麼改</b>：在「(點擊)」上面加一行「拿到10分過關!」（遊戲二「拿到15分過關!」）。字幕是一個字一個造型，所以要先在字幕角色補「拿」「關」兩個造型。']],
    ['遊戲中顯示分數', '建議', '原版|開始1', '頭部|開始1',
      ['<b>玩的時候</b>：原版只看得到愛心，不知道自己幾分、離過關還差多少。',
       '<b>怎麼改</b>：開始時「顯示變數 遊戲一_分數」（右上角大數字），結束和綠旗時「隱藏變數」。']]
  ];
  var fl = $('fixList');
  FIX.forEach(function (f, i) {
    var el = document.createElement('div'); el.className = 'fix';
    el.innerHTML = '<h3><span class="no">' + (i + 1) + '</span>' + esc(f[0]) + ' <span class="k">' + f[1] + '</span></h3><ul>' +
      f[4].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    var cols = document.createElement('div'); cols.className = 'cols';
    var a = document.createElement('div'); a.className = 'before'; a.innerHTML = '<b>原版</b>'; a.appendChild(blk(f[2]));
    var b = document.createElement('div'); b.className = 'after'; b.innerHTML = '<b>修正版</b>'; b.appendChild(blk(f[3]));
    cols.appendChild(a); cols.appendChild(b); el.appendChild(cols); fl.appendChild(el);
  });

  // ---------------------------------------------------------------- 共用：回收車（作者的算法：設成 ±10、每格 × f、超過 ±184 拉回）
  function Car(f) { this.x = 0; this.v = 0; this.f = f || 0.9; this.face = 90; }   // face：面朝 90（右）／−90（左），迴轉方式「左-右」
  Car.prototype.step = function (dir) {
    if (dir === '右') { this.v = 10; this.face = 90; } if (dir === '左') { this.v = -10; this.face = -90; }
    this.v *= this.f; this.x += this.v;
    if (this.x > 184) this.x = 184; if (this.x < -184) this.x = -184;
  };
  function drawRoad(g, x0, y0, w, h, carX, face) {
    g.fillStyle = '#CFEFF7'; g.fillRect(x0, y0, w, h);                                  // 天空
    g.fillStyle = '#7CCB6A'; g.fillRect(x0, y0 + h * 0.55, w, h * 0.45);                // 草地
    g.fillStyle = '#8A8A8A'; g.fillRect(x0, y0 + h - 10, w, 10);                        // 路
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(x0 + w / 2, y0 + 4); g.lineTo(x0 + w / 2, y0 + h - 12); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.font = 'bold 12px sans-serif'; g.fillText('x 0', x0 + w / 2 + 4, y0 + 14);
    // car.svg 是 314×267 的造型，車子只在 (100,200)～(212,268) 這一塊（造型中心在車子下方）
    var cw = 0.2 * w, ch = cw * 68 / 112, cx = x0 + (carX + 240) / 480 * w;
    if (CAR.complete && CAR.naturalWidth) {   // 面朝 −90＋「左-右」＝左右翻轉（車頭朝左）
      g.save(); g.translate(cx, 0); if (face === -90) g.scale(-1, 1);
      g.drawImage(CAR, 100, 200, 112, 68, -cw / 2, y0 + h - 8 - ch, cw, ch); g.restore();
    }
    else { g.fillStyle = '#fff'; g.fillRect(cx - cw / 2, y0 + h - 30, cw, 20); }
  }
  function loop(fn) { var last = 0; (function tick(t) { if (t - last > 1000 / 30 - 2) { last = t; fn(); } requestAnimationFrame(tick); })(0); }

  // ---------------------------------------------------------------- 小實驗①：轉頭
  (function () {
    var cv = $('labHead'), g = cv.getContext('2d'), car = new Car(0.9), mid = 0.1, lost = false;
    seg($('headRule'), function (b) { mid = +b.dataset.v; });
    $('headLost').addEventListener('click', function () { lost = !lost; this.setAttribute('aria-pressed', lost); this.textContent = lost ? '🙂 臉回來' : '🙈 臉離開鏡頭'; });
    function judge() {
      var r = +$('headR').value, d = '';
      if (lost) {   // 頭寬 0 → 0÷0 不是數字；原版：「NaN > 0.7」比文字成立 → 左；修正：頭寬 < 5 → 空
        return { w: 0, r: 'NaN', d: mid === 0.1 ? '左' : '' };
      }
      if (0.3 > r) d = '右';
      if (r > 0.7) d = '左';
      if (r > mid && 0.7 > r) d = '';
      return { w: 50, r: r.toFixed(2), d: d };
    }
    loop(function () {
      var j = judge(); car.step(j.d);
      $('headROut').textContent = (+$('headR').value).toFixed(2);
      g.clearRect(0, 0, 480, 210); g.fillStyle = '#E9F6EC'; g.fillRect(0, 0, 200, 210);
      if (!lost) {
        var r = +$('headR').value, nx = 100 + (0.5 - r) * 110;
        // 頭寬＝206 的 x − 426 的 x 是正數 → 206 在畫面右邊、426 在左邊；頭轉左右變小＝鼻子靠近 206＝往右轉
        g.fillStyle = '#FFC64A'; g.strokeStyle = '#222'; g.lineWidth = 3;
        g.beginPath(); g.ellipse(100, 100, 62, 78, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#222'; g.beginPath(); g.arc(nx - 18, 85, 4, 0, 7); g.arc(nx + 18, 85, 4, 0, 7); g.fill();
        [[46, 118, '426'], [154, 118, '206']].forEach(function (p) { g.fillStyle = '#1E6E40'; g.beginPath(); g.arc(p[0], p[1], 6, 0, 7); g.fill(); g.font = 'bold 13px sans-serif'; g.fillText(p[2], p[0] - 12, p[1] + 22); });
        g.fillStyle = '#E0557A'; g.beginPath(); g.arc(nx, 112, 7, 0, 7); g.fill(); g.fillStyle = '#B8325A'; g.fillText('2', nx - 4, 104);
      } else { g.fillStyle = '#777'; g.font = 'bold 18px sans-serif'; g.fillText('（看不到臉）', 45, 105); }
      drawRoad(g, 210, 20, 266, 170, car.x, car.face);
      var dirTxt = j.d === '' ? '（空的）' : j.d;
      var bad = (lost && j.d === '左') || (!lost && +$('headR').value < 0.3 && j.d === '');
      $('headRead').innerHTML = '<span>頭寬 <b>' + j.w + '</b></span><span>頭轉左右 <b>' + j.r + '</b></span><span>頭左右 <b class="' + (bad ? 'bad' : '') + '">' + dirTxt + '</b></span>' +
        '<span>車子 x <b>' + Math.round(car.x) + '</b></span>' + (bad ? '<span class="bad">← 這就是錯誤！</span>' : '');
    });
  })();

  // ---------------------------------------------------------------- 小實驗②：滑行
  (function () {
    var cv = $('labCar'), g = cv.getContext('2d'), car = new Car(0.9), hold = false, rel = null, msg = '按住按鈕開車，放開看它滑多遠';
    var btn = $('drive');
    function down(e) { e.preventDefault(); hold = true; rel = null; car.x = -200; car.v = 0; car.face = 90; }
    function up() { if (hold) { hold = false; rel = car.x; } }
    btn.addEventListener('pointerdown', down); window.addEventListener('pointerup', up);
    btn.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { if (!hold) down(e); } });
    btn.addEventListener('keyup', up);
    function theory(f) { var v = 10 * f, d = 0; while (Math.abs(v) > 0.05) { v *= f; d += v; } return Math.round(d); }
    loop(function () {
      car.f = +$('fric').value; $('fricOut').textContent = car.f.toFixed(2);
      car.step(hold ? '右' : '');
      if (rel !== null && Math.abs(car.v) < 0.05) { msg = car.x >= 184 ? '撞到右邊了，按短一點再試' : '放開後滑了 ' + Math.round(car.x - rel) + ' 步'; }
      g.clearRect(0, 0, 480, 120); drawRoad(g, 0, 0, 480, 120, car.x, car.face);
      if (rel !== null) { var rx = (rel + 240); g.strokeStyle = '#E0557A'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(rx, 10); g.lineTo(rx, 110); g.stroke(); g.setLineDash([]); }
      $('carRead').innerHTML = '<span>最快 <b>' + (10 * car.f).toFixed(1) + '</b> 步／格</span><span>放開後理論上滑 <b>' + theory(car.f) + '</b> 步</span><span><b>' + msg + '</b></span>';
    });
  })();

  // ---------------------------------------------------------------- 小實驗③：隨機造型
  (function () {
    var C = [['香蕉', 'banana1'], ['香蕉2', 'banana2'], ['控制', null]];
    $('costumeList').innerHTML = C.map(function (c, i) {
      return '<figure' + (c[1] ? '' : ' class="blank"') + '>' + (c[1] ? '<img src="assets/img/' + c[1] + '.svg" alt="">' : '<div class="im"></div>') +
        '<span class="num">' + (i + 1) + '</span>　' + c[0] + (c[1] ? '' : '（空白）') + '</figure>';
    }).join('');
    function drop(to) {
      var n = { 香蕉: 0, 香蕉2: 0, 控制: 0 }, h = '', four = 0;
      for (var i = 0; i < 20; i++) {
        var k = 1 + Math.floor(Math.random() * to); if (k === 4) four++;
        var c = C[(k - 1) % 3]; n[c[0]]++;
        h += c[1] ? '<span title="抽到 ' + k + '"><img src="assets/img/' + c[1] + '.svg" alt="' + c[0] + '"></span>' : '<span class="blank" title="抽到 3：空白"></span>';
      }
      $('pile').innerHTML = h;
      $('pileRead').innerHTML = '<span>香蕉 <b>' + n['香蕉'] + '</b>' + (to === 4 ? '（其中 ' + four + ' 個是抽到 4 繞回來的）' : '') + '</span><span>香蕉2 <b>' + n['香蕉2'] + '</b></span>' +
        '<span>看不見 <b class="' + (n['控制'] ? 'bad' : 'good') + '">' + n['控制'] + '</b></span>';
    }
    $('drop4').addEventListener('click', function () { drop(4); });
    $('drop2').addEventListener('click', function () { drop(2); });
  })();

  // ---------------------------------------------------------------- 小實驗④：手勢
  (function () {
    var cv = $('labHand'), g = cv.getContext('2d'), car = new Car(0.9), lost = false, start = null;
    $('handLost').addEventListener('click', function () { lost = !lost; this.setAttribute('aria-pressed', lost); this.textContent = lost ? '✋ 手回來' : '✋ 手離開鏡頭'; });
    $('handStart').addEventListener('click', function () { start = null; car.x = 0; car.v = 0; car.face = 90; });
    loop(function () {
      var hx = +$('handX').value, d = '', off = null;
      $('handXOut').textContent = hx.toFixed(2);
      if (!lost) {
        if (start === null) start = hx;          // 第一次看到手：記起點
        off = hx - start;                        // 偏移（單位：手長）
        if (off < -0.5) d = '左';
        if (off > 0.5) d = '右';
        if (off > -0.5 && off < 0.5) d = '';
      }
      car.step(d);
      g.clearRect(0, 0, 480, 180); g.fillStyle = '#E9F6EC'; g.fillRect(0, 0, 200, 180);
      var X = function (v) { return 100 + v * 40; };
      g.fillStyle = 'rgba(46,154,92,.15)'; if (start !== null) g.fillRect(X(start - 0.5), 20, 40, 140);
      if (start !== null) { g.strokeStyle = '#1E6E40'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(start), 15); g.lineTo(X(start), 165); g.stroke(); g.setLineDash([]); g.fillStyle = '#1E6E40'; g.font = 'bold 12px sans-serif'; g.fillText('起點', X(start) - 12, 14); }
      if (!lost) { g.font = '40px sans-serif'; g.fillText('✋', X(hx) - 20, 110); }
      else { g.fillStyle = '#777'; g.font = 'bold 16px sans-serif'; g.fillText('（看不到手）', 50, 100); }
      drawRoad(g, 210, 10, 266, 160, car.x, car.face);
      $('handRead').innerHTML = '<span>起點x <b>' + (start === null ? '無' : start.toFixed(2)) + '</b></span><span>偏移 <b>' + (off === null ? '—' : off.toFixed(2)) + '</b> 手長</span>' +
        '<span>手左右 <b>' + (d || '（空的）') + '</b></span><span>車子 x <b>' + Math.round(car.x) + '</b></span>';
    });
  })();

  // ---------------------------------------------------------------- 自我檢核
  var CHECK = [
    '往左、往右一樣好控制（兩邊的門檻一樣寬）',
    '臉（手）離開鏡頭時，車子停在原地，不會自己跑',
    '沒有攝影機也能用鍵盤玩（自己測試、比賽救急）',
    '每個掉下來的東西都看得到（隨機的範圍＝造型的數量）',
    '「等待直到」用「&lt; 1」不用「= 0」（一次扣兩條也會結束）',
    '每一關都有過關條件和結束條件，說明畫面有寫出來',
    '玩的時候看得到分數和生命',
    '結束時顯示分數，可以再挑戰；剩下的分身都清乾淨',
    '程式說明文件寫一句話：怎麼移動回收車？怎樣過關？怎樣結束？'
  ];
  $('checkList').innerHTML = CHECK.map(function (c, i) { return '<label><input type="checkbox" id="ck' + i + '"> <span>' + c + '</span></label>'; }).join('');
})();
