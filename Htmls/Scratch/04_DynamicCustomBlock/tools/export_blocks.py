# -*- coding: utf-8 -*-
"""把 .sb3 的積木轉成網頁積木圖資料（blk.js 格式）。

    python tools/export_blocks.py

輸出：
  assets/pieces.js          學生版：每課要寫的自訂積木「拆開、打亂」的拼圖零件（不給順序）
  teacher/blocks_teacher.js 老師版：每課解答檔的全部程式（照角色分組）
積木圖是從真正的 .sb3 轉出來的，所以網頁上看到的一定等於檔案裡的。
轉換器沿用 20260926_Scratch函式庫_Web/tools/export_blocks.py 的 Conv，這裡補上它沒有的積木。
"""
import glob, json, os, random, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location(
    'lib_export_blocks', os.path.join(ROOT, '..', '20260926_Scratch函式庫_Web', 'tools', 'export_blocks.py'))
_lib = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(_lib)   # 檔名和本檔相同，用路徑載入
Conv = _lib.Conv

EFFECT = {'GHOST': '幻影', 'BRIGHTNESS': '亮度', 'COLOR': '顏色'}
OBJ = {'_mouse_': '鼠標', '_edge_': '邊緣', '_myself_': '自己'}
# 每課學生要自己寫的自訂積木（拼圖零件只出這些）
TARGET_PROCS = {
    1: ['等我被點一下'], 2: ['按鈕動態 %s'], 3: ['平滑移到 x: %s y: %s'], 4: ['故事卡 %s'],
    5: ['Q彈出現', '搖擺'], 7: ['撒彩帶'],
}


class Conv2(Conv):
    def menu(self, blk, key):
        r = super().menu(blk, key)
        if isinstance(r, dict) and 'd' in r:
            r = {'d': OBJ.get(r['d'], r['d'])}
        return r

    def rep(self, i):
        b = self.b[i]; op = b['opcode']
        R = lambda c, t: {'r': {'c': c, 't': t}}
        if op == 'sensing_touchingobject':
            return {'b': {'c': 'sensing', 't': ['碰到', self.menu(b, 'TOUCHINGOBJECTMENU'), '？']}}
        if op == 'operator_mathop':
            f = b['fields']['OPERATOR'][0]
            return R('operators', [{'d': {'abs': '絕對值', 'sin': 'sin'}.get(f, f)}, '數值', self.inp(b, 'NUM')])
        return super().rep(i)

    def stmt(self, i):
        b = self.b[i]; op = b['opcode']
        I = lambda k, kind='n': self.inp(b, k, kind)
        S = lambda c, t, **kw: dict({'k': 'stack', 'c': c, 't': t}, **kw)
        F = lambda k: b['fields'][k][0]
        if op == 'looks_changesizeby':
            return S('looks', ['尺寸改變', I('CHANGE')])
        if op == 'looks_changeeffectby':
            return S('looks', ['圖像效果', {'d': EFFECT.get(F('EFFECT'), F('EFFECT'))}, '改變', I('CHANGE')])
        if op == 'looks_seteffectto':
            return S('looks', ['圖像效果', {'d': EFFECT.get(F('EFFECT'), F('EFFECT'))}, '設為', I('VALUE')])
        if op == 'motion_turnright':
            return S('motion', ['右轉 ↻', I('DEGREES'), '度'])
        if op == 'sound_playuntildone':
            return S('sound', ['播放音效', self.menu(b, 'SOUND_MENU'), '直到結束'])
        if op == 'sound_setvolumeto':
            return S('sound', ['音量設為', I('VOLUME'), '%'])
        if op == 'control_wait_until':
            return S('control', ['等待直到', I('CONDITION', 'b')])
        if op == 'control_stop':
            w = {'all': '全部', 'this script': '這個程式', 'other scripts in sprite': '這個角色的其它程式',
                 'other scripts in stage': '這個舞台的其它程式'}[F('STOP_OPTION')]
            return S('control', ['停止', {'d': w}], k='cap' if F('STOP_OPTION') in ('all', 'this script') else 'stack')
        if op == 'event_whenthisspriteclicked':
            return {'k': 'hat', 'c': 'events', 't': ['當角色被點擊']}
        if op == 'event_whengreaterthan':
            return {'k': 'hat', 'c': 'events', 't': ['當', {'d': '計時器'}, '>', I('VALUE')]}
        if op == 'looks_say':
            return S('looks', ['說出', I('MESSAGE', 's')])
        return super().stmt(i)


def scripts(path):
    """回傳 [(角色, [ (頂層積木id, blk 資料) ... ]) ...]，順序照程式區由上往下。"""
    p = json.loads(zipfile.ZipFile(path).read('project.json'))
    out = []
    for t in p['targets']:
        bl = t['blocks']; c = Conv2(bl)
        tops = sorted([k for k, v in bl.items() if isinstance(v, dict) and v.get('topLevel')],
                      key=lambda k: (bl[k].get('y', 0), bl[k].get('x', 0)))
        items = []
        for k in tops:
            st = c.stack(k)
            items.append((k, st, bl[k]))
        out.append(('舞台' if t['isStage'] else t['name'], items, bl, c))
    return out


def flatten(blocks):
    """把一段程式拆成零件：C 型積木只留外框（裡面空的），其他照原樣。"""
    out = []
    for b in blocks:
        if b.get('k') in ('c', 'ce', 'forever'):
            shell = {k: v for k, v in b.items() if k not in ('body', 'body2')}
            shell['body'] = []
            if b.get('k') == 'ce':
                shell['body2'] = []
            out.append(shell)
            out += flatten(b.get('body', [])) + flatten(b.get('body2', []))
        else:
            out.append(b)
    return out


def main():
    pieces, teacher, uses_unknown = {}, {}, set()
    for path in sorted(glob.glob(os.path.join(ROOT, '解答', '*.sb3'))):
        n = int(os.path.basename(path)[1])
        sc = scripts(path)
        teacher[n] = [{'sprite': name, 'scripts': [st for _, st, _ in items]} for name, items, _, _ in sc]
        if n in TARGET_PROCS:
            got = {}
            for name, items, bl, c in sc:
                for k, st, top in items:
                    if top['opcode'] != 'procedures_definition':
                        continue
                    proto = bl[top['inputs']['custom_block'][1]]
                    code = proto['mutation']['proccode']
                    if code in TARGET_PROCS[n] and code not in got:
                        body = flatten(st[1:])
                        rnd = random.Random(n * 100 + len(got))
                        shuffled = body[:]
                        while len(shuffled) > 1 and shuffled == body:
                            rnd.shuffle(shuffled)
                        got[code] = {'head': st[0], 'pieces': shuffled, 'count': len(body)}
            pieces[n] = [got[k] for k in TARGET_PROCS[n] if k in got]
            missing = [k for k in TARGET_PROCS[n] if k not in got]
            if missing:
                print('⚠ 第%d課找不到定義：%s' % (n, missing))
    # 找出轉換器不認得的積木（會畫成灰色 opcode）
    def scan(x):
        if isinstance(x, dict):
            t = x.get('t')
            if isinstance(t, list) and len(t) == 1 and isinstance(t[0], str) and '_' in t[0] and t[0].islower():
                uses_unknown.add(t[0])
            for v in x.values():
                scan(v)
        elif isinstance(x, list):
            for v in x:
                scan(v)
    scan(teacher); scan(pieces)
    os.makedirs(os.path.join(ROOT, 'assets'), exist_ok=True)
    os.makedirs(os.path.join(ROOT, 'teacher'), exist_ok=True)
    with open(os.path.join(ROOT, 'assets', 'pieces.js'), 'w', encoding='utf-8') as f:
        f.write('// 由 tools/export_blocks.py 從解答 .sb3 產生：每課自訂積木的零件（已打亂，不含順序）\n')
        f.write('var PIECES = ' + json.dumps(pieces, ensure_ascii=False) + ';\n')
    with open(os.path.join(ROOT, 'teacher', 'blocks_teacher.js'), 'w', encoding='utf-8') as f:
        f.write('// 由 tools/export_blocks.py 從解答 .sb3 產生：老師版完整程式（不要給學生）\n')
        f.write('var TEACHER_BLOCKS = ' + json.dumps(teacher, ensure_ascii=False) + ';\n')
    print('拼圖零件：', {k: [p['count'] for p in v] for k, v in pieces.items()})
    print('老師版：', {k: sum(len(s['scripts']) for s in v) for k, v in teacher.items()}, '段程式')
    print('轉換器不認得的積木：', sorted(uses_unknown) or '無')


if __name__ == '__main__':
    main()
