// _oral_capture.mjs —— 方案B：开一个可见窗口，用户手动点，我们录下全过程（DOM 变化 + 网络请求）。
// 用法: node _oral_capture.mjs <URL> [分钟数=8]
import { readFileSync, mkdtempSync, appendFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'D:/dsh/用户要求安装-github-仓库-create-try-now-autofini/AutoFinish_UxiaoyuanAI';
const URL_PAGE = process.argv[2];
const MINUTES = Number(process.argv[3] || 8);
const PORT = 9535;
const LOG = BASE + '/_tmp_oral/capture-' + Date.now() + '.log';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralcap-'));

const log = (m) => { const line = new Date().toLocaleTimeString('zh-CN') + '  ' + m; try { appendFileSync(LOG, line + '\n'); } catch {} };

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
  '--window-size=1250,950', '--start-maximized', 'about:blank',
], { stdio: 'ignore' });

let v = null;
for (let i = 0; i < 120; i++) { try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; }
  // 网络：请求与响应
  if (m.method === 'Network.requestWillBeSent') {
    const r = m.params.request; const u = r.url;
    if (!/\.(js|css|png|jpg|jpeg|svg|woff2?|gif|mp3)(\?|$)/i.test(u))
      log('REQ ' + r.method + ' ' + u.slice(0, 150) + (r.postData ? '  POST:' + String(r.postData).slice(0, 120) : ''));
  }
  if (m.method === 'Network.webSocketCreated') log('WS  ' + m.params.url.slice(0, 120));
  if (m.method === 'Network.webSocketFrameSent') log('WS→ ' + m.params.response.payloadData.slice(0, 160));
  if (m.method === 'Network.webSocketFrameReceived') log('WS← ' + m.params.response.payloadData.slice(0, 160));
  if (m.method === 'Runtime.exceptionThrown') log('EXC ' + String(m.params?.exceptionDetails?.text || '').slice(0, 160));
  if (m.method === 'Log.entryAdded') { const t = m.params?.entry?.text || ''; if (t) log('LOG ' + t.slice(0, 160)); }
};
const send = (method, params = {}, sid) => new Promise((res, rej) => { const mid = ++id; pending.set(mid, { res, rej }); ws.send(JSON.stringify({ id: mid, method, params, ...(sid ? { sessionId: sid } : {}) })); });

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Network.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Log.enable', {}, sessionId).catch(() => {});
await send('Network.setCookies', { cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })) }, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await send('Page.bringToFront', {}, sessionId);
await sleep(11000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;

// 埋点：监听页面内所有 pointer/click，记录目标元素
await ev(`(() => {
  window.__ev = [];
  for (const t of ['pointerdown','pointerup','click','mousedown','mouseup']) {
    document.addEventListener(t, (e) => {
      const el = e.target;
      const cls = el ? String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).slice(0,60) : '';
      window.__ev.push(t + ' ' + (el ? el.tagName : '?') + '.' + cls);
    }, true);
  }
  return 'hook';
})()`);

log('=== 页面已打开，等用户操作 ===');
console.log('日志: ' + LOG);
console.log('窗口已打开，请依次操作：① 我知道了 → ② 确定 → ③ 麦克风（念一句）');

let lastState = '';
const endAt = Date.now() + MINUTES * 60000;
while (Date.now() < endAt) {
  const st = await ev(`(() => {
    const mic = document.querySelector('[class*="record-circle-player"]');
    const cls = mic ? String(mic.className.baseVal || mic.className).replace(/sentencesToRead--/g,'').replace(/audio--/g,'') : '';
    const sc = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
    const masks = document.querySelectorAll('.bfg-mask').length;
    const evs = (window.__ev || []).splice(0);
    const audios = document.querySelectorAll('audio').length;
    const canv = document.querySelectorAll('canvas').length;
    return JSON.stringify({ cls, sc, masks, evs, audios, canv });
  })()`);
  if (st !== lastState) { log('STATE ' + st); lastState = st; }
  await sleep(400);
}

writeFileSync(LOG.replace('.log', '.done'), 'done');
log('=== 采集结束 ===');
child.kill();
process.exit(0);
