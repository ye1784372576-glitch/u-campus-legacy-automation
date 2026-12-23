// _oral_find.mjs —— 试几个候选 URL，打印该页「跟读列表」的第一句，找出和导出稿匹配的那一个。
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'D:/dsh/用户要求安装-github-仓库-create-try-now-autofini/AutoFinish_UxiaoyuanAI';
const urls = process.argv.slice(2);
const PORT = 9561;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralfind-'));

const child = spawn(EDGE, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--window-size=1280,900', '--use-fake-ui-for-media-stream', 'about:blank',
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

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;

for (const u of urls) {
  await send('Page.navigate', { url: u }, sessionId);
  await sleep(8000);
  const info = await ev(`(() => {
    const items = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
    const texts = items.map(li => {
      const el = li.querySelector('[class*="html-view-class"]') || li;
      return (el.innerText||'').replace(/\\s+/g,' ').trim().slice(0, 70);
    }).filter(Boolean).slice(0, 3);
    return JSON.stringify({ n: items.length, texts, title: (document.title||'').slice(0,30) });
  })()`);
  console.log('\nURL:', u.replace('https://ucontent.unipus.cn/_pc_default/pc.html?cid=1063529#/course-v1:Unipus+nhce_3_vls_1_sz+2021_08/courseware/', ''));
  console.log('  ', info);
}
child.kill();
process.exit(0);
