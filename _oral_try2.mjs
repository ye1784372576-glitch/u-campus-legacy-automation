// _oral_try2.mjs —— 完整一波：隐藏遮罩 → 点▶听原音 → 按住话筒 6 秒（同时播录音）→ 看分数。
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PY = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\.venv\\Scripts\\python.exe';
const CLICKER = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\_click_at.py';
const FFP = 'C:\\Users\\YourUser\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffplay.exe';
const URL_PAGE = process.argv[2];
const CLIP = process.argv[3] || '';
const PORT = 9501;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralt2-'));

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
  'about:blank',
], { stdio: 'ignore' });

let v = null;
for (let i = 0; i < 80; i++) { try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } };
const send = (method, params = {}, sid) => new Promise((res, rej) => { const mid = ++id; pending.set(mid, { res, rej }); ws.send(JSON.stringify({ id: mid, method, params, ...(sid ? { sessionId: sid } : {}) })); });

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
try {
  const { windowId } = await send('Browser.getWindowForTarget', { targetId });
  await send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal', left: 80, top: 80, width: 1200, height: 900 } });
} catch {}
await send('Network.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Log.enable', {}, sessionId).catch(() => {});
await send('Network.setCookies', { cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })) }, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await sleep(11000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;
const S = () => ev(`(() => {
  const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const idx = lis.findIndex(x => /item-active/.test(x.className));
  const sc = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
  const mics = document.querySelectorAll('[class*="record-circle-player"]').length;
  const masks = document.querySelectorAll('.bfg-mask').length;
  return JSON.stringify({ idx, sc, mics, masks });
})()`);

const posOf = async (sel) => JSON.parse(await ev(`(() => {
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return JSON.stringify({});
  const r = el.getBoundingClientRect();
  const sx = window.screenX + (window.outerWidth - window.innerWidth) / 2;
  const sy = window.screenY + (window.outerHeight - window.innerHeight);
  return JSON.stringify({ x: Math.round(sx + r.left + r.width/2), y: Math.round(sy + r.top + r.height/2) });
})()`));

console.log('① 初始:', await S());

// ★ 关掉「鼠标取词，获取单词释义」的引导弹窗（.bfg-mask 遮罩 + 我知道了）
const guide = await posOf('div[class*="dialogButton"], [class*="dialog"] button, button, div');
const guidePos = JSON.parse(await ev(`(() => {
  const btns = [...document.querySelectorAll('div,button,span')]
    .filter(b => b.offsetParent !== null && /^(我知道了|知道了|确定|确认)$/.test((b.innerText||'').trim()));
  if (!btns.length) return JSON.stringify({});
  const r = btns[0].getBoundingClientRect();
  const sx = window.screenX + (window.outerWidth - window.innerWidth) / 2;
  const sy = window.screenY + (window.outerHeight - window.innerHeight);
  return JSON.stringify({ x: Math.round(sx + r.left + r.width/2), y: Math.round(sy + r.top + r.height/2), text: (btns[0].innerText||'').trim() });
})()`));
if (guidePos.x) {
  console.log('② 点掉引导弹窗:', guidePos);
  execFileSync(PY, [CLICKER, String(guidePos.x), String(guidePos.y)], { stdio: 'ignore' });
  await sleep(1500);
  console.log('   点完:', await S());
}

// ② 点 ▶ 听原音
const playBtn = await posOf('[class*="circle-player-wrap"] svg');
if (playBtn.x) { execFileSync(PY, [CLICKER, String(playBtn.x), String(playBtn.y)], { stdio: 'ignore' }); console.log('② 点▶ @', playBtn); }
await sleep(4000);
console.log('   听完:', await S());

// ③ 按住话筒 6 秒 + 同时播录音
const mic = await posOf('[class*="record-circle-player"]');
console.log('③ 按住话筒 @', mic);
const clipProc = CLIP ? spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' }) : null;
execFileSync(PY, [CLICKER, String(mic.x), String(mic.y), '--hold', '6'], { stdio: 'ignore' });
if (clipProc) await new Promise((r) => clipProc.on('exit', r));
console.log('   松开:', await S());
for (let i = 0; i < 10; i++) { await sleep(1000); const st = await S(); console.log(`   +${i + 1}s`, st); if (!st.includes('"sc":[]')) break; }

child.kill();
process.exit(0);
