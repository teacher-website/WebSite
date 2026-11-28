# -*- coding: utf-8 -*-
"""學生網頁／老師網頁：console 錯誤、小實驗互動、拼圖零件、截圖。

    python tools/test_pages.py   → tools/test_out/pages_result.json、截圖 tools/test_out/pages/*.png
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, 'test_out', 'pages'); os.makedirs(OUT, exist_ok=True)
R = {'checks': [], 'ok': 0, 'fail': 0}


def check(name, cond, detail=None):
    R['checks'].append({'name': name, 'pass': bool(cond), 'detail': detail}); R['ok' if cond else 'fail'] += 1
    print(('  ✓ ' if cond else '  ✗ ') + name + ('' if detail is None else '　' + json.dumps(detail, ensure_ascii=False)))


def url(rel): return 'file:///' + os.path.join(ROOT, rel).replace('\\', '/')


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        for scheme in ('light', 'dark'):
            pg = b.new_page(viewport={'width': 1280, 'height': 900}, color_scheme=scheme)
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
            pg.goto(url('index.html')); time.sleep(0.8)
            if scheme == 'light':
                check('學生網頁：沒有錯誤', not errs, errs[:3])
                n = pg.evaluate("[...document.querySelectorAll('[data-pieces]')].map(e => e.querySelectorAll('.bscript').length)")
                check('拼圖零件都畫出來（第1～5、7課）', all(x > 0 for x in n), n)
                gray = pg.evaluate("document.querySelectorAll('[data-pieces] .sb.control .tx').length")
                # 第1課：點「正確」一下 → 1；按住「錯誤」0.5 秒 → 很多
                d = pg.locator('[data-demo=click]'); d.scroll_into_view_if_needed()
                good = d.locator('[data-k=good]').bounding_box(); bad = d.locator('[data-k=bad]').bounding_box()
                pg.mouse.move(good['x'] + 40, good['y'] + 30); time.sleep(0.2); pg.mouse.down(); time.sleep(0.6); pg.mouse.up(); time.sleep(0.2)
                pg.mouse.move(bad['x'] + 40, bad['y'] + 30); time.sleep(0.2); pg.mouse.down(); time.sleep(0.6); pg.mouse.up(); time.sleep(0.2)
                g = int(d.locator('[data-k=gn]').inner_text()); bn = int(d.locator('[data-k=bn]').inner_text())
                check('小實驗1：正確寫法按住 0.6 秒只 +1，錯誤寫法 +很多', g == 1 and bn > 10, [g, bn])
                pg.screenshot(path=os.path.join(OUT, 'l1_demo.png'), clip={**d.bounding_box()})
                # 第2課 懸停
                d = pg.locator('[data-demo=hover]'); d.scroll_into_view_if_needed()
                bb = d.locator('[data-k=btn]').bounding_box(); pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); time.sleep(1)
                check('小實驗2：懸停後尺寸接近 110', '尺寸 110' in d.locator('[data-k=out]').inner_text() or '109.9' in d.locator('[data-k=out]').inner_text(),
                      d.locator('[data-k=out]').inner_text())
                # 第3課 點舞台
                d = pg.locator('[data-demo=smooth]'); d.scroll_into_view_if_needed()
                sb = d.locator('.stagebox').bounding_box(); pg.mouse.click(sb['x'] + sb['width'] * 0.8, sb['y'] + sb['height'] * 0.2); time.sleep(1.3)
                check('小實驗3：點舞台後兩個都到目標', '目標' in d.locator('[data-k=out]').inner_text(), d.locator('[data-k=out]').inner_text())
                pg.screenshot(path=os.path.join(OUT, 'l3_demo.png'), clip={**d.bounding_box()})
                # 第5課 Q彈曲線
                d = pg.locator('[data-demo=q]'); d.scroll_into_view_if_needed()
                t1 = d.locator('[data-k=out]').inner_text()
                d.locator('[data-k=keep]').fill('0.98'); d.locator('[data-k=keep]').dispatch_event('input'); time.sleep(0.2)
                t2 = d.locator('[data-k=out]').inner_text()
                check('小實驗5：預設約 1.4 秒停住；衝勁 0.98 停不下來', '停在 100%' in t1 and '停不下來' in t2, [t1, t2])
                d.locator('[data-k=keep]').fill('0.8'); d.locator('[data-k=keep]').dispatch_event('input')
                pg.screenshot(path=os.path.join(OUT, 'l5_demo.png'), clip={**d.bounding_box()})
                # 第8課 封面
                d = pg.locator('[data-demo=cover]'); d.scroll_into_view_if_needed()
                d.locator('[data-k=go]').click(); time.sleep(1)
                op1 = float(d.locator('[data-k=cover]').evaluate('e => getComputedStyle(e).opacity'))
                d.locator('[data-k=stop]').click(); time.sleep(0.8)
                op2 = float(d.locator('[data-k=cover]').evaluate('e => getComputedStyle(e).opacity'))
                check('小實驗8：綠旗後封面消失、停止後封面出現', op1 == 0 and op2 == 1, [op1, op2])
                pg.screenshot(path=os.path.join(OUT, 'l8_demo.png'), clip={**d.bounding_box()})
                # 自我檢核 → 目錄打勾
                pg.locator('#k1a').check(); pg.locator('#k1b').check(); time.sleep(0.1)
                check('自我檢核全勾 → 目錄變綠', pg.evaluate("document.querySelector('.side a[data-l=l1]').classList.contains('done')"))
                pg.locator('#k1a').uncheck(); pg.locator('#k1b').uncheck()
                # 寬度不爆版
                over = pg.evaluate("document.documentElement.scrollWidth > innerWidth + 2")
                check('沒有橫向捲軸（1280 寬）', not over)
                pg.evaluate('scrollTo(0,0)'); time.sleep(0.2)
            pg.screenshot(path=os.path.join(OUT, f'student_{scheme}_top.png'))
            pg.locator('#l5').scroll_into_view_if_needed(); time.sleep(0.3)
            pg.screenshot(path=os.path.join(OUT, f'student_{scheme}_l5.png'))
            if scheme == 'dark':
                check('學生網頁深色模式：沒有錯誤', not errs, errs[:3])
            pg.close()
        # 手機寬度
        pg = b.new_page(viewport={'width': 400, 'height': 860}); pg.goto(url('index.html')); time.sleep(0.6)
        over = pg.evaluate("[...document.querySelectorAll('main *')].filter(e => e.getBoundingClientRect().right > innerWidth + 2 && !e.closest('.bscript')).length")
        check('手機寬度 400：沒有元素超出畫面（積木圖可左右捲除外）', over == 0, over)
        pg.screenshot(path=os.path.join(OUT, 'student_mobile.png')); pg.close()
        # 老師版
        pg = b.new_page(viewport={'width': 1280, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(url('teacher/index.html')); time.sleep(0.8)
        n = pg.evaluate("[...document.querySelectorAll('#lessons section')].map(s => s.querySelectorAll('.scripts .bscript').length)")
        check('老師網頁：沒有錯誤、8 課解答積木圖都有', not errs and len(n) == 8 and all(x > 0 for x in n), n)
        unk = pg.evaluate("[...document.querySelectorAll('.tx')].map(e => e.textContent).filter(t => /^[a-z]+_[a-z_]+$/.test(t))")
        check('沒有畫成 opcode 的未知積木', not unk, unk[:5])
        pg.screenshot(path=os.path.join(OUT, 'teacher_top.png'))
        pg.locator('#t5').scroll_into_view_if_needed(); time.sleep(0.2); pg.screenshot(path=os.path.join(OUT, 'teacher_l5.png'))
        pg.locator('#t7').scroll_into_view_if_needed(); time.sleep(0.2); pg.screenshot(path=os.path.join(OUT, 'teacher_l7.png'))
        pg.close(); b.close()
    json.dump(R, open(os.path.join(HERE, 'test_out', 'pages_result.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f"\n通過 {R['ok']}／{R['ok'] + R['fail']}")


if __name__ == '__main__':
    main()
