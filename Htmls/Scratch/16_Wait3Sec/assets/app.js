/* 停留三秒選擇：步驟、積木、小實驗（積木資料 BLOCKS 由 tools/export_blocks.py 從 .sb3 轉出） */
(function () {
  'use strict';
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  var B = window.BLOCKS, D = B['偵測'], Z = B['停留區'];

  function blk(arr, cap) {
    var box = document.createElement('div'); box.className = 'blkbox';
    if (cap) { var c = document.createElement('div'); c.className = 'cap'; c.textContent = cap; box.appendChild(c); }
    var d = document.createElement('div'); BLK.render(d, arr); box.appendChild(d); return box;
  }

  // ---------------------------------------------------------------- 改法六步
  var STEPS = [
    ['變數', '刪掉「偏移」「已預備」；新增 7 個變數（適用於所有角色）：',
      ['游標x：準星的 x（＝偏移 × 100）', '區域：左／右／空的（準星在哪個框）', '進入時間：準星進框那一刻的計時器',
       '停留秒數：計時器 − 進入時間', '最後看到：最後一次看到手的計時器', '正在選：1＝正在等玩家選（準星和進度圈才出現）',
       '軌道y：準星和停留區的高度'], []],
    ['新角色「停留區」', '畫左右兩個框：左框在 x −235～−120、右框在 x 120～235（和判斷的 120 一致）。三段程式：',
      ['初始化：藏起來', '校正（＝開始選）：標題畫面放下面（y −120），其他放中間（y 30）；移到最下層、顯示', '選好了：藏起來'],
      [[Z['初始化'], '停留區：初始化'], [Z['校正'], '停留區：校正'], [Z['選好了'], '停留區：選好了']]],
    ['準星造型', '「動作偵測」的造型改成 7 個：準星0、準星1 … 準星6，外圈的綠色格數＝造型的數字（每格 0.5 秒）。',
      ['造型名稱要「準星」＋數字：程式用「字串組合 準星 (四捨五入 停留秒數 × 2)」換造型'], []],
    ['動作偵測：綠旗程式', '照口訣六步寫進「重複無限次」：',
      ['① 看手：手腕 x > −250 → 最後看到＝計時器；起點是「無」就記起點；手長＝中指第三關節 y − 手腕 y',
       '② 游標：游標x＝（手腕 x − 起點x）÷ 手長 × 100',
       '③ 分區：游標x < −120 → 左；> 120 → 右；其他 → 空的',
       '④ 漏格：看不到手時，超過 0.4 秒才把區域清空',
       '⑤ 歸零：區域是空的 → 進入時間＝計時器；停留秒數＝計時器 − 進入時間',
       '⑥ 停滿：正在選而且 0.4 秒內看過手 → 準星定位、換進度圈造型、顯示；停留秒數 > 3 → 動作＝區域。不然就隱藏'],
      [[D['綠旗'], '動作偵測：當綠旗被點擊']]],
    ['動作偵測：校正', '「等玩家動作」一開始會廣播「校正」。這裡把起點重記、區域清空、進入時間重算、正在選＝1：',
      ['選之前手停在哪裡都不算，準星會回到正中間'], [[D['校正'], '動作偵測：當收到 校正']]],
    ['動作偵測：選好了', '選好了 → 正在選＝0，準星和進度圈藏起來，看故事時亂動手也不會選到。',
      ['鍵盤 ← → 保留原樣：按了馬上選（救急、老師測試用）'], [[D['選好了'], '動作偵測：當收到 選好了']]],
  ];
  var sl = document.getElementById('stepList');
  STEPS.forEach(function (s, i) {
    var el = document.createElement('div'); el.className = 'step';
    el.innerHTML = '<h3><span class="no">' + (i + 1) + '</span>' + esc(s[0]) + '</h3><p>' + esc(s[1]) + '</p><ul>' +
      s[2].map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
    if (s[3].length) {
      var w = document.createElement('div'); w.className = 'blks';
      s[3].forEach(function (p) { w.appendChild(blk(p[0], p[1])); }); el.appendChild(w);
    }
    sl.appendChild(el);
  });

  // ---------------------------------------------------------------- 完整程式（分頁）
  var TABS = [
    ['動作偵測', [[D['綠旗'], '當綠旗被點擊'], [D['校正'], '當收到 校正'], [D['選好了'], '當收到 選好了'],
                [D['鍵盤left arrow'], '鍵盤 ←'], [D['鍵盤right arrow'], '鍵盤 →']]],
    ['停留區', [[Z['初始化'], '初始化'], [Z['校正'], '校正'], [Z['選好了'], '選好了']]],
    ['舞台（沒改）', [[B['等玩家動作'], '定義 等玩家動作（和練習 8 一樣）'], [B['導演表'], '導演表（和練習 8 一樣）']]],
  ];
  var tabs = document.getElementById('codeTabs'), cbox = document.getElementById('codeBox');
  function show(i) {
    [].forEach.call(tabs.children, function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    cbox.innerHTML = ''; var w = document.createElement('div'); w.className = 'blks';
    TABS[i][1].forEach(function (p) { w.appendChild(blk(p[0], p[1])); }); cbox.appendChild(w);
  }
  TABS.forEach(function (t, i) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = t[0];
    b.addEventListener('click', function () { show(i); }); tabs.appendChild(b);
  });
  show(0);

  // ---------------------------------------------------------------- 常見錯誤
  var OOPS = [
    ['造型換成 (四捨五入 …) 直接放數字', 'Scratch 會當成「第幾個造型」：0 會變成最後一個造型，進度圈全亂。要用「字串組合 準星 (…)」變成造型名稱。'],
    ['校正沒有把「區域」清空、「進入時間」重算', '上一題選完，手剛好被擋住一下（0.4 秒內），區域還是「右」、進入時間還是好幾秒前 → 下一題一開始就自動選右。'],
    ['看不到手就馬上把區域清空', '攝影機常常漏一格，玩家停到 2.9 秒就被歸零，會覺得「怎麼都選不到」。要超過 0.4 秒才清空。'],
    ['用「計時器重置」來算停留', '計時器只有一個，別的程式（例如遊戲時間）也在用。用「進入時間＝計時器」記下來再相減，誰都不會被弄亂。'],
    ['框的位置和判斷的數字不一致', '把 120 改成 100，卻沒把停留區的框畫寬 → 準星看起來在框裡卻不算。改數字時兩邊一起改。'],
    ['沒有「正在選」', '看故事時準星和進度圈一直出現在畫面上；更糟的是，如果有人把「等玩家動作」裡的「動作設為空」拿掉，看故事時就會被選到。'],
  ];
  document.getElementById('oopsList').innerHTML = OOPS.map(function (o) {
    return '<details><summary>' + esc(o[0]) + '</summary><p>' + esc(o[1]) + '</p></details>';
  }).join('');

  // ---------------------------------------------------------------- 小實驗（和 .sb3 同一套算法）
  var cv = document.getElementById('labStage'), g = cv.getContext('2d');
  var hand = document.getElementById('hand'), out = document.getElementById('handOut'), read = document.getElementById('read');
  var glitch = document.getElementById('glitch'), lostBtn = document.getElementById('lost');
  var S = { base: 0, cx: 0, zone: '', enter: 0, stay: 0, last: -1, picking: true, lost: false, msg: '', msgT: 0, choice: '' };
  var now = function () { return performance.now() / 1000; };
  function calibrate() { S.base = +hand.value; S.cx = 0; S.zone = ''; S.enter = now(); S.picking = true; S.msg = ''; }
  calibrate();
  hand.addEventListener('input', function () { out.textContent = (+hand.value).toFixed(2); });
  document.getElementById('reset').addEventListener('click', calibrate);
  function hold(on) { S.lost = on; lostBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  lostBtn.addEventListener('pointerdown', function () { hold(true); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (e) { lostBtn.addEventListener(e, function () { hold(false); }); });
  lostBtn.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } });
  lostBtn.addEventListener('keyup', function () { hold(false); });
  cv.addEventListener('pointermove', function (e) {
    var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 480 - 240;
    hand.value = Math.max(-2.5, Math.min(2.5, x / 100 + S.base)); out.textContent = (+hand.value).toFixed(2);
  });

  var PAL = { blue: '#3E8FC8', orange: '#E8743B', ink: '#3F3327', pink: '#FF4FA3', green: '#2FBF71' };
  function X(sx) { return sx + 240; }
  function draw(show, k) {
    var dark = matchMedia('(prefers-color-scheme: dark)').matches;
    g.clearRect(0, 0, 480, 200);
    g.fillStyle = dark ? '#2A2340' : '#E8F4EC'; g.fillRect(0, 0, 480, 200);
    var y = 100;
    g.strokeStyle = dark ? '#6A5E8E' : '#FFFFFF'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(X(-112), y); g.lineTo(X(112), y); g.stroke();
    [[-235, PAL.blue, '← 左', '左'], [120, PAL.orange, '右 →', '右']].forEach(function (b) {
      g.globalAlpha = S.zone === b[3] ? .95 : .7; g.fillStyle = b[1];
      g.beginPath(); g.roundRect(X(b[0]), y - 38, 115, 76, 8); g.fill();
      g.globalAlpha = 1; g.strokeStyle = PAL.ink; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 22px "Microsoft JhengHei",sans-serif';
      g.fillText(b[2], X(b[0] + 57.5), y + 2); g.font = 'bold 14px "Microsoft JhengHei",sans-serif'; g.fillText('停 3 秒', X(b[0] + 57.5), y + 26);
    });
    g.fillStyle = dark ? '#B9B0D3' : '#5E5676'; g.font = '13px sans-serif'; g.textAlign = 'center';
    g.fillText('−120', X(-120), 188); g.fillText('0', X(0), 188); g.fillText('120', X(120), 188);
    if (show) {
      var cx = X(Math.max(-240, Math.min(240, S.cx)));
      for (var i = 0; i < 6; i++) {
        g.beginPath(); g.strokeStyle = i < k ? PAL.green : 'rgba(255,255,255,.75)'; g.lineWidth = 7;
        var a0 = (i * 60 + 3 - 90) * Math.PI / 180, a1 = (i * 60 + 57 - 90) * Math.PI / 180;
        g.arc(cx, y, 25, a0, a1); g.stroke();
      }
      g.beginPath(); g.arc(cx, y, 14, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke();
      g.strokeStyle = PAL.pink; g.lineWidth = 4; g.stroke();
      g.beginPath(); [[0, -22, 0, -12], [0, 12, 0, 22], [-22, 0, -12, 0], [12, 0, 22, 0]].forEach(function (l) {
        g.moveTo(cx + l[0], y + l[1]); g.lineTo(cx + l[2], y + l[3]); }); g.stroke();
    }
    if (S.msg) {
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(140, 8, 200, 34);
      g.fillStyle = '#fff'; g.font = 'bold 20px "Microsoft JhengHei",sans-serif'; g.fillText(S.msg, 240, 32);
    }
  }
  function tick() {
    var t = now();
    var seen = !S.lost && !(glitch.checked && (t % 1) < 0.2);
    if (seen) {
      S.last = t; S.cx = (+hand.value - S.base) * 100;
      S.zone = S.cx < -120 ? '左' : S.cx > 120 ? '右' : '';
    } else if (t - S.last > 0.4) S.zone = '';
    if (S.zone === '') S.enter = t;
    S.stay = t - S.enter;
    var show = S.picking && t - S.last < 0.4, k = Math.round(S.stay * 2);
    if (show && S.stay > 3) {
      S.choice = S.zone; S.picking = false; S.msg = '選到「' + S.zone + '」！'; S.msgT = t;
    }
    if (!S.picking && t - S.msgT > 1.8) calibrate();          // 故事演完，下一次等玩家動作又校正
    draw(show, Math.min(6, k));
    read.innerHTML = '<span>游標x <b>' + Math.round(S.cx) + '</b></span><span>區域 <b>' + (S.zone || '（空的）') +
      '</b></span><span>停留秒數 <b>' + S.stay.toFixed(1) + '</b></span><span>正在選 <b>' + (S.picking ? 1 : 0) +
      '</b></span><span>選擇 <b>' + (S.choice || '—') + '</b></span>';
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
