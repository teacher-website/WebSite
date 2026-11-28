# -*- coding: utf-8 -*-
"""把學生原作 .sb3 的素材（造型、背景、音效）抽出來，給 build_sb3.py 用。

    python tools/extract_assets.py

來源：../20261128_練習專案一起進全國/練習專案一起進全國.sb3（學生原作，只讀不改）
輸出：tools/素材/manifest.json ＋ 每個素材檔（檔名用 md5，和 .sb3 裡一樣）
  - 只拿素材，不拿任何程式（學生希望其他組自己理解，不要抄他的程式）。
  - 選單背景上的「程式／繪圖 ＋ 真實姓名」兩行字拿掉（作品裡不放學生姓名）；網頁另外標註「創意來自李子同學」。
"""
import json, os, re, zipfile, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', '20261128_練習專案一起進全國', '練習專案一起進全國.sb3')
OUT = os.path.join(HERE, '素材')


def strip_names(svg):
    """拿掉縮得很小（scale 0.22759）的兩行署名文字。"""
    n0 = svg.count('<text')
    svg = re.sub(r'<text transform="translate\([^)]*\) scale\(0\.22759,0\.22759\)".*?</text>', '', svg, flags=re.S)
    return svg, n0 - svg.count('<text')


def main():
    os.makedirs(OUT, exist_ok=True)
    z = zipfile.ZipFile(SRC)
    p = json.loads(z.read('project.json'))
    man = {}
    removed = 0
    for t in p['targets']:
        name = 'Stage' if t['isStage'] else t['name']
        cs = []
        for c in t['costumes']:
            data = z.read(c['md5ext'])
            if t['isStage'] and c['name'] == '選單':
                s, k = strip_names(data.decode('utf-8'))
                removed += k
                data = s.encode('utf-8')
            fn = hashlib.md5(data).hexdigest() + '.' + c['dataFormat']
            open(os.path.join(OUT, fn), 'wb').write(data)
            cs.append({'name': c['name'], 'file': fn, 'fmt': c['dataFormat'],
                       'cx': c.get('rotationCenterX', 0), 'cy': c.get('rotationCenterY', 0),
                       'res': c.get('bitmapResolution', 1)})
        ss = []
        for s in t['sounds']:
            data = z.read(s['md5ext'])
            open(os.path.join(OUT, s['md5ext']), 'wb').write(data)
            ss.append({'name': s['name'], 'file': s['md5ext'], 'fmt': s['dataFormat'],
                       'rate': s['rate'], 'sampleCount': s['sampleCount']})
        man[name] = {'costumes': cs, 'sounds': ss}
    json.dump(man, open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('角色', len(man), '造型', sum(len(v['costumes']) for v in man.values()),
          '音效', sum(len(v['sounds']) for v in man.values()), '拿掉署名文字', removed, '行')


if __name__ == '__main__':
    main()
