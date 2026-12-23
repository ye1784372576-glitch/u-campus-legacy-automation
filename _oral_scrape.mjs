// _oral_scrape.mjs —— 逐页抓「跟读题」页面上真实显示的句子，输出到 _oral_page_texts.json
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'D:/dsh/用户要求安装-github-仓库-create-try-now-autofini/AutoFinish_UxiaoyuanAI';
const items = JSON.parse(readFileSync(BASE + '/_oral_urls.json', 'utf8'));
const PORT = 9571;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralscrape-'));

const child = spawn(EDGE, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--window-size=1280,900', '--use-fake-ui-for-media-stream', 'about:blank',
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

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;

const out = {};
for (const { leaf, url } of items) {
  await send('Page.navigate', { url: 'about:blank' }, sessionId);
  await sleep(800);
  await send('Page.navigate', { url }, sessionId);
  await sleep(12000);
  // 关引导/弹窗
  await ev(`(()=>{const b=document.querySelector('.iKnow')||[...document.querySelectorAll('div')].find(x=>/^我知道了$/.test((x.innerText||'').trim()));b&&b.click();})()`);
  await sleep(600);
  await ev(`[...document.querySelectorAll('div,button,span')].filter(b=>/^确定$/.test((b.innerText||'').trim())&&b.getBoundingClientRect().width>0).forEach(b=>b.click())`);
  await sleep(1200);

  const data = JSON.parse(await ev(`(() => {
    const items = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
    const sents = items.map(li => {
      const el = li.querySelector('[class*="html-view-class"]') || li;
      return (el.innerText||'').replace(/\\s+/g,' ').trim();
    }).filter(s => s && s.length > 3);
    const head = (document.querySelector('h1,h2,[class*=title]') || {}).innerText || '';
    return JSON.stringify({ n: sents.length, sents, head: String(head).slice(0,60) });
  })()`));
  out[leaf] = data;
  console.log(`${leaf}  句数=${data.n}  首句=${(data.sents[0] || '(空)').slice(0, 50)}`);
}
writeFileSync(BASE + '/_oral_page_texts.json', JSON.stringify(out, null, 1), 'utf8');
console.log('\n已写入 _oral_page_texts.json');
child.kill();
process.exit(0);
