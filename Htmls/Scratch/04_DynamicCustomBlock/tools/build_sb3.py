# -*- coding: utf-8 -*-
"""產生「動態技巧自訂積木」8 課的 .sb3（練習版＋解答版）與素材挑戰檔。

    python tools/build_sb3.py

輸出：
  練習/第N課_<名稱>_練習.sb3   自訂積木只有「定義」帽子＋提示註解，裡面空的，學生自己填
  解答/第N課_<名稱>_解答.sb3   老師用（完整程式）
  練習/素材挑戰.sb3            只有素材（背景、造型、音效），沒有任何程式

程式是依學生原作的「效果」重新設計、重新撰寫的，不是複製原作程式（學生希望別組自己理解）。
素材來自 tools/素材/（extract_assets.py 從學生原作抽出，選單背景已拿掉署名）。
sb3lib 的 AUTO_OUTLINE（轉成節點）、AUTO_LAYOUT（自動排版）保持開啟。
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
GEN = os.path.join(ROOT, '..', '20260923_Scratch專案產生器')
sys.path.insert(0, GEN)
import sb3lib
from sb3lib import Target, Var, Msg, save, reset, ASSETS, INT, NUM

ASSET_DIR = os.path.join(HERE, '素材')
MAN = json.load(open(os.path.join(ASSET_DIR, 'manifest.json'), encoding='utf-8'))

LESSONS = [
    (1, '點一下才算'), (2, '按鈕動態'), (3, '平滑移動'), (4, '故事卡'),
    (5, 'Q彈出現'), (6, '選單與廣播'), (7, '進階_分身選單'), (8, '進階_停止後的封面'),
]


# ================================================================ 擴充 Target
class T(Target):
    def __init__(self, name, stage=False):
        super().__init__(name, stage)
        self.props['visible'] = False

    # ---- 素材 ----
    def cos(self, src, cname, as_name=None):
        c = next(x for x in MAN[src]['costumes'] if x['name'] == cname)
        data = open(os.path.join(ASSET_DIR, c['file']), 'rb').read()
        if c['fmt'] == 'svg':
            data = data.decode('utf-8')
        self.add_costume(as_name or cname, data, c['fmt'], c['cx'], c['cy'], c.get('res', 1))

    def snd(self, sname):
        for v in MAN.values():
            for s in v['sounds']:
                if s['name'] == sname:
                    if any(x['name'] == sname for x in self.sounds):
                        return
                    data = open(os.path.join(ASSET_DIR, s['file']), 'rb').read()
                    aid = s['file'].split('.')[0]
                    self.sounds.append({'assetId': aid, 'name': sname, 'dataFormat': s['fmt'], 'format': '',
                                        'rate': s['rate'], 'sampleCount': s['sampleCount'], 'md5ext': s['file']})
                    ASSETS[s['file']] = data
                    return
        raise KeyError(sname)

    # ---- 更多積木 ----
    def bright(self, v):
        return self.add('looks_seteffectto', {'VALUE': self.val(v, NUM)}, {'EFFECT': ['BRIGHTNESS', None]})

    def clear_fx(self): return self.add('looks_cleargraphiceffects')

    def volume(self, v): return self.add('sound_setvolumeto', {'VOLUME': self.val(v, NUM)})

    def stop_other(self):
        what = 'other scripts in stage' if self.stage else 'other scripts in sprite'
        return self.add('control_stop', {}, {'STOP_OPTION': [what, None]},
                        mutation={'tagName': 'mutation', 'children': [], 'hasnext': 'true'})

    def stop_this(self):
        return self.add('control_stop', {}, {'STOP_OPTION': ['this script', None]},
                        mutation={'tagName': 'mutation', 'children': [], 'hasnext': 'false'})

    def abs_(self, x): return self.mathop('abs', x)

    def when_timer_gt(self, v):
        return self.add('event_whengreaterthan', {'VALUE': self.val(v, NUM)}, {'WHENGREATERTHANMENU': ['TIMER', None]})

    def rot_all(self): self.props['rotationStyle'] = 'all around'

    def at(self, x, y, size=100, visible=False):
        self.props.update(x=x, y=y, size=size, visible=visible)


def mouse(t): return t.touching('_mouse_')


# ================================================================ 共用自訂積木
# 每個 defX(t, practice) 都會在角色 t 上建立定義。practice=True 時只放帽子＋提示，裡面空的。

def def_click(t, practice, learned=False):
    h = t.define('等我被點一下')
    if practice and not learned:
        t.script(h)
        t.comment(h, '【任務】把這個積木做好：玩家「按下再放開」才算點一下，而且一次只算一次。\n'
                     '提示：用 3 個「等待直到」。\n'
                     '① 先等滑鼠「放開」（剛剛按住的不算）\n'
                     '② 等「碰到鼠標」而且「滑鼠鍵被按下」\n'
                     '③ 再等滑鼠「放開」（放開才算點完）\n'
                     '還沒做好時，次數會一直跳，因為這個積木一下子就結束了。', 320, 200)
        return
    t.script(h,
             t.wait_until(t.not_(t.mouse_down())),
             t.wait_until(t.and_(mouse(t), t.mouse_down())),
             t.wait_until(t.not_(t.mouse_down())))
    t.comment(h, ('（第 1 課學過的）' if learned else '') +
              '等玩家在我身上「按下再放開」才繼續。\n①先等放開：剛才按住的不算\n②等碰到鼠標而且按下\n③等放開：一次點擊只算一次', 300, 130)


def def_hover(t, practice, learned=False):
    h = t.define('按鈕動態 %s', ['平常大小'])
    if practice and not learned:
        t.script(h)
        t.comment(h, '【任務】這個積木只做「一小步」，要放在「重複無限次」裡呼叫。\n'
                     '如果 碰到鼠標：尺寸往「平常大小×1.1」靠近一點，亮度設為 10\n'
                     '否則：尺寸往「平常大小」靠近一點，亮度設為 0\n'
                     '「靠近一點」＝ 尺寸改變 ((目標 − 尺寸) ÷ 5)\n'
                     '每次只走剩下的 1/5，所以會越來越慢、停得很柔。', 330, 170)
        return
    t.script(h, t.if_else(mouse(t),
                          [t.change_size(t.div(t.sub_(t.mul(t.arg('平常大小'), 1.1), t.size_of()), 5)), t.bright(10)],
                          [t.change_size(t.div(t.sub_(t.arg('平常大小'), t.size_of()), 5)), t.bright(0)]))
    t.comment(h, ('（第 2 課學過的）' if learned else '') +
              '只做一小步，放在「重複無限次」裡。\n碰到鼠標：往 平常大小×1.1 靠近 1/5、變亮\n沒碰到：往 平常大小 靠近 1/5、亮度還原', 300, 120)


def def_smooth(t, practice, learned=False):
    h = t.define('平滑移到 x: %s y: %s', ['目標x', '目標y'])
    if practice and not learned:
        t.script(h)
        t.comment(h, '【任務】每一格都走「剩下距離的 1/4」，越靠近越慢。\n'
                     '重複直到 〈x 差不到 1〉而且〈y 差不到 1〉：\n'
                     '    x 改變 ((目標x − x座標) ÷ 4)\n'
                     '    y 改變 ((目標y − y座標) ÷ 4)\n'
                     '最後 定位到 目標x 目標y（補上最後一點點）\n'
                     '「差不到 1」＝ 絕對值(目標x − x座標) < 1', 340, 180)
        return
    t.script(h,
             t.repeat_until(t.and_(t.lt(t.abs_(t.sub_(t.arg('目標x'), t.x_pos())), 1),
                                   t.lt(t.abs_(t.sub_(t.arg('目標y'), t.y_pos())), 1)),
                            t.change_x(t.div(t.sub_(t.arg('目標x'), t.x_pos()), 4)),
                            t.change_y(t.div(t.sub_(t.arg('目標y'), t.y_pos()), 4))),
             t.goto(t.arg('目標x'), t.arg('目標y')))
    t.comment(h, ('（第 3 課學過的）' if learned else '') +
              '每格走剩下距離的 1/4：一開始快、越近越慢。\n差不到 1 就停，最後定位補齊。\n⚠ 目標不要放在舞台外，角色到不了就會一直走不停。', 300, 130)


def def_card(t, practice):
    h = t.define('故事卡 %s', ['第幾張'])
    if practice:
        t.script(h)
        t.comment(h, '【任務】一張故事卡：從上面滑下來＋慢慢出現 → 停一下 → 往下滑走＋慢慢消失。\n'
                     '① 造型換成 (字串組合 第幾張 和 空白)  ← 為什麼要組合？看網頁第 4 課\n'
                     '② 定位到 (0, 150)，幻影 100，顯示\n'
                     '③ 重複直到 絕對值(y座標) < 1：y 改變 ((0 − y座標) ÷ 8)，幻影改變 −4\n'
                     '④ 幻影設為 0、y 設為 0、等待 1.5 秒\n'
                     '⑤ 重複直到 y座標 < −149：y 改變 ((−150 − y座標) ÷ 8)，幻影改變 3\n'
                     '⑥ 隱藏，幻影設回 0', 380, 200)
        return
    t.script(h,
             t.costume(t.join(t.arg('第幾張'), '')),
             t.goto(0, 150), t.ghost(100), t.show(),
             t.repeat_until(t.lt(t.abs_(t.y_pos()), 1),
                            t.change_y(t.div(t.sub_(0, t.y_pos()), 8)), t.ghost_by(-4)),
             t.ghost(0), t.set_y(0), t.wait(1.5),
             t.repeat_until(t.lt(t.y_pos(), -149),
                            t.change_y(t.div(t.sub_(-150, t.y_pos()), 8)), t.ghost_by(3)),
             t.hide(), t.ghost(0))
    t.comment(h, '滑進來（每格走剩下的 1/8）同時淡入 → 停 1.5 秒 → 滑出去同時淡出。\n'
                 '造型用「字串組合 第幾張 和 空白」：數字會被當成「第幾個造型」，變成文字才是「造型名稱」。', 320, 130)


def def_pop(t, practice, qv, learned=False):
    h = t.define('Q彈出現')
    if practice and not learned:
        t.script(h)
        t.comment(h, '【任務】從 50% 彈到 100%，衝過頭再彈回來（像果凍）。\n'
                     '尺寸設為 50、幻影 100、顯示、變數 Q彈 設為 0\n'
                     '重複直到 〈四捨五入(尺寸)=100〉而且〈四捨五入(Q彈)=0〉：\n'
                     '    幻影改變 −10\n'
                     '    Q彈 設為 ((100 − 尺寸) ÷ 5) + (Q彈 × 0.8)\n'
                     '    尺寸改變 Q彈\n'
                     '最後 尺寸 100、幻影 0\n'
                     '「Q彈」要選「僅適用當前角色」！', 360, 200)
        return
    t.script(h,
             t.size(50), t.ghost(100), t.show(), t.setv(qv, 0),
             t.repeat_until(t.and_(t.eq(t.round_(t.size_of()), 100), t.eq(t.round_(qv), 0)),
                            t.ghost_by(-10),
                            t.setv(qv, t.add_(t.div(t.sub_(100, t.size_of()), 5), t.mul(qv, 0.8))),
                            t.change_size(qv)),
             t.size(100), t.ghost(0))
    t.comment(h, ('（第 5 課學過的）' if learned else '') +
              'Q彈＝這一格要長大多少（速度）。\n(100−尺寸)÷5 是「拉回 100 的力」，Q彈×0.8 是「上一格的衝勁留下 8 成」。\n'
              '衝勁讓它衝過 100，拉力再把它拉回來，來回幾次就停。', 320, 140)


def def_swing(t, practice, learned=False):
    h = t.define('搖擺')
    if practice and not learned:
        t.script(h)
        t.comment(h, '【加分任務】左右搖擺（放在重複無限次裡）：\n'
                     '面朝 ((sin 數值 (計時器 × 100)) × 10 + 90) 度\n'
                     'sin 會在 −1 到 1 之間來回，乘 10 就是左右 10 度。\n角色的旋轉方式要是「可旋轉」。', 320, 130)
        return
    t.script(h, t.point(t.add_(t.mul(t.mathop('sin', t.mul(t.timer(), 100)), 10), 90)))
    t.comment(h, ('（第 5 課學過的）' if learned else '') +
              'sin 在 −1～1 之間來回，×10 ＝ 左右擺 10 度，+90 ＝ 以「面朝右」為中心。', 280, 90)


def task_hat(t, text, w=340, h=170):
    """練習版：放一個空的綠旗帽子，上面掛任務說明。"""
    hat = t.when_flag()
    t.script(hat)
    t.comment(hat, text, w, h)


# ================================================================ 每一課
def lesson1(practice):
    stage = T('Stage', stage=True)
    stage.cos('Stage', '遊戲')
    good = T('正確寫法')
    good.cos('遊戲1', 'O'); good.snd('Wood Tap'); good.at(-110, -20, visible=True)
    n1 = Var('次數', 0); good.variables['次數'] = n1
    def_click(good, practice)
    f = good.when_flag()
    good.script(f, good.goto(-110, -20), good.size(100), good.show(), good.setv(n1, 0), good.say('點我一下（正確寫法）'),
                good.forever(good.call('等我被點一下'), good.play('Wood Tap'), good.chv(n1, 1),
                             good.say(good.join(good.join('點了 ', n1), ' 次'))))
    good.comment(f, '用「等我被點一下」：按下再放開才算一次。\n按住不放，次數也只加 1。', 260, 80)

    bad = T('錯誤示範')
    bad.cos('遊戲1', 'X'); bad.at(110, -20, visible=True)
    n2 = Var('次數', 0); bad.variables['次數'] = n2
    f = bad.when_flag()
    bad.script(f, bad.goto(110, -20), bad.size(100), bad.show(), bad.setv(n2, 0), bad.say('點我一下（錯誤寫法）'),
               bad.forever(bad.if_(bad.and_(mouse(bad), bad.mouse_down()),
                                   bad.chv(n2, 1), bad.say(bad.join(bad.join('點了 ', n2), ' 次')))))
    bad.comment(f, '❌ 錯誤示範（故意的）：只要「按著」，每一格都會加 1。\n點一下通常會加好幾次，按住更會一直加。', 280, 90)
    return stage, [good, bad]


def lesson2(practice):
    stage = T('Stage', stage=True)
    stage.cos('Stage', '選單')
    b = T('按鈕')
    b.cos('選單', '4'); b.snd('Wobble'); b.at(0, 0, visible=True)
    def_hover(b, practice)
    f = b.when_flag()
    b.script(f, b.goto(0, 0), b.size(100), b.point(90), b.bright(0), b.show(), b.forever(b.call('按鈕動態 %s', 100)))
    b.comment(f, '把「按鈕動態」放在重複無限次裡：每一格做一小步。\n滑鼠移上來會慢慢變大變亮，移開會慢慢變回來。', 280, 90)
    c = b.when_clicked()
    b.script(c, b.play('Wobble'), b.size(80))
    b.comment(c, '點下去時先縮成 80%，「按鈕動態」會自己把它彈回來。', 260, 70)
    return stage, [b]


def lesson3(practice):
    stage = T('Stage', stage=True)
    stage.cos('Stage', '遊戲')
    s = T('題目卡')
    s.cos('遊戲1', '題目'); s.snd('Wood Tap'); s.at(0, 0, 55, visible=True)
    k = Var('第幾點', 0); s.variables['第幾點'] = k
    def_smooth(s, practice)
    f = s.when_flag()
    s.script(f, s.goto(0, 0), s.size(55), s.show(), s.setv(k, 0), s.say('按空白鍵，我會平滑移動'))
    s.comment(f, '開始時回到正中間。', 200, 60)
    sp = s.when_key('space')
    s.script(sp, s.say(''), s.play('Wood Tap'), s.chv(k, 1),
             s.if_(s.gt(k, 3), s.setv(k, 1)),
             s.if_(s.eq(k, 1), s.call('平滑移到 x: %s y: %s', -100, 60)),
             s.if_(s.eq(k, 2), s.call('平滑移到 x: %s y: %s', 100, 60)),
             s.if_(s.eq(k, 3), s.call('平滑移到 x: %s y: %s', 0, -50)))
    s.comment(sp, '每按一次空白鍵，換下一個目標點（1→2→3→1…）。\n移動中再按，會從現在的位置改去新的點。', 280, 90)
    return stage, [s]


def lesson4(practice):
    stage = T('Stage', stage=True)
    stage.cos('Stage', '故事')
    go = Msg('播放故事'); stage.broadcasts['播放故事'] = go
    s = T('故事卡')
    for n in ('1', '2', '3'):
        s.cos('故事', n)
    s.snd('Slide Whistle'); s.at(0, 0)
    def_card(s, practice)
    f = s.when_flag()
    s.script(f, s.broadcast(go))
    s.comment(f, '綠旗和空白鍵都廣播「播放故事」。', 220, 60)
    sp = s.when_key('space')
    s.script(sp, s.broadcast(go))
    s.comment(sp, '按空白鍵重看一次（收到廣播的程式會從頭開始）。', 240, 60)
    r = s.when_msg(go)
    s.script(r, s.hide(), s.ghost(0), s.wait(0.5),
             s.play('Slide Whistle'), s.call('故事卡 %s', 1),
             s.play('Slide Whistle'), s.call('故事卡 %s', 2),
             s.play('Slide Whistle'), s.call('故事卡 %s', 3))
    s.comment(r, '三張故事卡依序播放。要加第 4 張？畫一個造型叫「4」，再多呼叫一次就好。', 280, 80)
    return stage, [s]


def lesson5(practice):
    stage = T('Stage', stage=True)
    stage.cos('Stage', '開場')
    go = Msg('出現'); stage.broadcasts['出現'] = go
    s = T('標題')
    s.cos('開場', '1', '標題'); s.snd('Zoop'); s.rot_all(); s.at(0, 0)
    q = Var('Q彈', 0); s.variables['Q彈'] = q
    def_pop(s, practice, q)
    def_swing(s, practice)
    f = s.when_flag()
    s.script(f, s.hide(), s.goto(0, 0), s.point(90), s.wait(0.5), s.broadcast(go))
    s.comment(f, '先藏起來，0.5 秒後廣播「出現」。', 220, 60)
    sp = s.when_key('space')
    s.script(sp, s.broadcast(go))
    s.comment(sp, '按空白鍵再看一次。', 180, 50)
    r = s.when_msg(go)
    s.script(r, s.play('Zoop'), s.call('Q彈出現'), s.forever(s.call('搖擺')))
    s.comment(r, 'Q彈出現以後，一直左右搖擺。', 200, 60)
    return stage, [s]


# ---------------------------------------------------------------- 第 6、7 課共用：舞台與遊戲畫面
def menu_stage():
    stage = T('Stage', stage=True)
    stage.cos('Stage', '選單'); stage.cos('Stage', '遊戲')
    for n in ('Xylo1', 'Kick Back', 'Dance Snare Beat'):
        stage.snd(n)
    music = Var('音樂', 1); stage.variables['音樂'] = music
    M = {}
    for n in ('選單', '選單消失', '遊戲1', '遊戲2', '遊戲結束', '音樂開關'):
        M[n] = Msg(n); stage.broadcasts[n] = M[n]
    return stage, music, M


def stage_scripts(stage, music, M):
    f = stage.when_flag()
    stage.script(f, stage.setv(music, 1), stage.volume(100), stage.broadcast(M['選單']))
    stage.comment(f, '舞台是「導演」：一開始音樂打開，廣播「選單」。', 240, 60)
    for msg, bg, song in (('選單', '選單', 'Xylo1'), ('遊戲1', '遊戲', 'Kick Back'), ('遊戲2', '遊戲', 'Dance Snare Beat')):
        h = stage.when_msg(M[msg])
        stage.script(h, stage.stop_other(), stage.backdrop(bg), stage.forever(stage.play_until_done(song)))
        stage.comment(h, '換到「%s」畫面：先停掉上一首歌（停止這個舞台的其它程式），換背景，再一直重播這一首。' % msg, 280, 80)
    h = stage.when_msg(M['音樂開關'])
    stage.script(h, stage.volume(stage.mul(music, 100)))
    stage.comment(h, '音量是「每個角色自己的」：舞台、每個有音效的角色都要收到「音樂開關」各自設定。音樂＝1 → 100%，0 → 0%。', 300, 80)


def vol_script(t, music, M):
    h = t.when_msg(M['音樂開關'])
    t.script(h, t.volume(t.mul(music, 100)))
    t.comment(h, '音樂開關：我的音效也跟著開或關。', 220, 60)


def game2_sprite(music, M, practice):
    g = T('遊戲2畫面')
    for n in [str(i) for i in range(1, 13)]:
        g.cos('遊戲2', n)
    g.snd('Rip')
    f = g.when_flag(); g.script(f, g.hide()); g.comment(f, '一開始藏起來。', 160, 50)
    h = g.when_msg(M['遊戲2'])
    g.script(h, g.costume('1'), g.goto(0, 20), g.size(100), g.show(),
             g.forever(g.wait_until(g.not_(g.mouse_down())),
                       g.wait_until(g.and_(g.mouse_down(), g.gt(g.mouse_y(), -100))),
                       g.play('Rip'), g.next_costume()))
    g.comment(h, '遊戲2：點畫面任何地方換下一張卡片（12 張播完自動回到第 1 張）。\n'
                 '卡片只有字，用「碰到鼠標」會點不到字和字中間的空白，所以改成「滑鼠按下」；\n'
                 '但 鼠標y 要大於 −100：最下面一排留給「回選單」按鈕，點它不會翻卡。', 320, 100)
    h = g.when_msg(M['遊戲結束'])
    g.script(h, g.stop_other(), g.hide())
    g.comment(h, '離開遊戲：停掉等點擊的迴圈，藏起來。', 220, 60)
    vol_script(g, music, M)
    return g


def back_sprite(music, M, practice):
    b = T('回選單')
    b.cos('遊戲2', 'costume1', '箭頭'); b.snd('Wood Tap')
    def_click(b, practice, learned=True)
    def_hover(b, practice, learned=True)
    f = b.when_flag(); b.script(f, b.hide()); b.comment(f, '一開始藏起來。', 160, 50)
    for g in ('遊戲1', '遊戲2'):
        h = b.when_msg(M[g])
        b.script(h, b.goto(-185, -140), b.size(50), b.bright(0), b.front(), b.show(),
                 b.forever(b.call('按鈕動態 %s', 50)))
        b.comment(h, '進到%s：出現在左下角，一直做按鈕動態（平常大小 50）。' % g, 260, 60)
        h = b.when_msg(M[g])
        b.script(h, b.call('等我被點一下'), b.play('Wood Tap'), b.broadcast(M['遊戲結束']), b.broadcast(M['選單']))
        b.comment(h, '被點一下：廣播「遊戲結束」，再廣播「選單」回到選單。', 260, 60)
    h = b.when_msg(M['遊戲結束'])
    b.script(h, b.stop_other(), b.hide())
    b.comment(h, '遊戲結束：停掉自己其它的程式，藏起來。', 220, 60)
    vol_script(b, music, M)
    return b


def lesson6(practice):
    stage, music, M = menu_stage()
    if practice:
        task_hat(stage, '【第 6 課任務：舞台是導演】\n'
                        '① 綠旗：音樂設為 1、音量 100、廣播「選單」\n'
                        '② 收到「選單／遊戲1／遊戲2」：停止這個舞台的其它程式 → 換背景 → 重複無限次 播放音效直到結束\n'
                        '③ 收到「音樂開關」：音量設為 (音樂 × 100)\n'
                        '廣播已經建立好了：選單、選單消失、遊戲1、遊戲2、遊戲結束、音樂開關', 380, 170)
    else:
        stage_scripts(stage, music, M)

    sprites = []
    # 選單的四層：標誌、遊戲2、遊戲1、音樂（後面的圖層在上面）
    spec = [('標誌', '1', 64, None), ('遊戲2按鈕', '2', 15, '遊戲2'), ('遊戲1按鈕', '3', -40, '遊戲1'), ('音樂按鈕', '4', -90, 'music')]
    for name, cn, y, job in spec:
        t = T(name)
        t.cos('選單', cn); t.snd('Wood Tap')
        def_hover(t, practice, learned=True)
        if job:
            def_click(t, practice, learned=True)
        if practice:
            jobs = {None: '只要出現、做按鈕動態，不用點。',
                    '遊戲1': '被點一下 → 播放音效 → 廣播「選單消失」→ 廣播「遊戲1」',
                    '遊戲2': '被點一下 → 播放音效 → 廣播「選單消失」→ 廣播「遊戲2」',
                    'music': '重複無限次：被點一下 → 如果 音樂=1 就設為 0，否則設為 1 → 廣播「音樂開關」→ 說出 (音樂：0 或 1)'}
            task_hat(t, '【%s 的任務】\n① 綠旗：隱藏\n② 收到「選單」：定位到 (0, %d)、尺寸 100、顯示、重複無限次 按鈕動態 (100)\n'
                        '③ 收到「選單」（另一段）：%s\n④ 收到「選單消失」：隱藏\n'
                        '⑤ 收到「音樂開關」：音量設為 (音樂 × 100)' % (name, y, jobs[job]), 360, 160)
        else:
            f = t.when_flag(); t.script(f, t.hide()); t.comment(f, '一開始藏起來，等導演叫。', 180, 50)
            h = t.when_msg(M['選單'])
            t.script(h, t.goto(0, y), t.size(100), t.bright(0), t.show(), t.forever(t.call('按鈕動態 %s', 100)))
            t.comment(h, '收到「選單」：到自己的位置出現，一直做按鈕動態。', 240, 60)
            if job in ('遊戲1', '遊戲2'):
                h = t.when_msg(M['選單'])
                t.script(h, t.call('等我被點一下'), t.play('Wood Tap'), t.broadcast(M['選單消失']), t.broadcast(M[job]))
                t.comment(h, '被點一下：先叫選單消失，再廣播「%s」。' % job, 240, 60)
            if job == 'music':
                h = t.when_msg(M['選單'])
                t.script(h, t.forever(t.call('等我被點一下'), t.play('Wood Tap'),
                                      t.if_else(t.eq(music, 1), [t.setv(music, 0)], [t.setv(music, 1)]),
                                      t.broadcast(M['音樂開關']),
                                      t.say(t.join('音樂：', music))))
                t.comment(h, '音樂按鈕：每點一下就在 1 和 0 之間切換，馬上廣播「音樂開關」讓大家調音量。\n'
                             '用「說出」不用「說出…持續 1 秒」：持續 1 秒會卡住，這 1 秒內再點都沒反應。', 300, 90)
            h = t.when_msg(M['選單消失']); t.script(h, t.hide()); t.comment(h, '選了遊戲，選單就藏起來。', 180, 50)
            vol_script(t, music, M)
        sprites.append(t)

    g1 = T('遊戲1畫面')
    g1.cos('遊戲1', '題目')
    if practice:
        task_hat(g1, '【遊戲1畫面的任務】\n① 綠旗：隱藏\n② 收到「遊戲1」：定位到 (0, 20)、尺寸 70、顯示\n③ 收到「遊戲結束」：隱藏\n'
                     '（這裡之後可以換成你們自己的遊戲）', 300, 120)
    else:
        f = g1.when_flag(); g1.script(f, g1.hide()); g1.comment(f, '一開始藏起來。', 160, 50)
        h = g1.when_msg(M['遊戲1'])
        g1.script(h, g1.goto(0, 20), g1.size(70), g1.show())
        g1.comment(h, '遊戲1 先放一張題目卡（之後換成你們自己的遊戲）。', 240, 60)
        h = g1.when_msg(M['遊戲結束']); g1.script(h, g1.hide()); g1.comment(h, '離開遊戲就藏起來。', 160, 50)
    sprites.append(g1)
    sprites.append(game2_sprite(music, M, practice))
    sprites.append(back_sprite(music, M, practice))
    return stage, sprites


def lesson7(practice):
    stage, music, M = menu_stage()
    stage_scripts(stage, music, M)
    ok = Msg('答對'); stage.broadcasts['答對'] = ok

    # ---------------- 選單：一個角色、四個分身
    m = T('選單')
    for cn in ('1', '2', '3', '4'):
        m.cos('選單', cn)
    for n in ('Wood Tap', 'Low Whoosh'):
        m.snd(n)
    clone = Var('是分身', 0); m.variables['是分身'] = clone
    def_click(m, practice, learned=True)
    def_hover(m, practice, learned=True)
    def_smooth(m, practice, learned=True)
    if practice:
        task_hat(m, '【選單（分身版）的任務】一個角色、4 個造型 → 做出 4 顆按鈕\n'
                    '① 綠旗：隱藏，是分身 設為 0\n'
                    '② 收到「選單」：如果 是分身=0（只有本體做）→ 造型換成 1，重複 4 次：建立自己的分身、造型換成下一個、等待 0.1 秒\n'
                    '③ 當分身產生：是分身 設為 1 → 定位到 (0, −200)、顯示 → 平滑移到 x: 0 y: (115 − 造型編號 × 52) → 重複無限次 按鈕動態 (100)\n'
                    '④ 當分身產生（另一段）：造型編號 2＝遊戲2、3＝遊戲1、4＝音樂開關，1 是標誌不用點\n'
                    '⑤ 收到「選單消失」：如果 是分身=1 → 分身刪除\n'
                    '⚠ 分身也會收到廣播！不擋「是分身」，選單每出現一次分身就變兩倍。', 420, 220)
    else:
        f = m.when_flag(); m.script(f, m.hide(), m.setv(clone, 0))
        m.comment(f, '本體藏起來，記住「我是本體」（是分身＝0）。', 220, 60)
        h = m.when_msg(M['選單'])
        m.script(h, m.if_(m.eq(clone, 0),
                          m.play('Low Whoosh'), m.costume('1'),
                          m.repeat(4, m.clone_self(), m.next_costume(), m.wait(0.1))))
        m.comment(h, '只有本體建立分身：每建立一個就換下一個造型，4 個分身＝4 顆按鈕。\n'
                     '⚠ 分身也會收到「選單」，不擋的話分身會再生分身。', 280, 90)
        c = m.when_clone()
        m.script(c, m.setv(clone, 1), m.goto(0, -200), m.size(100), m.bright(0), m.show(),
                 m.call('平滑移到 x: %s y: %s', 0, m.sub_(115, m.mul(m.costume_number(), 52))),
                 m.forever(m.call('按鈕動態 %s', 100)))
        m.comment(c, '分身記住「我是分身」，從下面平滑升到自己的位置：\n造型1→63、2→11、3→−41、4→−93（115 − 編號×52）。', 280, 80)
        c = m.when_clone()
        m.script(c, m.if_(m.eq(m.costume_number(), 1), m.stop_this()),
                 m.forever(m.call('等我被點一下'), m.play('Wood Tap'),
                           m.if_(m.eq(m.costume_number(), 2), m.broadcast(M['選單消失']), m.broadcast(M['遊戲2'])),
                           m.if_(m.eq(m.costume_number(), 3), m.broadcast(M['選單消失']), m.broadcast(M['遊戲1'])),
                           m.if_(m.eq(m.costume_number(), 4),
                                 m.if_else(m.eq(music, 1), [m.setv(music, 0)], [m.setv(music, 1)]),
                                 m.broadcast(M['音樂開關']))))
        m.comment(c, '每個分身看自己的「造型編號」決定要做什麼。標誌（1）不用點，直接停止這段。', 280, 70)
        h = m.when_msg(M['選單消失'])
        m.script(h, m.if_(m.eq(clone, 1), m.delete_clone()))
        m.comment(h, '選單消失：分身全部刪掉（本體本來就藏著）。', 220, 60)
        vol_script(m, music, M)

    # ---------------- 遊戲1：是非題（分身做 ○ ✕ 按鈕＋彩帶）
    g = T('遊戲1')
    for cn in ('題目', 'O', 'X', 'X2', '結束', '彩帶'):
        g.cos('遊戲1', cn)
    for n in ('Wood Tap', 'Clang', 'Connect'):
        g.snd(n)
    gc = Var('是分身', 0); g.variables['是分身'] = gc
    vx = Var('速度x', 0); g.variables['速度x'] = vx
    vy = Var('速度y', 0); g.variables['速度y'] = vy
    def_click(g, practice, learned=True)
    def_hover(g, practice, learned=True)
    if practice:
        task_hat(g, '【遊戲1（是非題）的任務】\n'
                    '① 綠旗：隱藏，是分身 設為 0\n'
                    '② 收到「遊戲1」（本體）：造型 題目、定位 (0,30)、尺寸 70、顯示；\n'
                    '    造型換成 O 建立分身、造型換成 X 建立分身、造型換回 題目\n'
                    '③ 當分身產生：是分身＝1；看「造型名稱」：O 到 (−99,−130)、X 到 (99,−130)、彩帶 就噴出去\n'
                    '④ O 被點 → 廣播「答對」；X 被點 → 造型換成 X2（沒有這個選項 :P）\n'
                    '⑤ 收到「答對」：分身的 O、X 刪除；本體換成「結束」、撒彩帶、等 2 秒、廣播「遊戲結束」「選單」\n'
                    '    「撒彩帶」做成自訂積木並勾「執行時不重新整理畫面」：換成彩帶造型、建 20 個分身、換回結束\n'
                    '⑥ 彩帶：速度x 隨機 −5～5、速度y 隨機 5～10，每格 x、y 改變速度，速度y 改變 −1（重力），掉到 y < −170 就刪除\n'
                    '⑦ 收到「遊戲結束」：本體隱藏、分身刪除', 440, 250)
    else:
        f = g.when_flag(); g.script(f, g.hide(), g.setv(gc, 0)); g.comment(f, '本體藏起來，是分身＝0。', 180, 50)
        h = g.when_msg(M['遊戲1'])
        g.script(h, g.if_(g.eq(gc, 0),
                          g.costume('題目'), g.goto(0, 30), g.size(70), g.bright(0), g.show(),
                          g.costume('O'), g.clone_self(), g.costume('X'), g.clone_self(), g.costume('題目')))
        g.comment(h, '本體當題目卡，再用「換造型→建立分身」做出 ○ 和 ✕ 兩顆按鈕。', 260, 70)
        c = g.when_clone()
        g.script(c, g.setv(gc, 1),
                 g.if_(g.eq(g.costume_number('name'), '彩帶'),
                       g.setv(vx, g.random(-5, 5)), g.setv(vy, g.random(5, 10)),
                       g.goto(0, 30), g.size(100), g.bright(g.random(-50, 100)),
                       g.repeat_until(g.lt(g.y_pos(), -170), g.change_x(vx), g.change_y(vy), g.chv(vy, -1)),
                       g.delete_clone()),
                 g.if_(g.eq(g.costume_number('name'), 'O'), g.goto(-99, -130)),
                 g.if_(g.eq(g.costume_number('name'), 'X'), g.goto(99, -130)),
                 g.size(100),
                 g.forever(g.call('按鈕動態 %s', 100)))
        g.comment(c, '分身看「造型名稱」：彩帶就往上噴、受重力掉下去（速度y 每格 −1）；O、X 到下面當按鈕。\n'
                     '速度x、速度y 要「僅適用當前角色」，每個彩帶才有自己的速度。', 300, 90)
        c = g.when_clone()
        g.script(c, g.if_(g.eq(g.costume_number('name'), '彩帶'), g.stop_this()),
                 g.forever(g.call('等我被點一下'),
                           g.if_else(g.eq(g.costume_number('name'), 'O'),
                                     [g.play('Wood Tap'), g.broadcast(ok)],
                                     [g.play('Clang'), g.costume('X2')])))
        g.comment(c, '○ 被點：廣播「答對」。✕ 被點：變成「沒有這個選項」（這題只能選 ○ 😆）。', 280, 70)
        d = g.define('撒彩帶', warp=True)
        g.script(d, g.costume('彩帶'), g.repeat(20, g.clone_self()), g.costume('結束'))
        g.comment(d, '換成彩帶造型連建 20 個分身，再換回「結束」。\n'
                     '⚠ 這個積木要勾「執行時不重新整理畫面」：不勾的話每一格只建 1 個，'
                     '本體會以彩帶造型（一個小點）停留快 1 秒，看起來像圖不見了。', 300, 110)
        h = g.when_msg(ok)
        g.script(h, g.if_else(g.eq(gc, 1),
                              [g.if_(g.not_(g.eq(g.costume_number('name'), '彩帶')), g.delete_clone())],
                              [g.costume('結束'), g.play('Connect'), g.call('撒彩帶'),
                               g.wait(2), g.broadcast(M['遊戲結束']), g.broadcast(M['選單'])]))
        g.comment(h, '答對：○ ✕ 分身刪掉；本體換成「結束」、撒彩帶，2 秒後回選單。', 300, 70)
        h = g.when_msg(M['遊戲結束'])
        g.script(h, g.if_else(g.eq(gc, 1), [g.delete_clone()], [g.hide()]))
        g.comment(h, '離開遊戲：分身刪除、本體藏起來。', 200, 60)
        vol_script(g, music, M)
    return stage, [m, g, game2_sprite(music, M, False), back_sprite(music, M, False)]


def lesson8(practice):
    stage = T('Stage', stage=True)
    stage.cos('Stage', '開場')
    go = Msg('出現'); stage.broadcasts['出現'] = go
    s = T('標題')
    s.cos('開場', '1', '標題'); s.snd('Zoop'); s.rot_all(); s.at(0, 0)
    q = Var('Q彈', 0); s.variables['Q彈'] = q
    def_pop(s, False, q, learned=True)
    def_swing(s, False, learned=True)
    f = s.when_flag()
    s.script(f, s.hide(), s.goto(0, 0), s.point(90), s.wait(0.5), s.broadcast(go))
    s.comment(f, '（第 5 課的標題）綠旗後 Q彈出現、一直搖擺。按紅色停止鈕看看封面會不會出現。', 260, 70)
    r = s.when_msg(go)
    s.script(r, s.play('Zoop'), s.call('Q彈出現'), s.forever(s.call('搖擺')))
    s.comment(r, 'Q彈出現以後一直搖擺。', 180, 50)

    c = T('封面')
    c.cos('封面', 'costume1', '封面'); c.cos('封面', 'costume2', '小字'); c.cos('封面', 'costume3', '大字')
    c.snd('High Whoosh'); c.at(0, 0, visible=True)
    chase = Var('追計時器', 0); c.variables['追計時器'] = chase
    def_smooth(c, False, learned=True)
    if practice:
        task_hat(c, '【第 8 課任務：按停止後自動出現封面】\n'
                    '① 綠旗：隱藏，重複無限次：變數「追計時器」設為 (計時器)\n'
                    '② 事件「當 [計時器] > (追計時器)」：定位 (0,0)、造型「封面」、圖層移到最上層、幻影 100、顯示、重複 10 次 幻影改變 −10\n'
                    '    再換成「小字」建立分身、換成「大字」建立分身、換回「封面」\n'
                    '③ 當分身產生：小字從 (−100, −50)、大字從 (100, −50) 出發，平滑移到 (0, 0)\n'
                    '想一想：程式在跑時，為什麼②不會被觸發？按下停止以後呢？', 400, 170)
    else:
        f = c.when_flag()
        c.script(f, c.hide(), c.forever(c.setv(chase, c.timer())))
        c.comment(f, '程式在跑的時候，每一格都讓「追計時器」追上計時器，所以「計時器 > 追計時器」一直不成立。', 280, 80)
        h = c.when_timer_gt(chase)
        c.script(h, c.goto(0, 0), c.costume('封面'), c.front(), c.ghost(100), c.show(), c.play('High Whoosh'),
                 c.repeat(10, c.ghost_by(-10)),
                 c.costume('小字'), c.clone_self(), c.costume('大字'), c.clone_self(), c.costume('封面'))
        c.comment(h, '按下停止，「追」的迴圈停了，計時器還在走，很快就大於追計時器 → 這個帽子積木啟動。\n'
                     '帽子積木在停止後還是會一直檢查條件，所以停止了還會播動畫。背景淡入後，兩行字用分身滑進來。', 300, 110)
        k = c.when_clone()
        c.script(k, c.if_else(c.eq(c.costume_number('name'), '小字'), [c.goto(-100, -50)], [c.goto(100, -50)]),
                 c.front(), c.ghost(0), c.call('平滑移到 x: %s y: %s', 0, 0))
        c.comment(k, '小字從左下、大字從右下，平滑滑到正中間疊在背景上。按綠旗時 Scratch 會自動刪掉所有分身。', 280, 80)
    return stage, [s, c]


def challenge():
    """素材挑戰：學生原作所有素材，沒有任何程式。"""
    stage = T('Stage', stage=True)
    for c in MAN['Stage']['costumes']:
        if c['name'] != '故事':
            stage.cos('Stage', c['name'])
    stage.cos('Stage', '故事')
    for s in MAN['Stage']['sounds']:
        stage.snd(s['name'])
    stage.variables['音樂'] = Var('音樂', 1)
    sprites = []
    for name in ('封面', '開場', '故事', '選單', '遊戲1', '遊戲2'):
        t = T(name)
        for c in MAN[name]['costumes']:
            if name == '開場' and c['name'] == '3':
                continue                        # 原作的空白造型
            t.cos(name, c['name'])
        for s in MAN[name]['sounds']:
            t.snd(s['name'])
        if name == '封面':
            t.at(0, 0, visible=True)
        sprites.append(t)
    return stage, sprites


BUILD = {1: lesson1, 2: lesson2, 3: lesson3, 4: lesson4, 5: lesson5, 6: lesson6, 7: lesson7, 8: lesson8}


def check_parents(path):
    """坑 15：每塊積木只能有一個 parent（被兩個地方引用就會出錯）。"""
    import zipfile
    p = json.loads(zipfile.ZipFile(path).read('project.json'))
    bad = 0
    for t in p['targets']:
        refs = {}
        for bid, b in t['blocks'].items():
            if not isinstance(b, dict):
                continue
            kids = [b.get('next')] + [v[1] for v in b['inputs'].values() if isinstance(v[1], str)] + \
                   [v[2] for v in b['inputs'].values() if len(v) > 2 and isinstance(v[2], str)]
            for k in kids:
                if k:
                    refs.setdefault(k, []).append(bid)
        for k, ps in refs.items():
            if len(ps) > 1 or t['blocks'].get(k, {}).get('parent') not in ps:
                bad += 1
    return bad


def main():
    os.makedirs(os.path.join(ROOT, '練習'), exist_ok=True)
    os.makedirs(os.path.join(ROOT, '解答'), exist_ok=True)
    out = []
    for n, title in LESSONS:
        for practice in (True, False):
            reset()
            stage, sprites = BUILD[n](practice)
            sub = '練習' if practice else '解答'
            path = os.path.join(ROOT, sub, '第%d課_%s_%s.sb3' % (n, title, sub))
            save(path, stage, sprites)
            out.append(path)
    reset()
    stage, sprites = challenge()
    path = os.path.join(ROOT, '練習', '素材挑戰.sb3')
    save(path, stage, sprites)
    out.append(path)
    total_bad = 0
    for p in out:
        bad = check_parents(p)
        total_bad += bad
        print('%-40s %5.0f KB  parent 問題 %d' % (os.path.relpath(p, ROOT), os.path.getsize(p) / 1024, bad))
    print('共 %d 個檔案；parent 問題合計 %d' % (len(out), total_bad))


if __name__ == '__main__':
    main()
