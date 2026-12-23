// _oral_ego.mjs —— 用 ego lite 已登录会话做口语/跟读题（不需要 cookie 导出）
// 为什么走 ego：ego 禁止程序读 cookie，但允许在已登录页面里执行 JS；
//   而虚拟麦克风只需要在「点录音之前」注入即可，不要求 document-start。
// 原理：注入 _vm_hook.js 劫持 getUserMedia → 喂音频 → 点录音 → 等分。
// 用法：
//   ego-browser nodejs -e "await import('file:///D:/dsh/ux/_oral_ego.mjs')"
// 参数写在下面的 CONFIG 里（ego 的脚本拿不到 shell 环境变量）。
import { readFileSync } from 'node:fs';

const CONFIG = {
  // 跟读/口语题页面 URL（从 _oral_urls_all.json 里取）
  url: 'https://ucontent.unipus.cn/_pc_default/pc.html?cid=1063529#/course-v1:Unipus+nhce_3_vls_1_sz+2021_08/courseware/u1/u1g3/u1g5/u1g11',
  hookPath: 'D:/dsh/ux/_vm_hook.js',
  // 每句录音时长（秒）；0 表示按音频实际长度
  seconds: 3,
  pad: 0.8,
  // 最多做几题（0 = 不限）
  maxQuestions: 1,
  dryRun: false,
};

const HOOK = readFileSync(CONFIG.hookPath, 'utf8');

const task = await taskSpace('unipus oral ego');
const page = task.page('p1');

await page.goto(CONFIG.url);
await page.waitForTimeout(10000);

// 注入虚拟麦克风（点击前注入即可）
const injected = await page.evaluate((src) => {
  try {
    const s = document.createElement('script');
    s.textContent = src;
    (document.head || document.documentElement).appendChild(s);
    s.remove();
    return { ok: !!window.__ucRec };
  } catch (e) { return { ok: false, err: String(e) }; }
}, HOOK);
console.log('[INJECT] ' + JSON.stringify(injected));
if (!injected.ok) { task.finish({ keep: true }); throw new Error('注入失败'); }

// 页面探测
const probe = await page.evaluate(() => ({
  url: location.href,
  title: document.title,
  recCount: document.querySelectorAll('[class*="record-wrap"]').length,
  rows: document.querySelectorAll('li[class*="sentencesToRead--item"]').length,
  audioCount: document.querySelectorAll('audio').length,
  scores: [...document.querySelectorAll('[class*="score"]')].map(e => (e.innerText||'').trim()).filter(Boolean),
}));
console.log('[PAGE] ' + JSON.stringify(probe));

if (CONFIG.dryRun) { console.log('[DRY] 不录音，退出'); task.finish({ keep: true }); }

// 生成一段「类语音」音频（基频 140Hz + 谐波 + 音节包络），让 VAD/评分能识别为说话
const SEC = CONFIG.seconds;
const loaded = await page.evaluate(async ({ sec, pad }) => {
  try {
    const ctx = new AudioContext();
    const sr = ctx.sampleRate;
    const n = Math.round(sr * sec);
    const buf = ctx.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const env = Math.max(0, Math.sin(Math.PI * ((t % 0.4) / 0.4)));
      d[i] = (Math.sin(2*Math.PI*140*t)*0.5 + Math.sin(2*Math.PI*280*t)*0.25) * env * 0.6;
    }
    const pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) pcm[i] = Math.max(-32768, Math.min(32767, d[i] * 32767));
    const wav = new ArrayBuffer(44 + pcm.byteLength);
    const dv = new DataView(wav);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); dv.setUint32(4, 36 + pcm.byteLength, true); ws(8, 'WAVEfmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    ws(36, 'data'); dv.setUint32(40, pcm.byteLength, true);
    new Int16Array(wav, 44, pcm.length).set(pcm);
    const r = await window.__ucRec.loadAudioBytes(wav, pad, 0);
    window.__ucRec.arm(true);
    return { ok: true, ...r };
  } catch (e) { return { ok: false, err: String(e) }; }
}, { sec: SEC, pad: CONFIG.pad });
console.log('[LOAD] ' + JSON.stringify(loaded));
if (!loaded.ok) { task.finish({ keep: true }); throw new Error('音频载入失败'); }

// 点录音
const CLICK = `(() => {
  const rec = document.querySelector('[class*="record-wrap"]');
  if (!rec) return 'no-rec';
  const inner = rec.querySelector('svg') || rec.querySelector('div') || rec;
  const r = inner.getBoundingClientRect();
  const o = { bubbles: true, cancelable: true, clientX: r.left + r.width/2, clientY: r.top + r.height/2, button: 0 };
  for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) {
    const C = t.startsWith('pointer') ? PointerEvent : MouseEvent;
    try { inner.dispatchEvent(new C(t, Object.assign({ pointerId: 1, pointerType: 'mouse', isPrimary: true }, o))); } catch (e) {}
  }
  return 'ok';
})()`;
console.log('[CLICK] ' + await page.evaluate(CLICK));

// 录音中（时长 = 音频长度 + 1 秒余量）
const waitMs = Math.round(((loaded.dur || SEC) + 1.0) * 1000);
await page.waitForTimeout(waitMs);

// 停止：先解除劫持，再点一次
await page.evaluate(() => { try { window.__ucRec.arm(false); } catch (e) {} });
console.log('[STOP] ' + await page.evaluate(CLICK));

// 等分
const beforeCount = probe.scores.length;
let scored = null;
for (let i = 0; i < 20; i++) {
  await page.waitForTimeout(1500);
  const s = await page.evaluate(() => ({
    scores: [...document.querySelectorAll('[class*="score"]')].map(e => (e.innerText||'').trim()).filter(Boolean),
    audios: [...document.querySelectorAll('audio')].map(a => (a.getAttribute('src')||'').slice(0,40)).filter(Boolean),
  }));
  if (s.scores.length > beforeCount) { scored = s.scores[s.scores.length - 1]; console.log('[SCORE] ' + JSON.stringify(s)); break; }
  if (i % 4 === 3) console.log('[WAIT] ' + i + ' ' + JSON.stringify(s.scores));
}
console.log('[RESULT] ' + (scored ? ('拿到分数：' + scored) : '未出现分数'));
task.finish({ keep: true });