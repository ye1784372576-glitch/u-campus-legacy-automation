// _oral_probe2.mjs —— 查清跟读题的录音控件：结构、坐标、真实点击后的变化。
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL_PAGE = process.argv[2];
const PORT = Number(process.env.ORAL_PORT || 9490);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralp2-'));

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
  '--window-size=1280,900', 'about:blank',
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
await send('Log.enable', {}, sessionId).catch(()=>{});
await send('Runtime.enable', {}, sessionId);
const logs = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Log.entryAdded' && m.params?.entry) {
    const t = m.params.entry.text || '';
    if (/media|permission|microphone|getUserMedia|denied|NotAllowed/i.test(t)) logs.push('[LOG] ' + t.slice(0,160));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    logs.push('[EXC] ' + String(m.params?.exceptionDetails?.text || '').slice(0,160));
  }
});
await send('Network.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Network.setCookies', { cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })) }, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await sleep(10000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;

console.log('record-wrap 结构:\n', (await ev(`(() => {
  const rec = document.querySelector('[class*="record-wrap"]');
  return rec ? rec.outerHTML.replace(/\\s+/g,' ').slice(0,900) : 'no rec';
})()`)));

console.log('\n子元素与坐标:\n', (await ev(`(() => {
  const rec = document.querySelector('[class*="record-wrap"]');
  if (!rec) return 'no rec';
  return [...rec.querySelectorAll('*')].slice(0,12).map(e => {
    const r = e.getBoundingClientRect();
    return e.tagName + '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).slice(0,36)
      + ' rect=' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)
      + ' style=' + (e.getAttribute('style')||'').slice(0,40);
  }).join('\\n');
})()`)));

// 真实点击（CDP Input），点 record-wrap 中心
const rect = JSON.parse(await ev(`(() => {
  const el = document.querySelector('[class*="record-circle-player"]')
          || document.querySelector('[class*="record-wrap"]');
  const r = el.getBoundingClientRect();
  return JSON.stringify({ x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2), tag: el.tagName });
})()`));
console.log('\n将真实点击坐标:', rect);
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1 }, sessionId);
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x, y: rect.y, button: 'left', clickCount: 1 }, sessionId);
console.log('已点击，观察 6 秒…');
for (let i = 0; i < 6; i++) {
  await sleep(1000);
  const st = await ev(`(() => {
    const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
    const idx = lis.findIndex(x => /item-active/.test(x.className));
    const sc = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
    const recCls = (document.querySelector('[class*="record-wrap"]')||{}).className || '';
    return JSON.stringify({ idx, sc, recCls: String(recCls).slice(0,80) });
  })()`);
  console.log(`  +${i + 1}s`, st);
}

console.log('命中关键日志: ' + (logs.length ? logs.slice(-8).join(' || ') : '(无 mic/权限相关日志)'));
child.kill();
process.exit(0);
