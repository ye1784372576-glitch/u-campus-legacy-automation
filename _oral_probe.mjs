// _oral_probe.mjs —— 用「假麦克风 + 指定 wav」打开跟读题页面，dump 页面结构。
// 用法: node _oral_probe.mjs <页面URL> [wav路径] [端口]
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL_PAGE = process.argv[2];
const WAV = process.argv[3] || '';
const PORT = Number(process.argv[4] || 9455);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralprobe-'));

const args = [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--use-fake-ui-for-media-stream',
  '--autoplay-policy=no-user-gesture-required',
  '--window-size=1280,900',
];
if (WAV) args.push(`--use-file-for-fake-audio-capture=${WAV}`);
args.push('about:blank');

const child = spawn(EDGE, args, { stdio: 'ignore' });

let v = null;
for (let i = 0; i < 60; i++) {
  try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; }
  catch { await sleep(250); }
}
if (!v) { console.error('CDP 没起来'); child.kill(); process.exit(3); }

const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
};
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const mid = ++id; pending.set(mid, { res, rej });
  ws.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) }));
});

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Network.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Network.setCookies', {
  cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })),
}, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await sleep(9000);

const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  return r?.result?.value;
};

const info = await ev(`JSON.stringify({
  title: document.title,
  url: location.href,
  mic: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
  cands: [...document.querySelectorAll('*')].filter(e => {
      const k = (e.className||'') + ' ' + (e.id||'') + ' ' + (e.getAttribute && (e.getAttribute('title')||''));
      const t = (e.innerText||'').trim();
      return /record|录音|voice|speak|mic|audio-btn|chivox|read/i.test(k) || /录音|开始读|点击|按住/.test(t);
    }).slice(0,30).map(e => e.tagName + '.' + String(e.className||'').slice(0,40) + '#' + (e.id||'') + ' | ' + (e.innerText||'').trim().slice(0,20)),
  canvases: document.querySelectorAll('canvas').length,
  svgs: document.querySelectorAll('svg').length,
  iframeHtml: (document.querySelector('iframe') ? document.querySelector('iframe').outerHTML.slice(0,200) : '')
})`);
console.log(info);

child.kill();
process.exit(0);
