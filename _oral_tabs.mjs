// _oral_tabs.mjs —— 把跟读页的每个「练习标签」(1..6) 都点一遍，列出各自的句子，用于和录音稿匹配。
import { readFileSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL_PAGE = process.argv[2];
const PORT = 9563;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oraltabs-'));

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
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await sleep(9000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;
// 关引导与弹窗
await ev(`(()=>{const b=document.querySelector('.iKnow')||[...document.querySelectorAll('div')].find(x=>/^我知道了$/.test((x.innerText||'').trim()));b&&b.click();})()`);
await sleep(800);
await ev(`[...document.querySelectorAll('div,button,span')].filter(b=>/^确定$/.test((b.innerText||'').trim())&&b.getBoundingClientRect().width>0).forEach(b=>b.click())`);
await sleep(1200);

const tabs = JSON.parse(await ev(`(() => {
  // 顶部那排练习圆标：y 在 100~200 之间、宽 10~60、文本是纯数字
  const cands = [...document.querySelectorAll('*')].filter(e => {
    const t = (e.innerText||'').trim();
    const r = e.getBoundingClientRect();
    return /^[1-6]$/.test(t) && r.width > 10 && r.width < 60 && r.top > 100 && r.top < 220;
  });
  // 去重：只留最内层（无同类子元素）
  const inner = cands.filter(e => !cands.some(o => o !== e && e.contains(o)));
  return JSON.stringify(inner.map((e,i) => { const r=e.getBoundingClientRect(); return {i, t:(e.innerText||'').trim(), x:Math.round(r.left+r.width/2), y:Math.round(r.top+r.height/2), cls:String(e.className).slice(0,40)}; }));
})()`));
console.log('标签候选:', JSON.stringify(tabs));

const readList = () => ev(`(() => {
  const items = [...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  return JSON.stringify(items.map(li => { const el = li.querySelector('[class*="html-view-class"]') || li; return (el.innerText||'').replace(/\\s+/g,' ').trim().slice(0,60); }).filter(Boolean));
})()`);

for (const t of tabs.slice(0, 8)) {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: t.x, y: t.y, button: 'left', clickCount: 1 }, sessionId);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: t.x, y: t.y, button: 'left', clickCount: 1 }, sessionId);
  await sleep(2500);
  console.log(`\n== 标签 ${t.t}:`, await readList());
}
child.kill();
process.exit(0);
