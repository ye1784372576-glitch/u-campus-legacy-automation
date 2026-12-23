// _oral_click_test.mjs —— 打开跟读页，用 SendInput（硬件级点击）点第 1 句的录音按钮，观察是否有评分。
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PY = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\.venv\\Scripts\\python.exe';
const CLICKER = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\_click_at.py';
const URL_PAGE = process.argv[2];
const CLIP = process.argv[3] || '';
const PORT = Number(process.env.ORAL_PORT || 9495);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralclk-'));

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--start-maximized',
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
  return JSON.stringify({ idx, sc });
})()`);

// 让窗口到前台（SendInput 需要目标窗口在最前）
try {
  await ev(`window.focus()`);
} catch {}

// 先把窗口摆到固定位置，消除最大化带来的坐标偏差
try {
  const { windowId } = await send('Browser.getWindowForTarget', { targetId });
  await send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal', left: 60, top: 60, width: 1200, height: 900 } });
  await sleep(1500);
} catch (e) { console.log('摆窗口失败:', String(e).slice(0, 60)); }

const pos = JSON.parse(await ev(`(() => {
  const el = document.querySelector('[class*="record-circle-player"]');
  const r = el.getBoundingClientRect();
  const sx = window.screenX + (window.outerWidth - window.innerWidth) / 2;
  const sy = window.screenY + (window.outerHeight - window.innerHeight);
  return JSON.stringify({ x: Math.round(sx + r.left + r.width / 2), y: Math.round(sy + r.top + r.height / 2) });
})()`));
console.log('屏幕坐标:', pos, '初始:', await S());

try { execFileSync(PY, [CLICKER, String(pos.x), String(pos.y)], { stdio: 'inherit' }); } catch (e) { console.log('点击器失败', String(e).slice(0, 80)); }

// 同时播放音频（若给了文件）
if (CLIP) {
  const p = spawn('C:\\Users\\YourUser\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffplay.exe',
    ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' });
  await new Promise((r) => p.on('exit', r));
}

for (let i = 0; i < 12; i++) {
  await sleep(1000);
  console.log(`  +${i + 1}s`, await S());
}
child.kill();
process.exit(0);
