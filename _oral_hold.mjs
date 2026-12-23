// _oral_hold.mjs —— 测试「按住录音」：按住话筒按钮 N 秒（同时播音频），松开后看是否出现评分。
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
const HOLD = Number(process.argv[4] || 6);
const PORT = 9498;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralhold-'));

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
  const classes = [...new Set([...document.querySelectorAll('[class*="record"]')].map(e => String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className)))].slice(0,6);
  return JSON.stringify({ idx, sc, classes });
})()`);

const pos = JSON.parse(await ev(`(() => {
  const el = document.querySelector('[class*="record-circle-player"]');
  const r = el.getBoundingClientRect();
  const sx = window.screenX + (window.outerWidth - window.innerWidth) / 2;
  const sy = window.screenY + (window.outerHeight - window.innerHeight);
  return JSON.stringify({ x: Math.round(sx + r.left + r.width/2), y: Math.round(sy + r.top + r.height/2) });
})()`));

console.log('初始:', await S());
console.log(`按住 ${HOLD} 秒 @ ${pos.x},${pos.y}`);
const clipProc = CLIP ? spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' }) : null;
execFileSync(PY, [CLICKER, String(pos.x), String(pos.y), '--hold', String(HOLD)], { stdio: 'inherit' });
if (clipProc) await new Promise((r) => clipProc.on('exit', r));
for (let i = 0; i < 10; i++) { await sleep(1000); console.log(`  +${i + 1}s`, await S()); }
child.kill();
process.exit(0);
