// _oral_flow.mjs —— 按用户说的顺序走：① 我知道了 → ② 确定 → ③ 麦克风（按住录音，同时播音频）
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PY = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\.venv\\Scripts\\python.exe';
const CLICKER = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\_click_at.py';
const FFP = 'C:\\Users\\YourUser\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffplay.exe';
const URL_PAGE = process.argv[2];
const CLIP = process.argv[3] || '';
const PORT = 9503;
const SHOTDIR = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\_tmp_oral\\flow';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralfl-'));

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
await send('Network.setCookies', { cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })) }, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await sleep(11000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;

const S = () => ev(`(() => {
  const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const idx = lis.findIndex(x => /item-active/.test(x.className));
  const sc = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
  const masks = document.querySelectorAll('.bfg-mask').length;
  const btns = [...document.querySelectorAll('div,button,span')]
    .filter(b => b.offsetParent !== null && /^(我知道了|确定|确认|开始录音|开始|好的)$/.test((b.innerText||'').trim()))
    .map(b => (b.innerText||'').trim());
  return JSON.stringify({ idx, sc, masks, btns });
})()`);

const shot = async (name) => {
  try {
    const r = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1200, height: 860, scale: 1 } }, sessionId);
    writeFileSync(join(SHOTDIR, name), Buffer.from(r.data, 'base64'));
  } catch {}
};

const posOfText = (re) => ev(`(() => {
  // 只取「中心点真的在自己身上」的那个（避免点到隐藏/被遮住的同名按钮）
  const vis = [...document.querySelectorAll('div,button,span')]
    .filter(b => b.offsetParent !== null && new RegExp(${JSON.stringify(re)}).test((b.innerText||'').trim()))
    .filter(b => { const r = b.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2); return el === b || (el && b.contains(el)); });
  if (!vis.length) return JSON.stringify({});
  const r = vis[0].getBoundingClientRect();
  const sx = window.screenX + (window.outerWidth - window.innerWidth) / 2;
  const sy = window.screenY + (window.outerHeight - window.innerHeight);
  return JSON.stringify({ x: Math.round(sx + r.left + r.width/2), y: Math.round(sy + r.top + r.height/2), text: (vis[0].innerText||'').trim() });
})()`).then(JSON.parse);

const _unused = (re) => ev(`(() => {
  const btns = [...document.querySelectorAll('div,button,span')]
    .filter(b => b.offsetParent !== null && new RegExp(${JSON.stringify(re)}).test((b.innerText||'').trim()));
  if (!btns.length) return JSON.stringify({});
  const r = btns[0].getBoundingClientRect();
  const sx = window.screenX + (window.outerWidth - window.innerWidth) / 2;
  const sy = window.screenY + (window.outerHeight - window.innerHeight);
  return JSON.stringify({ x: Math.round(sx + r.left + r.width/2), y: Math.round(sy + r.top + r.height/2), text: (btns[0].innerText||'').trim() });
})()`).then(JSON.parse);

const posOfSel = (sel) => ev(`(() => {
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return JSON.stringify({});
  const r = el.getBoundingClientRect();
  const sx = window.screenX + (window.outerWidth - window.innerWidth) / 2;
  const sy = window.screenY + (window.outerHeight - window.innerHeight);
  return JSON.stringify({ x: Math.round(sx + r.left + r.width/2), y: Math.round(sy + r.top + r.height/2) });
})()`).then(JSON.parse);

await shot('0-open.png');
console.log('① 打开:', await S());

// ① 我知道了
let p = await posOfText('^我知道了$');
if (p.x) { console.log('② 点「我知道了」@', p); execFileSync(PY, [CLICKER, String(p.x), String(p.y)], { stdio: 'ignore' }); await sleep(1500); }
console.log('   现在:', await S());
await shot('1-after-guide.png');

// ② 确定
p = await posOfText('^(确定|确认)$');
if (p.x) { console.log('③ 点「确定」@', p); execFileSync(PY, [CLICKER, String(p.x), String(p.y)], { stdio: 'ignore' }); await sleep(1500); }
else console.log('③ 没有「确定」按钮');
console.log('   现在:', await S());
await shot('2-after-ok.png');

// ③ 麦克风（按住 6 秒，同时播音频）
const mic = await posOfSel('[class*="record-circle-player"]');
if (mic.x) {
  console.log('④ 按住麦克风 @', mic);
  const clipProc = CLIP ? spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' }) : null;
  execFileSync(PY, [CLICKER, String(mic.x), String(mic.y), '--hold', '6'], { stdio: 'ignore' });
  if (clipProc) await new Promise((r) => clipProc.on('exit', r));
}
for (let i = 0; i < 12; i++) {
  await sleep(1000);
  const st = await S();
  console.log(`   +${i + 1}s`, st);
  if (!/\"sc\":\[\]/.test(st)) { console.log('   ★ 出现分数'); break; }
}
await shot('3-after-record.png');
console.log('最终截图已存到', SHOTDIR);
child.kill();
process.exit(0);
