// _vm_hook.js —— 页面内虚拟麦克风（移植自 YSJohnson/UnipusAI-Helper 的 installVirtualMicHook）
// 原理：劫持 navigator.mediaDevices.getUserMedia，用 WebAudio 的 MediaStreamDestination
//       返回一条「假麦克风」流。平台拿到的是真实的 MediaStream，录音控件能正常采到声音，
//       不需要系统虚拟声卡，也不会出现驰声 audio_time=0.0。
// 用法：由 _oral_vmic.mjs 用 CDP Page.addScriptToEvaluateOnNewDocument 在 document-start 注入。
(function () {
  if (window.__ucRec) return;
  var nav = window.navigator;
  var md = nav.mediaDevices;
  if (!md) {
    var stub = {};
    try { Object.defineProperty(nav, 'mediaDevices', { configurable: true, value: stub }); }
    catch (e) { try { nav.mediaDevices = stub; } catch (e2) { return; } }
    md = nav.mediaDevices || stub;
  }
  var nativeGUM = typeof md.getUserMedia === 'function' ? md.getUserMedia.bind(md) : null;
  var nativeGDM = typeof md.getDisplayMedia === 'function' ? md.getDisplayMedia.bind(md) : null;

  var api = {
    armed: false, buf: null, ctx: null, pad: 0.8, calls: 0,
    dur: 0, srcDur: 0, maxDur: 0, queue: [],
    ctxOf: function () {
      if (api.ctx) { try { api.ctx.resume(); } catch (e) {} return api.ctx; }
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (typeof Ctor !== 'function') throw new Error('AudioContext 不可用');
      api.ctx = new Ctor();
      try { api.ctx.resume(); } catch (e) {}
      return api.ctx;
    },
    // 把 AudioBuffer 组装成一条 MediaStream（前置 pad 静音 + 尾部 0.25s 淡出，避免爆音）
    stream: function () {
      var ctx = api.ctxOf();
      var sel = api.queue.length > 0 ? api.queue.shift() : api.buf;
      if (!sel) return ctx.createMediaStreamDestination().stream;
      var padSec = Number(api.pad) || 0;
      var sr = sel.sampleRate;
      var srcFrames = sel.length;
      var maxFrames = api.maxDur > 0 ? Math.round(api.maxDur * sr) : 0;
      if (maxFrames > 0 && srcFrames > maxFrames) srcFrames = maxFrames;
      var padFrames = Math.round(padSec * sr);
      var frames = srcFrames + padFrames;
      var ch = Math.max(1, sel.numberOfChannels || 1);
      var out = ctx.createBuffer(ch, Math.max(1, frames), sr);
      var fade = Math.min(Math.round(0.25 * sr), Math.floor(srcFrames / 4));
      for (var c = 0; c < ch; c++) {
        var src = sel.getChannelData(Math.min(c, sel.numberOfChannels - 1));
        var dst = out.getChannelData(c);
        dst.set(src.subarray(0, srcFrames), padFrames);
        for (var i = 0; i < fade; i++) dst[frames - 1 - i] *= i / fade;
      }
      var node = ctx.createBufferSource();
      node.buffer = out;
      var dest = ctx.createMediaStreamDestination();
      node.connect(dest);
      node.start();
      api.calls++;
      api.dur = out.duration;
      return dest.stream;
    },
    loadAudioBytes: function (data, pad, maxDur) {
      var padSec = typeof pad === 'number' ? pad : 0.8;
      var maxSec = typeof maxDur === 'number' ? maxDur : 0;
      api.pad = padSec; api.maxDur = maxSec;
      var bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
      if (!bytes.byteLength) {
        return Promise.resolve({ ok: true, dur: api.dur, srcDur: api.srcDur, pad: padSec, maxDur: maxSec, reused: true });
      }
      try {
        var ctx = api.ctxOf();
        var ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        return new Promise(function (resolve) {
          var settled = false;
          function done(b) { if (settled) return; settled = true;
            api.buf = b; api.srcDur = b.duration;
            var usable = maxSec > 0 ? Math.min(b.duration, maxSec) : b.duration;
            api.dur = usable + padSec;
            resolve({ ok: true, dur: api.dur, srcDur: api.srcDur, sr: b.sampleRate, pad: padSec, maxDur: maxSec });
          }
          function fail(err) { if (settled) return; settled = true;
            resolve({ ok: false, error: err && err.message ? err.message : String(err) });
          }
          try {
            var maybe = ctx.decodeAudioData(ab, done, fail);
            if (maybe && typeof maybe.then === 'function') maybe.then(done, fail);
          } catch (e) { fail(e); }
        });
      } catch (e) {
        return Promise.resolve({ ok: false, error: e && e.message ? e.message : String(e) });
      }
    },
    arm: function (flag) { api.armed = !!flag; return api.getState(); },
    push: function (bufs) { (bufs || []).forEach(function (b) { if (b && typeof b.duration === 'number') api.queue.push(b); }); return api.getState(); },
    clearQueue: function () { api.queue.length = 0; return api.getState(); },
    getState: function () {
      return { armed: api.armed, hasBuffer: !!api.buf, calls: api.calls, dur: api.dur,
               srcDur: api.srcDur, pad: api.pad, maxDur: api.maxDur, queued: api.queue.length };
    }
  };

  // 静音流：驰声 SDK 在页面加载时就调 getUserMedia 做初始化，
  // 此刻我们还没有音频可喂；若直接落到真实设备（无麦克风/被拒）就会
  // 报「录音机初始化错误: Could not start audio source」。
  // 所以：没有音频时也返回一条静音 MediaStream，保证初始化通过。
  function silentStream() {
    var ctx = api.ctxOf();
    var dest = ctx.createMediaStreamDestination();
    // 接一个 0 增益的常量源，保持 dest 处于活动状态
    try {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(dest);
      osc.start();
    } catch (e) {}
    return dest.stream;
  }
  api.silentStream = silentStream;

  var gum = function () {
    // 1) 有音频且已武装 → 返回我们的音频流
    if (api.armed && (api.buf || api.queue.length > 0)) {
      try { return Promise.resolve(api.stream()); } catch (e) { return Promise.reject(e); }
    }
    // 2) 未武装（含 SDK 初始化阶段）→ 返回静音流，保证初始化成功
    if (api.alwaysServe !== false) {
      try { return Promise.resolve(silentStream()); } catch (e) { /* 落到下面 */ }
    }
    // 3) 兜底：真实设备
    if (nativeGUM) return nativeGUM.apply(null, arguments);
    return Promise.reject(new Error('getUserMedia is not available'));
  };
  try { md.getUserMedia = gum; } catch (e) {}

  var gdm = function () {
    if (api.armed) {
      try { return Promise.resolve(api.ctxOf().createMediaStreamDestination().stream); }
      catch (e) { return Promise.reject(e); }
    }
    if (nativeGDM) return nativeGDM.apply(null, arguments);
    return Promise.reject(new Error('getDisplayMedia is not available'));
  };
  try { md.getDisplayMedia = gdm; } catch (e) {}

  window.__ucRec = api;
  console.log('[vm-hook] 虚拟麦克风已就绪');
})();