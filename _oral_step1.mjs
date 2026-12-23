// _oral_step1.mjs —— 按「先点确定、再录音」的流程走一遍，逐步打印状态。
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PY = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\.venv\\Scripts\\python.exe';
const CLICKER = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\_click_at.py';
const URL_PAGE = process.argv[2];
const PORT = 9499;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralst1-'));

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

const DUMP = () => ev(`(() => {
  const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const idx = lis.findIndex(x => /item-active/.test(x.className));
  const btns = [...document.querySelectorAll('button,[role=button]')]
    .filter(b => b.offsetParent !== null)
    .map(b => (b.innerText||'').trim().slice(0,10) + '@' + Math.round(b.getBoundingClientRect().left) + ',' + Math.round(b.getBoundingClientRect().top));
  const sc = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
  const mic = document.querySelector('[class*="record-circle-player"]');
  const recCls = mic ? String(mic.className.baseVal || mic.className).slice(0,70) : 'none';
  return JSON.stringify({ idx, btns, sc, recCls });
})()`);

console.log('① 初始:', await DUMP());

// 点页面上所有可见的「确定」按钮（用 DOM 点击即可，普通按钮吃得下）
const clicked = await ev(`(() => {
  const btns = [...document.querySelectorAll('button,[role=button],div,span')]
    .filter(b => b.offsetParent !== null && /^(确定|确认|我知道了|开始)$/.test((b.innerText||'').trim()));
  btns.forEach(b => b.click());
  return btns.length;
})()`);
console.log('② 点了', clicked, '个确定/确认按钮');
await sleep(2500);
console.log('③ 点完确定后:', await DUMP());

// ★ 关键：先把遮罩 .bfg-mask 隐藏掉（它挡在所有控件上面，点击全被它吃掉）
const masked = await ev(`(() => {
  const ms = [...document.querySelectorAll('.bfg-mask')];
  ms.forEach(m => { m.style.pointerEvents = 'none'; m.style.display = 'none'; });
  return ms.length;
})()`);
console.log('⑤ 隐藏遮罩数量:', masked);

// 然后对着话筒图标做一次硬件点击（短按）
const pos = JSON.parse(await ev(`(() => {
  const el = document.querySelector('[class*="record-circle-player"]');
  const r = el.getBoundingClientRect();
  const sx = window.screenX + (window.outerWidth - window.innerWidth) / 2;
  const sy = window.screenY + (window.outerHeight - window.innerHeight);
  return JSON.stringify({ x: Math.round(sx + r.left + r.width/2), y: Math.round(sy + r.top + r.height/2) });
})()`));
execFileSync(PY, [CLICKER, String(pos.x), String(pos.y)], { stdio: 'inherit' });
await sleep(1500);
console.log('④ 点话筒后:', await DUMP());
for (let i = 0; i < 8; i++) { await sleep(1000); console.log(`   +${i + 1}s`, await DUMP()); }

child.kill();
process.exit(0);
