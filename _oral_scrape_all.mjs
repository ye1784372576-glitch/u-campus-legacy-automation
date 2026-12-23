// _oral_scrape_all.mjs —— 逐页抓「跟读」真实句子：默认页没列表就点 1..6 标签找，找到就记下。
// 输出: _oral_page_texts_all.json  { leaf: {tab, sents[], head} }
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'D:/dsh/用户要求安装-github-仓库-create-try-now-autofini/AutoFinish_UxiaoyuanAI';
const items = JSON.parse(readFileSync(BASE + '/_oral_urls_all.json', 'utf8'));
const PORT = 9601;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralscrape2-'));
const log = (m) => console.log(new Date().toLocaleTimeString('zh-CN') + '  ' + m);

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

const readList = () => ev(`(() => {
  const items = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const s = items.map(li => {
    const el = li.querySelector('[class*="html-view-class"]') || li;
    return (el.innerText||'').replace(/\\s+/g,' ').trim();
  }).filter(x => x.length > 3);
  const head = (document.querySelector('h1,h2,[class*=title]') || {}).innerText || '';
  return JSON.stringify({ sents: s, head: String(head).replace(/\\s+/g,' ').slice(0, 50) });
})()`);

const closeDialogs = async () => {
  await ev(`(()=>{const b=document.querySelector('.iKnow')||[...document.querySelectorAll('div')].find(x=>/^我知道了$/.test((x.innerText||'').trim()));b&&b.click();})()`);
  await sleep(500);
  await ev(`[...document.querySelectorAll('div,button,span')].filter(b=>/^确定$/.test((b.innerText||'').trim())&&b.getBoundingClientRect().width>0).forEach(b=>b.click())`);
  await sleep(900);
};

const out = {};
let n = 0;
for (const { leaf, url } of items) {
  n++;
  await send('Page.navigate', { url: 'about:blank' }, sessionId);
  await sleep(400);
  await send('Page.navigate', { url }, sessionId);
  await sleep(10000);
  await closeDialogs();
  let got = JSON.parse(await readList());
  let tab = 0;
  if (!got.sents.length) {
    // 依次点 1..6 标签
    for (let i = 1; i <= 6; i++) {
      const x = Math.round(324 + (i - 1) * 59.6);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y: 88, button: 'left', clickCount: 1 }, sessionId);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y: 88, button: 'left', clickCount: 1 }, sessionId);
      await sleep(3200);
      const r = JSON.parse(await readList());
      if (r.sents.length) { got = r; tab = i; break; }
    }
  }
  out[leaf] = { tab, sents: got.sents, head: got.head };
  log(`[${n}/${items.length}] ${leaf}  标签=${tab || '默认'}  句数=${got.sents.length}  ${(got.sents[0] || '').slice(0, 45)}`);
  // 每 5 个存一次，防中断丢数据
  if (n % 5 === 0) writeFileSync(BASE + '/_oral_page_texts_all.json', JSON.stringify(out, null, 1), 'utf8');
}
writeFileSync(BASE + '/_oral_page_texts_all.json', JSON.stringify(out, null, 1), 'utf8');
log('完成，已写 _oral_page_texts_all.json');
child.kill();
process.exit(0);
