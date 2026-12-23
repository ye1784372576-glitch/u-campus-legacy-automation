// _oral_watch.mjs —— 打开跟读页（可见窗口），持续记录录音相关状态，等用户手动操作。
// 用法: node _oral_watch.mjs <URL> [日志文件]
import { readFileSync, mkdtempSync, appendFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_PAGE = process.argv[2];
const LOG = process.argv[3] || 'D:/dsh/用户要求安装-github-仓库-create-try-now-autofini/AutoFinish_UxiaoyuanAI/_tmp_oral/watch.log';
const PORT = 9531;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralwatch-'));

const say = (m) => { const line = `[${new Date().toHHMMSS ? '' : ''}${new Date().toLocaleTimeString('zh-CN')}] ${m}`; try { appendFileSync(LOG, line + '\n'); } catch {} console.log(line); };

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
  '--window-size=1200,900', URL_PAGE,
], { stdio: 'ignore' });

let v = null;
for (let i = 0; i < 120; i++) { try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(250); } }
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
await sleep(12000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;
say('页面已打开，等你手动操作：① 我知道了 ② 确定 ③ 麦克风');
let last = '';
for (let i = 0; i < 120; i++) {
  const st = await ev(`(() => {
    const mic = document.querySelector('[class*="record-circle-player"]');
    const cls = mic ? String(mic.className.baseVal || mic.className) : '';
    const short = cls.replace(/sentencesToRead--/g,'').replace(/audio--/g,'').replace(/-[A-Za-z0-9_]{5}\b/g,'').slice(0,90);
    const sc = [...document.querySelectorAll('[class*="score-wrap"]')].map(e => (e.innerText||'').trim()).filter(Boolean);
    const masks = document.querySelectorAll('.bfg-mask').length;
    const lis = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
    const idx = lis.findIndex(x => /item-active/.test(x.className));
    return JSON.stringify({ short, sc, masks, idx });
  })()`);
  if (st !== last) { say(st); last = st; }
  await sleep(1000);
}
child.kill();
process.exit(0);
