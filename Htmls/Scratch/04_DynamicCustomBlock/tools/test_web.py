# -*- coding: utf-8 -*-
"""在真的 Scratch 播放器（SB3轉網頁工具 轉出的網頁）裡測「點擊」「懸停」，並截圖看玩家看到的畫面。

    先轉網頁（見 README 驗證流程），再執行：python tools/test_web.py
    結果：tools/test_out/web_result.json、截圖 tools/test_out/shots/*.png
headless VM 沒有 renderer，「碰到鼠標」永遠是 false，所以點擊與懸停只能在這裡測。
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, 'test_out', 'web')
SHOTS = os.path.join(HERE, 'test_out', 'shots')
os.makedirs(SHOTS, exist_ok=True)
R = {'checks': [], 'ok': 0, 'fail': 0}


def check(name, cond, detail=None):
    R['checks'].append({'name': name, 'pass': bool(cond), 'detail': detail})
    R['ok' if cond else 'fail'] += 1
    print(('  ✓ ' if cond else '  ✗ ') + name + ('' if detail is None else '　' + json.dumps(detail, ensure_ascii=False)))


JS = {
    'sp': """n => { const t = window.vm.runtime.targets.find(t => !t.isStage && t.isOriginal && t.getName() === n);
                return t && {x: t.x, y: t.y, size: Math.round(t.size*10)/10, vis: t.visible, cos: t.getCostumes()[t.currentCostume].name,
                bright: t.effects.brightness, ghost: t.effects.ghost, vol: t.volume,
                vars: Object.fromEntries(Object.values(t.variables).map(v => [v.name, v.value]))}; }""",
    'clones': """n => window.vm.runtime.targets.filter(t => !t.isStage && !t.isOriginal && t.getName() === n)
                .map(t => ({x: Math.round(t.x), y: Math.round(t.y), size: Math.round(t.size), cos: t.getCostumes()[t.currentCostume].name}))""",
    'bg': "() => { const s = window.vm.runtime.getTargetForStage(); return s.getCostumes()[s.currentCostume].name; }",
    'gv': "n => Object.values(window.vm.runtime.getTargetForStage().variables).find(v => v.name === n).value",
    'stagevol': "() => window.vm.runtime.getTargetForStage().volume",
}


class Page:
    def __init__(self, browser, lesson):
        self.pg = browser.new_page(viewport={'width': 1000, 'height': 1000})
        self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append(str(e)))
        self.pg.on('console', lambda m: m.type == 'error' and self.errs.append(m.text))
        self.pg.goto('file:///' + os.path.join(WEB, lesson, 'index.html').replace('\\', '/'))
        self.pg.wait_for_function('window.__ready === true', timeout=60000)
        self.cv = self.pg.locator('#stage')
        self.box = self.cv.bounding_box()
        self.lesson = lesson

    def at(self, x, y):
        b = self.box
        return b['x'] + (x + 240) * b['width'] / 480, b['y'] + (180 - y) * b['height'] / 360

    def move(self, x, y, wait=0.25):
        self.pg.mouse.move(*self.at(x, y)); time.sleep(wait)

    def click(self, x, y, hold=0.15, after=0.4):
        self.move(x, y, 0.25)
        self.pg.mouse.down(); time.sleep(hold); self.pg.mouse.up(); time.sleep(after)

    def go(self, wait=0.6):
        self.pg.click('#btnGo'); self.move(235, 175, wait)

    def ev(self, k, *a): return self.pg.evaluate(JS[k], *a) if a else self.pg.evaluate(JS[k])

    def key(self, k, hold=0.18):
        self.cv.focus(); self.pg.keyboard.down(k); time.sleep(hold); self.pg.keyboard.up(k)

    def shot(self, name): self.cv.screenshot(path=os.path.join(SHOTS, f'{self.lesson}_{name}.png'))


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])

        print('■ 第1課 點一下才算')
        P = Page(b, 'L1'); P.go(1)
        P.click(-110, -20); c1 = P.ev('sp', '正確寫法')['vars']['次數']
        P.click(-110, -20, hold=1.2); c2 = P.ev('sp', '正確寫法')['vars']['次數']
        check('正確寫法：點一下 +1，按住 1.2 秒再放開也只 +1', (c1, c2) == (1, 2), [c1, c2])
        P.click(110, -20, hold=0.15); d1 = P.ev('sp', '錯誤示範')['vars']['次數']
        P.click(110, -20, hold=1.2); d2 = P.ev('sp', '錯誤示範')['vars']['次數']
        check('錯誤示範：點一下就加好幾次、按住一直加', d1 > 1 and d2 - d1 > 10, [d1, d2])
        P.shot('點擊後'); check('第1課 沒有錯誤', not P.errs, P.errs[:2]); P.pg.close()

        print('■ 第2課 按鈕動態')
        P = Page(b, 'L2'); P.go(0.8)
        s0 = P.ev('sp', '按鈕')
        P.move(0, 0, 1.0); s1 = P.ev('sp', '按鈕'); P.shot('懸停')
        P.move(220, 160, 1.0); s2 = P.ev('sp', '按鈕')
        check('滑鼠移上去：慢慢變成 110%、亮度 10', abs(s1['size'] - 110) < 1 and s1['bright'] == 10, [s0['size'], s1['size'], s1['bright']])
        check('滑鼠移開：回到 100%、亮度 0', abs(s2['size'] - 100) < 1 and s2['bright'] == 0, [s2['size'], s2['bright']])
        check('第2課 沒有錯誤', not P.errs, P.errs[:2]); P.pg.close()

        print('■ 第3～5課 截圖')
        P = Page(b, 'L3'); P.go(0.6); P.shot('開始'); P.key(' '); time.sleep(1.2); P.shot('移到第1點')
        s = P.ev('sp', '題目卡'); check('第3課：網頁版也平滑移到 (−100, 60)', (s['x'], s['y']) == (-100, 60), [s['x'], s['y']])
        check('第3課 沒有錯誤', not P.errs, P.errs[:2]); P.pg.close()
        P = Page(b, 'L4'); P.go(1.8); P.shot('第1張停住')
        s = P.ev('sp', '故事卡'); check('第4課：第 1 張滑到中間停住', s['vis'] and s['cos'] == '1' and abs(s['y']) < 1, [s['cos'], s['y']])
        check('第4課 沒有錯誤', not P.errs, P.errs[:2]); P.pg.close()
        P = Page(b, 'L5'); P.go(0.75); P.shot('彈出中'); time.sleep(1.6); P.shot('搖擺')
        s = P.ev('sp', '標題'); check('第5課：網頁版也停在 100%', s['size'] == 100 and s['ghost'] == 0, s['size'])
        check('第5課 沒有錯誤', not P.errs, P.errs[:2]); P.pg.close()

        print('■ 第6課 選單與廣播（真的用滑鼠點）')
        P = Page(b, 'L6'); P.go(0.8); P.shot('選單')
        check('選單出現', P.ev('bg') == '選單' and P.ev('sp', '遊戲1按鈕')['vis'])
        P.move(0, -40, 0.8); P.shot('懸停遊戲1'); check('懸停遊戲1按鈕會變大', P.ev('sp', '遊戲1按鈕')['size'] > 105)
        P.click(0, -40, after=0.8); P.shot('遊戲1')
        check('點遊戲1按鈕 → 遊戲1畫面', P.ev('bg') == '遊戲' and P.ev('sp', '遊戲1畫面')['vis'] and not P.ev('sp', '遊戲1按鈕')['vis'])
        P.click(-185, -140, after=0.8)
        check('點左下箭頭 → 回選單', P.ev('bg') == '選單' and not P.ev('sp', '遊戲1畫面')['vis'] and P.ev('sp', '標誌')['vis'])
        P.click(0, 15, after=0.8)
        check('點遊戲2按鈕 → 遊戲2卡片', P.ev('bg') == '遊戲' and P.ev('sp', '遊戲2畫面')['vis'])
        P.click(150, 100); P.click(-60, -60)
        check('點卡片兩下 → 第 3 張', P.ev('sp', '遊戲2畫面')['cos'] == '3', P.ev('sp', '遊戲2畫面')['cos']); P.shot('遊戲2')
        P.click(-185, -140, after=0.8)
        check('點回選單箭頭不會翻卡', P.ev('sp', '遊戲2畫面')['cos'] == '3' and P.ev('bg') == '選單')
        P.click(0, -90, after=0.5); P.shot('音樂關')
        check('點音樂按鈕 → 音樂 0、舞台與按鈕音量 0', P.ev('gv', '音樂') in (0, '0') and P.ev('stagevol') == 0 and P.ev('sp', '遊戲1按鈕')['vol'] == 0,
              [P.ev('gv', '音樂'), P.ev('stagevol')])
        P.click(0, -90, after=0.5)
        check('再點一次 → 音樂 1、音量 100', P.ev('gv', '音樂') in (1, '1') and P.ev('stagevol') == 100)
        check('第6課 沒有錯誤', not P.errs, P.errs[:2]); P.pg.close()

        print('■ 第7課 分身選單（真的用滑鼠點）')
        P = Page(b, 'L7'); P.go(2.5); P.shot('選單')
        cl = P.ev('clones', '選單')
        check('4 個分身按鈕到位', sorted((c['cos'], c['y']) for c in cl) == [('1', 63), ('2', 11), ('3', -41), ('4', -93)], cl)
        P.click(0, -41, after=0.8); P.shot('遊戲1')
        check('點分身「遊戲1」→ 遊戲1、選單分身刪光', P.ev('bg') == '遊戲' and not P.ev('clones', '選單'))
        P.click(99, -130, after=0.4); P.shot('按叉叉')
        check('點 ✕ → 變成「沒有這個選項」', any(c['cos'] == 'X2' for c in P.ev('clones', '遊戲1')), P.ev('clones', '遊戲1'))
        P.click(-99, -130, after=0.25); P.shot('答對彩帶')
        n = sum(1 for c in P.ev('clones', '遊戲1') if c['cos'] == '彩帶')
        check('點 ○ → 答對、撒彩帶、題目換成「結束」', n >= 15 and P.ev('sp', '遊戲1')['cos'] == '結束', n)
        time.sleep(3)
        check('2 秒後自動回選單、4 個分身', P.ev('bg') == '選單' and len(P.ev('clones', '選單')) == 4)
        P.click(0, 11, after=0.8)
        check('點分身「遊戲2」→ 遊戲2', P.ev('sp', '遊戲2畫面')['vis'])
        P.click(-185, -140, after=2.2)
        P.click(0, -93, after=0.5)
        check('點分身「音樂」→ 音樂 0', P.ev('gv', '音樂') in (0, '0') and P.ev('stagevol') == 0)
        check('第7課 沒有錯誤', not P.errs, P.errs[:2]); P.pg.close()

        print('■ 第8課 停止後的封面')
        P = Page(b, 'L8'); time.sleep(0.8); P.shot('載入時')
        check('載入後（還沒按綠旗）封面在', P.ev('sp', '封面')['vis'])
        P.go(2.0); P.shot('執行中')
        check('執行中封面不見', not P.ev('sp', '封面')['vis'])
        P.pg.click('#btnStop'); time.sleep(1.0); P.shot('按停止後')
        s = P.ev('sp', '封面')
        check('按紅色停止鈕 → 封面淡入', s['vis'] and s['ghost'] == 0, s['ghost'])
        check('第8課 沒有錯誤', not P.errs, P.errs[:2]); P.pg.close()

        print('■ 素材挑戰')
        P = Page(b, 'C'); time.sleep(0.8); P.shot('載入')
        check('素材挑戰：載入沒有錯誤、只看到封面', not P.errs and P.ev('sp', '封面')['vis'], P.errs[:2]); P.pg.close()
        b.close()
    json.dump(R, open(os.path.join(HERE, 'test_out', 'web_result.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f"\n通過 {R['ok']}／{R['ok'] + R['fail']}")


if __name__ == '__main__':
    main()
