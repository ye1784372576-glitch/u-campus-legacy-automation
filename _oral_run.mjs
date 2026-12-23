// _oral_run.mjs —— 自动跑一道「跟读」题：点录音 + 同时播放对应句子音频（走系统扬声器，麦克风拾音）。
// 用法: node _oral_run.mjs <页面URL> <句子文件夹> [--dry]
import { readFileSync, mkdtempSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL_PAGE = process.argv[2];
const DIR = resolve(process.argv[3] || '.');
const DRY = process.argv.includes('--dry');
const PORT = Number(process.env.ORAL_PORT || 9460);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralrun-'));

const clips = readdirSync(DIR).filter((f) => /\.(mp3|wav)$/i.test(f)).sort();
if (!clips.length) { console.error('文件夹里没有音频'); process.exit(2); }
console.log('句子数:', clips.length, clips.join(', '));

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--use-fake-ui-for-media-stream',   // 自动同意麦克风授权（不替换真实设备）
  '--autoplay-policy=no-user-gesture-required',
  '--window-size=1280,900', 'about:blank',
], { stdio: 'ignore' });

let v = null;
for (let i = 0; i < 60; i++) {
  try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; }
  catch { await sleep(250); }
}
if (!v) { console.error('CDP 没起来'); child.kill(); process.exit(3); }

const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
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
await send('Network.setCookies', {
  cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })),
}, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await sleep(9000);

const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  return r?.result?.value;
};

const state = () => ev(`(() => {
  const pick = (sel) => document.querySelector(sel);
  const li = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const activeIdx = li.findIndex(x => /item-active/.test(x.className));
  const rec = document.querySelector('[class*="record-wrap"]');
  const score = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
  return JSON.stringify({ active: activeIdx, total: li.length, hasRec: !!rec,
    recCls: rec ? String(rec.className).slice(0,60) : '', scores: score.slice(0,8) });
})()`);

const clickRec = () => ev(`(() => {
  const rec = document.querySelector('[class*="record-wrap"]');
  if (!rec) return 'no-rec';
  const btn = rec.querySelector('svg,div,span') || rec;
  btn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  rec.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return 'clicked';
})()`);

// 用 PowerShell SoundPlayer 播 wav/mp3（mp3 需转 wav；这里直接交给 MCI 走 powershell 调用 wmplayer 不靠谱）
const playClip = (file) => new Promise((res) => {
  const p = spawn('powershell', ['-NoProfile', '-Command',
    `$p=New-Object System.Media.SoundPlayer '${file}'; $p.PlaySync()`], { stdio: 'ignore' });
  p.on('exit', res);
});

console.log('初始状态:', await state());

if (DRY) { console.log('dry 结束'); child.kill(); process.exit(0); }

for (let i = 0; i < clips.length; i++) {
  const st0 = JSON.parse(await state());
  console.log(`\n[第 ${i + 1} 句] 当前 active=${st0.active} total=${st0.total} 分数=${JSON.stringify(st0.scores)}`);
  const c = await clickRec();
  console.log('  点击录音:', c, '→ 同步播音', clips[i]);
  const file = join(DIR, clips[i]);
  if (/\.wav$/i.test(file)) await playClip(file);
  else console.log('  （mp3 不能直接播，先转 wav）');
  await sleep(6000);
  const st1 = JSON.parse(await state());
  console.log(`  录完: active=${st1.active} 分数=${JSON.stringify(st1.scores)}`);
}

await sleep(3000);
console.log('\n最终状态:', await state());
child.kill();
process.exit(0);
