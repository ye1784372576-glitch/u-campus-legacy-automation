// _oral_auto.mjs —— 自动做「跟读题」：逐句点录音 + 播对应音频（VB-Cable 线路）。
// 前提：Windows 默认录音设备 = CABLE Output，默认播放设备 = CABLE Input（脚本不改系统设置）。
// 用法: node _oral_auto.mjs <页面URL> <句子文件夹> [--from 1] [--only 1] [--dry]
import { readFileSync, mkdtempSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const FFDIR = 'C:\\Users\\YourUser\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin';
const FFP = join(FFDIR, 'ffplay.exe');
const URL_PAGE = process.argv[2];
const DIR = resolve(process.argv[3] || '.');
const DRY = process.argv.includes('--dry');
const argNum = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const FROM = argNum('--from', 1);
const ONLY = argNum('--only', 0);
const PORT = Number(process.env.ORAL_PORT || 9480);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralauto-'));
const clips = readdirSync(DIR).filter((f) => /\.(mp3|wav)$/i.test(f)).sort();
console.log(`[准备] ${DIR} 共 ${clips.length} 条音频`);

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--use-fake-ui-for-media-stream',
  '--autoplay-policy=no-user-gesture-required',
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
await send('Network.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Network.setCookies', { cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })) }, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await sleep(10000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;

const S = () => ev(`(() => {
  const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const idx = lis.findIndex(x => /item-active/.test(x.className));
  const rec = document.querySelector('[class*="record-wrap"]');
  const sc = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
  const txt = lis[idx] ? (lis[idx].innerText||'').replace(/\\s+/g,' ').slice(0,70) : '';
  return JSON.stringify({ idx, total: lis.length, rec: !!rec, scores: sc, txt });
})()`);

// 真正能触发 React 录音按钮的一段：pointerdown → mousedown → mouseup → click，并且对最内层元素派发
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

const play = (file) => new Promise((res) => {
  const p = spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', file], { stdio: 'ignore' });
  p.on('exit', res);
});

console.log('初始:', await S());
if (DRY) { child.kill(); process.exit(0); }

let done = 0;
for (let i = FROM - 1; i < clips.length; i++) {
  const st = JSON.parse(await S());
  if (st.idx < 0) { console.log('当前没有高亮句子，可能已完成'); break; }
  console.log(`\n[第 ${i + 1} 句] 页面高亮第 ${st.idx + 1}/${st.total} 句：${st.txt}`);
  const before = st.scores.length;
  const c = await CLICK();
  const file = join(DIR, clips[i]);
  console.log(`  点击录音 → ${c} ；播放 ${clips[i]}`);
  await play(file);
  // 等评分出现（最多 15 秒）
  let scored = null;
  for (let t = 0; t < 15; t++) {
    await sleep(1000);
    const s2 = JSON.parse(await S());
    if (s2.scores.length > before) { scored = s2.scores[s2.scores.length - 1]; break; }
  }
  console.log('  评分:', scored ?? '(没出现分数)');
  done++;
  if (ONLY && done >= ONLY) { console.log('已达到 --only 上限，停止'); break; }
  await sleep(1200);
}

await sleep(2000);
console.log('\n最终:', await S());
child.kill();
process.exit(0);
