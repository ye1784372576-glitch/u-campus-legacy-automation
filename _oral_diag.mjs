// _oral_diag.mjs —— 诊断：点击到底有没有落到页面/落到哪个元素上。
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PY = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\.venv\\Scripts\\python.exe';
const CLICKER = 'D:\\dsh\\用户要求安装-github-仓库-create-try-now-autofini\\AutoFinish_UxiaoyuanAI\\_click_at.py';
const URL_PAGE = process.argv[2];
const PORT = 9496;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oraldg-'));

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

// 埋点：记录所有鼠标事件坐标
await ev(`(() => {
  window.__clicks = [];
  for (const t of ['pointerdown','mousedown','mouseup','click']) {
    document.addEventListener(t, (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      window.__clicks.push(t + ' @' + Math.round(e.clientX) + ',' + Math.round(e.clientY)
        + ' trusted=' + e.isTrusted
        + ' target=' + (el ? el.tagName + '.' + String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).slice(0,30) : 'null'));
    }, true);
  }
  return 'hooks ready';
})()`);

const pos = JSON.parse(await ev(`(() => {
  const el = document.querySelector('[class*="record-circle-player"]');
  const r = el.getBoundingClientRect();
  const sx = window.screenX + (window.outerWidth - window.innerWidth) / 2;
  const sy = window.screenY + (window.outerHeight - window.innerHeight);
  const cx = Math.round(r.left + r.width/2), cy = Math.round(r.top + r.height/2);
  const under = document.elementFromPoint(cx, cy);
  return JSON.stringify({ x: Math.round(sx + cx), y: Math.round(sy + cy), cx, cy,
    screenX: window.screenX, screenY: window.screenY,
    outerW: window.outerWidth, innerW: window.innerWidth, outerH: window.outerHeight, innerH: window.innerHeight,
    under: under ? under.tagName + '.' + String(under.className && under.className.baseVal !== undefined ? under.className.baseVal : under.className).slice(0,40) : 'null' });
})()`));
console.log('坐标信息:', JSON.stringify(pos));

try { execFileSync(PY, [CLICKER, String(pos.x), String(pos.y)], { stdio: 'inherit' }); } catch (e) { console.log('点击失败', String(e).slice(0, 80)); }
await sleep(1500);
console.log('页面收到的点击:', await ev('JSON.stringify(window.__clicks || [])'));
console.log('该点上的元素栈:', await ev(`(() => {
  const st = document.elementsFromPoint(${pos.cx}, ${pos.cy});
  return JSON.stringify(st.slice(0,8).map(e => e.tagName + '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).slice(0,34) + (e.id ? '#'+e.id : '')));
})()`));
console.log('record-pos 的父级链:', await ev(`(() => {
  let el = document.querySelector('[class*="record-pos"]');
  const out = [];
  for (let i=0; i<5 && el; i++) { out.push(el.tagName + '.' + String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).slice(0,50)); el = el.parentElement; }
  return out.join(' <- ');
})()`));

child.kill();
process.exit(0);
