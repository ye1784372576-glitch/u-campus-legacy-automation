// _oral_vmic.mjs —— 跟读/口语题：用「浏览器虚拟麦克风」替代系统虚拟声卡
// 移植自 YSJohnson/UnipusAI-Helper（AGPL-3.0）的 speakingSolvers 思路：
//   1) document-start 注入 _vm_hook.js（劫持 getUserMedia）
//   2) 取平台原声（<audio src> 或题面自带音频）→ 下载字节 → AudioContext.decodeAudioData
//   3) 写入 window.__ucRec、arm(true)，点录音，等 dur 秒，再点停止
//   4) finally 里 arm(false) 恢复真实麦克风
// 与旧方案的区别：不需要 VB-Cable、不需要外放拾音；平台拿到的是真 MediaStream。
// 用法: node _oral_vmic.mjs <页面URL> [--dry] [--only N] [--from N] [--pad 0.8] [--keep]
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { synthesize } from './_oral_tts.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PAGE = process.argv[2];
const DRY = process.argv.includes('--dry');
const KEEP = process.argv.includes('--keep');
const argNum = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const FROM = argNum('--from', 1);
const ONLY = argNum('--only', 0);
const PAD = argNum('--pad', 0.8);
const PORT = Number(process.env.ORAL_PORT || 9490);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!PAGE) { console.error('用法: node _oral_vmic.mjs <页面URL> [--dry] [--only N]'); process.exit(2); }
const hookSrc = readFileSync(join(HERE, '_vm_hook.js'), 'utf8');
// cookie：优先账号目录；--account 指定，默认 me；也支持根目录 _cookies.json
const argStr = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ACC = argStr('--account', 'me');
const cookieCandidates = [
  join(HERE, 'accounts', ACC, '_cookies.json'),
  join(HERE, '_cookies.json'),
];
let cfg = null, cfgPath = null;
for (const p of cookieCandidates) {
  try { cfg = JSON.parse(readFileSync(p, 'utf8')); cfgPath = p; break; } catch {}
}
if (!cfg) { console.error('找不到 cookie：试过 ' + cookieCandidates.join(' , ')); process.exit(4); }
console.log('[cookie] ' + cfgPath + '（' + (cfg.cookies || []).length + ' 条）');
const profile = mkdtempSync(join(tmpdir(), 'vmoral-'));

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--autoplay-policy=no-user-gesture-required',
  '--use-fake-ui-for-media-stream',
  '--window-size=1280,900', 'about:blank',
], { stdio: 'ignore' });

let v = null;
for (let i = 0; i < 80; i++) { try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(250); } }
if (!v) { console.error('CDP 没起来'); child.kill(); process.exit(3); }

const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
};
const send = (method, params = {}, sid) => new Promise((res, rej) => {
  const mid = ++id; pending.set(mid, { res, rej });
  ws.send(JSON.stringify({ id: mid, method, params, ...(sid ? { sessionId: sid } : {}) }));
});

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Network.enable', {}, sessionId);
// 关键：document-start 注入，先于页面任何脚本拿到 getUserMedia
await send('Page.addScriptToEvaluateOnNewDocument', { source: hookSrc }, sessionId);
await send('Network.setCookies', { cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })) }, sessionId);
await send('Page.navigate', { url: PAGE }, sessionId);
await sleep(11000);

const ev = async (expr, awaitPromise = true) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise, userGesture: true }, sessionId);
  if (r?.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r?.result?.value;
};

console.log('[1] 虚拟麦克风已注入?', await ev('!!window.__ucRec'));
console.log('[2] 页面状态:', await ev(`(() => {
  const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const idx = lis.findIndex(x => /item-active/.test(x.className));
  const rec = document.querySelector('[class*="record-wrap"]');
  const sc = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
  return JSON.stringify({ idx, total: lis.length, rec: !!rec, scores: sc.length, txt: lis[idx] ? (lis[idx].innerText||'').replace(/\\s+/g,' ').slice(0,60) : '' });
})()`));

if (DRY) { console.log('[dry] 不录音，退出'); if (!KEEP) child.kill(); process.exit(0); }

// 页面内：取当前句的原声 URL（平台样音）
const SRC = () => ev(`(() => {
  const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const idx = lis.findIndex(x => /item-active/.test(x.className));
  const scope = idx >= 0 ? lis[idx] : document;
  const aud = [...scope.querySelectorAll('audio')].map(a => a.getAttribute('src')).filter(s => s && /^https?:/i.test(s));
  if (aud.length) return aud[0];
  const all = [...document.querySelectorAll('audio')].map(a => a.getAttribute('src')).filter(s => s && /^https?:/i.test(s));
  return all[0] || '';
})()`);

// 页面内：下载音频字节并写入虚拟麦克风（同源，避免 CORS）
// 页面内：下载音频字节并写入虚拟麦克风（同源，避免 CORS）
const LOAD = (url, pad) => ev(`(async () => {
  const u = ${JSON.stringify(url)};
  if (!u) return JSON.stringify({ ok: false, error: 'no audio url' });
  const resp = await fetch(u, { credentials: 'include' });
  const buf = await resp.arrayBuffer();
  const r = await window.__ucRec.loadAudioBytes(buf, ${pad}, 0);
  if (!r.ok) return JSON.stringify(r);
  window.__ucRec.arm(true);
  return JSON.stringify(r);
})()`);

// 页面内：直接喂 base64 字节（TTS 合成用；不经过网络，绕开 CORS）
const LOAD_B64 = (b64, pad) => ev(`(async () => {
  const s = ${JSON.stringify(b64)};
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const r = await window.__ucRec.loadAudioBytes(bytes, ${pad}, 0);
  if (!r.ok) return JSON.stringify(r);
  window.__ucRec.arm(true);
  return JSON.stringify(r);
})()`);

// 页面内：取当前句的文本（没有原声时，用它做 TTS 稿）
const CURTEXT = () => ev(`(() => {
  const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const idx = lis.findIndex(x => /item-active/.test(x.className));
  const node = idx >= 0 ? lis[idx] : null;
  if (!node) return '';
  return (node.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 500);
})()`);

const CLICK = () => ev(`(() => {
  const rec = document.querySelector('[class*="record-wrap"]');
  if (!rec) return 'no-rec';
  const inner = rec.querySelector('svg') || rec.querySelector('div') || rec;
  const r = inner.getBoundingClientRect();
  const opts = { bubbles: true, cancelable: true, clientX: r.left + r.width/2, clientY: r.top + r.height/2, button: 0 };
  for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) {
    const Ctor = t.startsWith('pointer') ? PointerEvent : MouseEvent;
    try { inner.dispatchEvent(new Ctor(t, Object.assign({ pointerId: 1, pointerType: 'mouse', isPrimary: true }, opts))); } catch (e) {}
  }
  return 'ok';
})()`);

const STATE = () => ev(`(() => {
  const sc = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
  const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const idx = lis.findIndex(x => /item-active/.test(x.className));
  const mic = window.__ucRec ? window.__ucRec.getState() : null;
  return JSON.stringify({ idx, scores: sc, mic });
})()`);

let done = 0;
for (let n = FROM; !ONLY || done < ONLY; n++) {
  const st = JSON.parse(await STATE());
  if (st.idx < 0) { console.log('没有高亮句，可能已全部完成'); break; }
  const url = await SRC();
  console.log(`\n[第 ${n} 句] 高亮 idx=${st.idx}，样音=${url ? url.slice(0, 80) + '…' : '(无原声)'}`);
  const before = st.scores.length;
  let loaded;
  if (url) {
    // 路线 A：有平台原声 → 直接当「自己读的」喂进去（跟读题最理想）
    loaded = JSON.parse(await LOAD(url, PAD));
  } else {
    // 路线 B：没有原声 → 取题面文本，用本地 SAPI 合成，再喂进去（口语/朗读题）
    const txt = await CURTEXT();
    if (!txt) { console.log('  既无原声也无文本，跳过'); break; }
    console.log(`  无原声，TTS 合成：${txt.slice(0, 70)}`);
    const wav = await synthesize(txt);
    if (!wav) { console.log('  TTS 合成失败，跳过'); break; }
    loaded = JSON.parse(await LOAD_B64(wav.toString('base64'), PAD));
  }
  if (!loaded.ok) { console.log('  载入虚拟麦克风失败:', loaded.error); break; }
  console.log(`  已载入 ${loaded.srcDur?.toFixed(2)}s（含 pad 共 ${loaded.dur?.toFixed(2)}s），armed`);
  console.log('  点击录音 →', await CLICK());
  await sleep(Math.round((loaded.dur + 1.0) * 1000));
  await ev('window.__ucRec && window.__ucRec.arm(false); "ok"');
  let scored = null;
  for (let t = 0; t < 20; t++) {
    await sleep(1000);
    const s2 = JSON.parse(await STATE());
    if (s2.scores.length > before) { scored = s2.scores[s2.scores.length - 1]; break; }
  }
  console.log('  评分:', scored ?? '(未出现)');
  done++;
  await sleep(1500);
}

console.log('\n最终:', await STATE());
if (!KEEP) child.kill();
process.exit(0);