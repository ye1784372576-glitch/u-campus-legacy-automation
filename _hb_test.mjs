// _hb_test.mjs —— 无头 Edge 开课程页挂机，验证「页面在线是否记学习时长」
// 用法: node _hb_test.mjs <秒数>
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SECS = Number(process.argv[2] || 330);
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const ORIGIN = 'https://ucontent.unipus.cn';
const URL_PAGE = cfg.land
  ? (cfg.land.startsWith('http') ? cfg.land : ORIGIN + cfg.land)
  : cfg.pc;
const profile = mkdtempSync(join(tmpdir(), 'ugirl-'));
const t0 = Date.now();
const log = (...a) => console.log(`[+${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);

const child = spawn(EDGE, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows', '--mute-audio', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function version() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      return await r.json();
    } catch { await sleep(250); }
  }
  throw new Error('CDP 端口没起来');
}

const v = await version();
log('Edge 就绪', v.Browser);

const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
const wsEvents = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
  } else if (msg.method) {
    if (msg.method.startsWith('Network.webSocket')) wsEvents.push(msg);
    if (msg.method === 'Runtime.consoleAPICalled') {
      const txt = (msg.params.args || []).map(a => a.value ?? a.description ?? '').join(' ');
      if (/realtime|timeline|socket|heartbeat|时长/i.test(txt)) log('console:', txt.slice(0, 160));
    }
  }
};
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const mid = ++id;
  pending.set(mid, { res, rej });
  ws.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) }));
});

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Network.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);

const cookies = cfg.cookies.map(c => ({
  name: c.name, value: c.value,
  domain: c.domain, path: c.path || '/',
}));
await send('Network.setCookies', { cookies }, sessionId);
log('cookie 注入', cookies.length);

const nav = await send('Page.navigate', { url: URL_PAGE }, sessionId);
log('打开页面', URL_PAGE, '→', nav.errorText || 'ok');
await sleep(8000);
const cur = await send('Runtime.evaluate', {
  expression: 'document.title + " | " + location.href',
  returnByValue: true,
}, sessionId);
log('当前页', cur.result?.value);

// 挂机
const end = Date.now() + SECS * 1000;
let last = 0;
while (Date.now() < end) {
  await sleep(15000);
  const wsOpen = wsEvents.filter(e => e.method === 'Network.webSocketCreated').map(e => e.params.url);
  const frames = wsEvents.filter(e => e.method === 'Network.webSocketFrameSent').length;
  const recv = wsEvents.filter(e => e.method === 'Network.webSocketFrameReceived').length;
  if (frames + recv !== last) {
    last = frames + recv;
    log(`ws 连接 ${wsOpen.length} 个 | 发 ${frames} 帧 / 收 ${recv} 帧 | 例: ${wsOpen[0] || '-'}`);
  }
}
log('挂机结束，关闭浏览器');
ws.send(JSON.stringify({ id: ++id, method: 'Browser.close' }));
await sleep(800);
try { child.kill(); } catch { }
process.exit(0);
