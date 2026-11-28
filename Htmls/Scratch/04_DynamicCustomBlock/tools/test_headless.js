// headless scratch-vm 測試（解答版的動作與流程；練習版只檢查能載入、能跑）
//   set NODE_PATH=..\..\20260930_學生Scratch作品解析\tools\node_modules
//   node tools/test_headless.js            → 結果寫到 tools/test_out/headless.json
// 「碰到鼠標」需要 renderer，headless 測不到 → 點擊、懸停放在 test_web.py（Playwright）測。
const fs = require('fs'), path = require('path');
const VM = require('scratch-vm');
const ROOT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let patched = false;

// 沿用 Scratch 函式庫 test_library.js 的 fakeRender：沒有 renderer 時，看得見的角色有變化就要求重畫，
// 否則「重複直到」一格會跑幾千次，動畫瞬間結束。
function fakeRender(vm) {
  const rt = vm.runtime;
  const orig = rt.requestTargetsUpdate.bind(rt);
  rt.requestTargetsUpdate = t => { orig(t); if (t.visible && !t.isStage) rt.requestRedraw(); };
  if (patched) return;
  const proto = Object.getPrototypeOf(rt.targets.find(t => !t.isStage));
  const setSize = proto.setSize, setEffect = proto.setEffect;
  proto.setSize = function (size) {
    if (this.renderer || this.isStage) return setSize.call(this, size);
    this.size = Math.min(490, Math.max(5, size));
    if (this.visible) this.runtime.requestRedraw();
    this.runtime.requestTargetsUpdate(this);
  };
  proto.setEffect = function (name, v) { setEffect.call(this, name, v); if (this.visible) this.runtime.requestRedraw(); };
  patched = true;
}

async function open(rel, flag = true) {
  const vm = new VM();
  const errs = [];
  const oe = console.error; console.error = (...a) => errs.push(a.join(' '));
  await vm.loadProject(fs.readFileSync(path.join(ROOT, rel)));
  console.error = oe;
  fakeRender(vm);
  const rt = vm.runtime, stage = rt.getTargetForStage();
  const T = {
    vm, rt, errs, stage,
    sp: n => rt.targets.find(t => !t.isStage && t.isOriginal && t.getName() === n),
    clones: n => rt.targets.filter(t => !t.isStage && !t.isOriginal && t.getName() === n),
    gv: n => { const v = Object.values(stage.variables).find(q => q.name === n); return v && v.value; },
    lv: (t, n) => { const v = Object.values(t.variables).find(q => q.name === n); return v && v.value; },
    cos: t => t.getCostumes()[t.currentCostume].name,
    bg: () => stage.getCostumes()[stage.currentCostume].name,
    say: t => { const s = t.getCustomState('Scratch.looks'); return s && s.text ? String(s.text) : ''; },
    send: m => rt.startHats('event_whenbroadcastreceived', { BROADCAST_OPTION: m }),
    async press(k, ms = 80) { vm.postIOData('keyboard', { key: k, isDown: true }); await sleep(ms); vm.postIOData('keyboard', { key: k, isDown: false }); await sleep(30); },
    async until(fn, ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return Date.now() - t0; await sleep(15); } return -1; },
    vol: t => t.volume,
  };
  vm.start();
  if (flag) vm.greenFlag();
  await sleep(100);
  return T;
}

function close(T) { T.vm.stopAll(); if (T.rt.quit) T.rt.quit(); }

const R = { checks: [], ok: 0, fail: 0 };
function check(name, cond, detail) {
  R.checks.push({ name, pass: !!cond, detail: detail === undefined ? '' : detail });
  if (cond) R.ok++; else R.fail++;
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (detail !== undefined ? '　' + JSON.stringify(detail) : ''));
}
const r1 = x => Math.round(x * 10) / 10;

async function main() {
  // ---------------- 練習版：載入、跑 1.5 秒沒有錯誤
  console.log('■ 練習版載入');
  for (const f of fs.readdirSync(path.join(ROOT, '練習')).filter(f => f.endsWith('.sb3'))) {
    const T = await open('練習/' + f);
    await sleep(1500);
    check('練習載入：' + f, T.errs.length === 0, T.errs.slice(0, 2));
    close(T);
  }

  // ---------------- 第 3 課 平滑移動
  console.log('■ 第3課 平滑移動');
  {
    const T = await open('解答/第3課_平滑移動_解答.sb3');
    const s = T.sp('題目卡');
    const targets = [[-100, 60], [100, 60], [0, -50]];
    for (const [x, y] of targets) {
      const xs = [];
      await T.press(' ');
      const t0 = Date.now();
      let ms = -1;
      while (Date.now() - t0 < 4000) { xs.push(s.x); if (s.x === x && s.y === y) { ms = Date.now() - t0; break; } await sleep(30); }
      // 每段越走越慢：前 3 次取樣的移動量 > 後面
      const d = xs.slice(1).map((v, i) => Math.abs(v - xs[i])).filter(v => v > 0);
      check(`空白鍵 → 平滑移到 (${x}, ${y})`, ms > 0, { 毫秒: ms, 最後: [r1(s.x), r1(s.y)] });
      if (x !== xs[0]) check(`  先快後慢 (${x}, ${y})`, d.length >= 3 && d[0] > d[d.length - 1], d.slice(0, 4).map(r1));
    }
    close(T);
  }

  // ---------------- 第 4 課 故事卡
  console.log('■ 第4課 故事卡');
  {
    const T = await open('解答/第4課_故事卡_解答.sb3');
    const s = T.sp('故事卡');
    const seen = [];
    let minGhostAtCenter = 100;
    const t0 = Date.now();
    while (Date.now() - t0 < 12000) {
      if (s.visible) {
        const c = T.cos(s);
        if (!seen.length || seen[seen.length - 1] !== c) seen.push(c);
        if (Math.abs(s.y) < 1) minGhostAtCenter = Math.min(minGhostAtCenter, s.effects.ghost);
      }
      if (seen.length === 3 && !s.visible) break;
      await sleep(20);
    }
    const total = Date.now() - t0;
    check('三張故事卡依序出現 1→2→3', seen.join() === '1,2,3', seen);
    check('停在中間時完全看得到（幻影 0）', minGhostAtCenter === 0, minGhostAtCenter);
    check('播完後藏起來、幻影還原 0', !s.visible && s.effects.ghost === 0, { 毫秒: total });
    close(T);
  }

  // ---------------- 第 5 課 Q彈
  console.log('■ 第5課 Q彈出現');
  {
    const T = await open('解答/第5課_Q彈出現_解答.sb3');
    const s = T.sp('標題');
    const sizes = [], dirs = [];
    const t0 = Date.now();
    await T.until(() => s.visible, 2000);
    let done = -1;
    while (Date.now() - t0 < 5000) {
      sizes.push(s.size); dirs.push(s.direction);
      if (s.size === 100 && s.effects.ghost === 0 && sizes.length > 5) { done = Date.now() - t0; break; }
      await sleep(20);
    }
    const mx = Math.max(...sizes);
    const afterMax = sizes.slice(sizes.indexOf(mx));
    check('從 50% 開始變大（取樣間隔 20 毫秒，第一筆可能已長大一格）', Math.min(...sizes) <= 65, r1(Math.min(...sizes)));
    check('衝過頭（最大 > 105%）', mx > 105, r1(mx));
    check('彈回來（衝過頭後小於 100%）', Math.min(...afterMax) < 100, r1(Math.min(...afterMax)));
    check('最後停在 100%、幻影 0', done > 0, { 毫秒: done });
    await sleep(1500);
    const d2 = [];
    for (let i = 0; i < 60; i++) { d2.push(s.direction); await sleep(40); }
    check('之後一直左右搖擺（約 80～100 度）', Math.max(...d2) - Math.min(...d2) > 5 && Math.min(...d2) >= 79 && Math.max(...d2) <= 101,
      [r1(Math.min(...d2)), r1(Math.max(...d2))]);
    close(T);
  }

  // ---------------- 第 6 課 選單與廣播（點擊在 Playwright 測；這裡直接送廣播）
  console.log('■ 第6課 選單與廣播');
  {
    const T = await open('解答/第6課_選單與廣播_解答.sb3');
    await sleep(500);
    const names = ['標誌', '遊戲2按鈕', '遊戲1按鈕', '音樂按鈕'];
    check('綠旗 → 選單背景', T.bg() === '選單', T.bg());
    check('選單 4 層都出現', names.every(n => T.sp(n).visible), names.map(n => [n, T.sp(n).y]));
    T.send('選單消失'); T.send('遊戲1'); await sleep(400);
    check('遊戲1：背景換成遊戲、選單藏起來、題目卡和回選單出現',
      T.bg() === '遊戲' && names.every(n => !T.sp(n).visible) && T.sp('遊戲1畫面').visible && T.sp('回選單').visible);
    T.send('遊戲結束'); T.send('選單'); await sleep(400);
    check('回選單：遊戲畫面藏起來、選單回來', !T.sp('遊戲1畫面').visible && !T.sp('回選單').visible && T.sp('標誌').visible && T.bg() === '選單');
    T.send('選單消失'); T.send('遊戲2'); await sleep(400);
    check('遊戲2：卡片出現、造型 1', T.sp('遊戲2畫面').visible && T.cos(T.sp('遊戲2畫面')) === '1');
    const thr = T.rt.threads.filter(t => t.target === T.stage).length;
    check('舞台只剩一首背景音樂在跑（停止其它程式有效）', thr <= 1, thr);
    // 音樂開關
    Object.values(T.stage.variables).find(v => v.name === '音樂').value = 0;
    T.send('音樂開關'); await sleep(200);
    check('音樂＝0 → 舞台與角色音量 0', T.stage.volume === 0 && T.sp('回選單').volume === 0 && T.sp('遊戲1按鈕').volume === 0,
      [T.stage.volume, T.sp('回選單').volume]);
    Object.values(T.stage.variables).find(v => v.name === '音樂').value = 1;
    T.send('音樂開關'); await sleep(200);
    check('音樂＝1 → 音量回到 100', T.stage.volume === 100, T.stage.volume);
    close(T);
  }

  // ---------------- 第 7 課 分身選單
  console.log('■ 第7課 分身選單');
  {
    const T = await open('解答/第7課_進階_分身選單_解答.sb3');
    await sleep(2500);
    const ys = () => T.clones('選單').map(c => [T.cos(c), r1(c.y)]).sort();
    check('選單：4 個分身', T.clones('選單').length === 4, T.clones('選單').length);
    check('平滑升到 63／11／−41／−93', JSON.stringify(ys()) === JSON.stringify([['1', 63], ['2', 11], ['3', -41], ['4', -93]]), ys());
    for (let i = 0; i < 3; i++) { T.send('選單消失'); await sleep(100); T.send('選單'); await sleep(700); }
    check('選單來回 3 次，分身還是 4 個（擋住了「分身也會收到廣播」）', T.clones('選單').length === 4, T.clones('選單').length);
    T.send('選單消失'); T.send('遊戲1'); await sleep(500);
    const g = T.clones('遊戲1');
    check('遊戲1：○ ✕ 兩個分身在下面', g.length === 2 && g.map(c => [T.cos(c), c.x, c.y]).sort().join() === 'O,-99,-130,X,99,-130', g.map(c => [T.cos(c), c.x, c.y]));
    check('選單分身都刪掉了', T.clones('選單').length === 0);
    T.send('答對'); await sleep(150);
    const conf = T.clones('遊戲1').filter(c => T.cos(c) === '彩帶').length;
    check('答對：撒出 20 個彩帶、○ ✕ 刪除', conf === 20 && T.clones('遊戲1').length === 20, conf);
    check('題目卡換成「結束」', T.cos(T.sp('遊戲1')) === '結束');
    const gone = await T.until(() => T.clones('遊戲1').length === 0, 4000);
    check('彩帶掉出畫面後自己刪除', gone >= 0, { 毫秒: gone });
    const back = await T.until(() => T.bg() === '選單' && T.clones('選單').length === 4, 4000);
    check('2 秒後自動回選單', back >= 0 && !T.sp('遊戲1').visible, { 毫秒: back });
    close(T);
  }

  // ---------------- 第 8 課 停止後的封面
  console.log('■ 第8課 停止後的封面');
  {
    const T = await open('解答/第8課_進階_停止後的封面_解答.sb3', false);
    const c = T.sp('封面');
    await sleep(600);
    check('還沒按綠旗：封面在（載入時就觸發）', c.visible, c.visible);
    T.vm.greenFlag();
    await sleep(300);
    let shown = 0;
    for (let i = 0; i < 100; i++) { if (c.visible) shown++; await sleep(20); }
    check('程式在跑：封面一直沒出現', shown === 0 && !c.visible, shown);
    T.vm.stopAll();
    const ms = await T.until(() => c.visible && c.effects.ghost === 0, 2000);
    check('按停止 → 封面淡入出現', ms >= 0, { 毫秒: ms });
    const ok2 = await T.until(() => T.clones('封面').length === 2 && T.clones('封面').every(k => k.x === 0 && k.y === 0), 3000);
    check('兩行字（分身）滑到正中間', ok2 >= 0, T.clones('封面').map(k => [k.getCostumes()[k.currentCostume].name, Math.round(k.x), Math.round(k.y)]));
    T.vm.greenFlag(); await sleep(200);
    check('再按綠旗 → 封面藏起來、字卡分身刪除', !c.visible && T.clones('封面').length === 0);
    close(T);
  }

  fs.mkdirSync(path.join(__dirname, 'test_out'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'test_out', 'headless.json'), JSON.stringify(R, null, 1));
  console.log(`\n通過 ${R.ok}／${R.ok + R.fail}`);
  process.exit(R.fail ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
