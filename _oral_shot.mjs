// _oral_shot.mjs —— 打开跟读页并截图（看清楚录音控件长什么样）。
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL_PAGE = process.argv[2];
const OUT = process.argv[3] || 'shot.png';
const PORT = 9497;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralsh-'));

const child = spawn(EDGE, [
  `--headless=new`, `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--window-size=1280,900',
  '--use-fake-ui-for-media-stream', 'about:blank',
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

console.log('遮罩/对话框信息:', await (async () => {
  const r = await send('Runtime.evaluate', { expression: `(() => {
    const masks = [...document.querySelectorAll('.bfg-mask')].map(m => {
      const r = m.getBoundingClientRect();
      const cs = getComputedStyle(m);
      return { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], pe: cs.pointerEvents, z: cs.zIndex, disp: cs.display, parent: m.parentElement ? m.parentElement.className : '' };
    });
    const dlg = [...document.querySelectorAll('[class*=modal],[class*=dialog],[class*=popup],[class*=guide]')].slice(0,6).map(d => String(d.className).slice(0,60));
    return JSON.stringify({ masks, dlg });
  })()`, returnByValue: true }, sessionId);
  return r.result.value;
})());

// 只截第一个句子的区域（左侧内容 + 录音控件）
const box = JSON.parse((await send('Runtime.evaluate', { expression: `(() => {
  const li = document.querySelector('li[class*="sentencesToRead--item"]');
  const r = li.getBoundingClientRect();
  return JSON.stringify({ x: Math.max(0, r.left - 10), y: Math.max(0, r.top - 40), width: Math.min(1100, r.width + 40), height: Math.min(700, r.height + 200) });
})()`, returnByValue: true }, sessionId)).result.value);
const fs2 = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1200, height: 860, scale: 1 } }, sessionId);
writeFileSync(OUT, Buffer.from(fs2.data, 'base64'));
console.log('截图已存:', OUT, box);

child.kill();
process.exit(0);
