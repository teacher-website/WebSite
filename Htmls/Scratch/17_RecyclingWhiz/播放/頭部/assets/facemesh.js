/* =========================================================
   facemesh.js — 讓轉出來的網頁支援 Facemesh2Scratch 積木
   ---------------------------------------------------------
   積木與座標換算完全比照 stretch3 上的 Facemesh2Scratch：
     x 座標 = 240 − 像素x × 倍率（不鏡像時整組變號）
     y 座標 = 180 − 像素y × 倍率
     偵測不到臉時回傳「空字串」，不是 0
     臉部 468 個點，選單編號 1～468（1 ＝ 第一個點）
   分析畫面固定 640×480，與原擴充功能一致。
   模型：MediaPipe Face Mesh，全部內嵌，不需要網路。
   ========================================================= */
(function () {
  'use strict';
  var V = window.SB3Video;
  if (!V) { console.warn('facemesh: 缺少 aivideo.js'); return; }
  var W = V.ANALYZE_W, H = V.ANALYZE_H;
  var MAX_FACES = 4;

  /* 教材常用的點（編號為選單上的 1 起算值） */
  var NAMED = {
    2: '鼻尖', 11: '額頭頂端', 153: '下巴', 235: '臉部右緣', 455: '臉部左緣',
    14: '上唇中央', 18: '下唇中央', 62: '右嘴角', 292: '左嘴角',
    160: '右眼上緣', 146: '右眼下緣', 387: '左眼上緣', 375: '左眼下緣',
    106: '右眉中央', 335: '左眉中央'
  };

  function FaceTracker(provider) {
    this.provider = provider;
    this.faces = [];              // [[[px,py,z] ×468], …]
    this._fm = null; this._busy = false; this._running = false; this._blobs = null;
    this.status = '尚未啟動';
  }
  FaceTracker.prototype.start = function () {
    var self = this;
    if (this._running) return;
    if (typeof window.FaceMesh !== 'function') { this.status = '缺少臉部偵測模型'; return; }
    this._running = true;
    this.status = '正在載入臉部模型…';
    if (!this._blobs) this._blobs = V.makeBlobs(window.FM_ASSETS || {});
    var urls = this._blobs;
    this._fm = new window.FaceMesh({ locateFile: function (f) { return urls[f] || f; } });
    this._fm.setOptions({
      maxNumFaces: MAX_FACES, refineLandmarks: false,
      minDetectionConfidence: 0.5, minTrackingConfidence: 0.5
    });
    this._fm.onResults(function (res) {
      var list = res && res.multiFaceLandmarks;
      if (list && list.length) {
        var out = [];
        for (var f = 0; f < list.length; f++) {
          var F = list[f], pts = [];
          for (var i = 0; i < F.length; i++) pts.push([F[i].x * W, F[i].y * H, F[i].z || 0]);
          out.push(pts);
        }
        self.faces = out; self.status = '偵測中（' + out.length + ' 張臉）';
      } else { self.faces = []; self.status = '看不到臉'; }
      self._busy = false;
    });
    (function loop() {
      if (!self._running) return;
      if (!self._busy && self.provider.videoReady) {
        var cv = self.provider.getFrame({ dimensions: [W, H], mirror: false, format: 'canvas', cacheTimeout: 0 });
        if (cv) {
          self._busy = true;
          try { self._fm.send({ image: cv }).catch(function () { self._busy = false; }); }
          catch (e) { self._busy = false; }
        }
      }
      setTimeout(loop, 60);
    })();
  };
  FaceTracker.prototype.stop = function () {
    this._running = false; this.faces = []; this.status = '已停止';
  };

  function Facemesh2Scratch(runtime, tracker) {
    this.runtime = runtime; this.tracker = tracker;
    this.ratio = 0.75; this.mirror = true;
  }
  Facemesh2Scratch.prototype.getInfo = function () {
    var kp = [], i;
    for (i = 1; i <= 468; i++) {
      kp.push({ text: NAMED[i] ? (i + ' ' + NAMED[i]) : String(i), value: String(i) });
    }
    var persons = [];
    for (i = 1; i <= MAX_FACES; i++) persons.push({ text: String(i), value: String(i) });
    var arg = {
      PERSON_NUMBER: { type: 'string', menu: 'personNumberMenu', defaultValue: '1' },
      KEYPOINT: { type: 'string', menu: 'keypointMenu', defaultValue: '1' }
    };
    return {
      id: 'facemesh2scratch', name: 'Facemesh2Scratch',
      blocks: [
        { opcode: 'getX', blockType: 'reporter', text: '第 [PERSON_NUMBER] 人的 [KEYPOINT] 的 x 座標', arguments: arg },
        { opcode: 'getY', blockType: 'reporter', text: '第 [PERSON_NUMBER] 人的 [KEYPOINT] 的 y 座標', arguments: arg },
        { opcode: 'getPeopleCount', blockType: 'reporter', text: '人數' },
        { opcode: 'videoToggle', blockType: 'command', text: '將攝影機 [VIDEO_STATE]',
          arguments: { VIDEO_STATE: { type: 'string', menu: 'videoMenu', defaultValue: 'on' } } },
        { opcode: 'setVideoTransparency', blockType: 'command', text: '將攝影機的透明度設為 [TRANSPARENCY]',
          arguments: { TRANSPARENCY: { type: 'number', defaultValue: 50 } } },
        { opcode: 'setRatio', blockType: 'command', text: '將倍率設為 [RATIO]',
          arguments: { RATIO: { type: 'string', menu: 'ratioMenu', defaultValue: '0.75' } } }
      ],
      menus: {
        personNumberMenu: { acceptReporters: true, items: persons },
        keypointMenu: { acceptReporters: true, items: kp },
        videoMenu: { acceptReporters: true, items: [
          { text: '關閉', value: 'off' }, { text: '鏡像開啟', value: 'on' },
          { text: '開啟（不鏡像）', value: 'on-flipped' }] },
        ratioMenu: { acceptReporters: true, items: ['0.5', '0.75', '1', '1.5', '2.0'] }
      }
    };
  };
  Facemesh2Scratch.prototype._pt = function (person, keypoint) {
    var f = parseInt(person, 10) - 1, k = parseInt(keypoint, 10) - 1;
    var faces = this.tracker.faces;
    if (f < 0 || f >= faces.length) return null;
    var pts = faces[f];
    return (k >= 0 && k < pts.length) ? pts[k] : null;
  };
  Facemesh2Scratch.prototype.getX = function (a) {
    var p = this._pt(a.PERSON_NUMBER, a.KEYPOINT); if (!p) return '';
    var v = 240 - p[0] * this.ratio;
    return this.mirror ? v : -v;
  };
  Facemesh2Scratch.prototype.getY = function (a) {
    var p = this._pt(a.PERSON_NUMBER, a.KEYPOINT);
    return p ? (180 - p[1] * this.ratio) : '';
  };
  Facemesh2Scratch.prototype.getPeopleCount = function () {
    return this.tracker.faces.length;
  };
  Facemesh2Scratch.prototype.videoToggle = function (a) {
    var video = this.runtime.ioDevices.video, self = this;
    if (a.VIDEO_STATE === 'off') { video.disableVideo(); this.tracker.stop(); return; }
    this.mirror = (a.VIDEO_STATE === 'on');
    video.mirror = this.mirror;
    var r = video.enableVideo();
    if (r && r.then) r.then(function () { self.tracker.start(); },
                            function () { self.tracker.status = self.tracker.provider.error || '攝影機無法開啟'; });
    else this.tracker.start();
  };
  Facemesh2Scratch.prototype.setVideoTransparency = function (a) {
    this.runtime.ioDevices.video.setPreviewGhost(Number(a.TRANSPARENCY) || 0);
  };
  Facemesh2Scratch.prototype.setRatio = function (a) {
    var v = parseFloat(a.RATIO); if (!isNaN(v) && v > 0) this.ratio = v;
  };

  window.SB3Facemesh = {
    install: function (vm) {
      var provider = V.get(vm);
      var tracker = new FaceTracker(provider);
      var ext = new Facemesh2Scratch(vm.runtime, tracker);
      V.registerExtension(vm, 'facemesh2scratch', ext);
      window.__facemesh = { provider: provider, tracker: tracker, ext: ext };
      return ext;
    }
  };
})();
