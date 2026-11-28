# -*- coding: utf-8 -*-
"""比對每個素材「原始 SVG」與「轉成節點後」在 Chromium 畫出來是否一樣（產生器 check_outline.py 的做法）。

    python tools/check_assets.py      → 列出每個造型的差異像素比例，並把差異大的並排存到 test_out/outline_diff/
產生器的 check_outline.py 遇到 0×0 的空白造型會當掉，所以這裡另外寫、跳過空白造型。
"""
import base64, json, os, sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', '20260923_Scratch專案產生器'))
import svg_outline

A = os.path.join(HERE, '素材')
OUT = os.path.join(HERE, 'test_out', 'outline_diff')
os.makedirs(OUT, exist_ok=True)
MAN = json.load(open(os.path.join(A, 'manifest.json'), encoding='utf-8'))

JS = """async ([a, b]) => {
  const load = s => new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = bad; im.src = s; });
  const [ia, ib] = [await load(a), await load(b)];
  const w = ia.naturalWidth, h = ia.naturalHeight;
  if (!w || !h) return [0, 0, 0];
  const draw = im => { const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
  const da = draw(ia), db = draw(ib); let diff = 0, ink = 0;
  for (let i = 0; i < da.length; i += 4) {
    const d = Math.abs(da[i]-db[i]) + Math.abs(da[i+1]-db[i+1]) + Math.abs(da[i+2]-db[i+2]);
    if (da[i] + da[i+1] + da[i+2] < 740 || db[i] + db[i+1] + db[i+2] < 740) ink++;
    if (d > 120) diff++;
  }
  return [w * h, ink, diff];
}"""


def uri(s): return 'data:image/svg+xml;base64,' + base64.b64encode(s.encode('utf-8')).decode()


def main():
    rows = []
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(); pg.set_content('<html></html>')
        for t, v in MAN.items():
            for c in v['costumes']:
                if c['fmt'] != 'svg':
                    continue
                src = open(os.path.join(A, c['file']), encoding='utf-8').read()
                out = svg_outline.outline(src)
                area, ink, diff = pg.evaluate(JS, [uri(src), uri(out)])
                if not area:
                    continue
                pct = 100 * diff / max(ink, 1)
                rows.append((t, c['name'], ink, diff, pct))
                if pct > 1:
                    html = '<body style="margin:0;display:flex;gap:8px;background:#fff">' \
                           f'<img src="{uri(src)}"><img src="{uri(out)}"></body>'
                    pg2 = b.new_page(); pg2.set_content(html); pg2.wait_for_timeout(200)
                    pg2.screenshot(path=os.path.join(OUT, f'{t}_{c["name"]}.png'), full_page=True); pg2.close()
        b.close()
    for r in rows:
        print('%s %-6s %-8s 有圖像素 %7d  差異 %6d（%5.1f%%）' % ('✗' if r[4] > 1 else '✓', r[0], r[1], r[2], r[3], r[4]))
    bad = [r for r in rows if r[4] > 1]
    print('共 %d 個造型，差異 > 1%%：%d 個' % (len(rows), len(bad)))


if __name__ == '__main__':
    main()
