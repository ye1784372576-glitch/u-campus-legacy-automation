// _oral_diag2.mjs —— 录一句，把完整 finalResult（含逐词 details）打印出来，看 ASR 到底听到了什么。
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const FFP = 'C:/Users/YourUser/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.2-full_build/bin/ffplay.exe';
const URL_PAGE = process.argv[2];
const CLIP = process.argv[3];
const PORT = 9631;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oraldg2-'));
const prefsDir = join(profile, 'Default');
mkdirSync(prefsDir, { recursive: true });
writeFileSync(join(prefsDir, 'Preferences'), JSON.stringify({
  profile: { content_settings: { exceptions: { media_stream_mic: {
    'https://ucontent.unipus.cn:443,*': { last_modified: String(Date.now()), setting: 1 },
    'https://ucontent.unipus.cn,*': { last_modified: String(Date.now()), setting: 1 },
  } } } },
}), 'utf8');

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
  '--window-size=1250,950', 'about:blank',
], { stdio: 'ignore' });

let v = null;
for (let i = 0; i < 120; i++) { try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map(); const frames = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; }
  if (m.method === 'Network.webSocketFrameReceived') {
    const d = String(m.params.response.payloadData || '');
    if (d.includes('finalResult')) frames.push(d);
  }
};
const send = (method, params = {}, sid) => new Promise((res, rej) => { const mid = ++id; pending.set(mid, { res, rej }); ws.send(JSON.stringify({ id: mid, method, params, ...(sid ? { sessionId: sid } : {}) })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
try {
  const { windowId } = await send('Browser.getWindowForTarget', { targetId });
  await send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal', left: 60, top: 60, width: 1250, height: 950 } });
} catch {}
await send('Network.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Network.setCookies', { cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })) }, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await send('Page.bringToFront', {}, sessionId);
await sleep(12000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;
await ev(`(()=>{const b=document.querySelector('.iKnow')||[...document.querySelectorAll('div')].find(x=>/^我知道了$/.test((x.innerText||'').trim()));b&&b.click();})()`);
await sleep(900);
await ev(`[...document.querySelectorAll('div,button,span')].filter(b=>/^确定$/.test((b.innerText||'').trim())&&b.getBoundingClientRect().width>0).forEach(b=>b.click())`);
await sleep(1200);

// 页面当前第一个待念句 + 当前高亮句
console.log('页面句子:', await ev(`JSON.stringify([...document.querySelectorAll('li[class*="sentencesToRead--item"]')].map(li=>{const el=li.querySelector('[class*="html-view-class"]')||li;return (el.innerText||'').replace(/\\s+/g,' ').trim();}).filter(Boolean))`));

const hit = JSON.parse(await ev(`(() => {
  const el=document.querySelector('[class*="record-circle-player"]');
  const r=el.getBoundingClientRect();
  for(let dx=1;dx<r.width;dx+=1){for(let dy=1;dy<r.height;dy+=1){
    const cx=r.left+dx, cy=r.top+dy; const top=document.elementFromPoint(cx,cy);
    const cls=top?String(top.className&&top.className.baseVal!==undefined?top.className.baseVal:top.className):'';
    if(/record-circle-player/.test(cls)) return JSON.stringify({x:cx,y:cy});
  }}
  return JSON.stringify({});
})()`));

await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: hit.x, y: hit.y, button: 'left', clickCount: 1 }, sessionId);
const player = spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' });
await new Promise((r) => player.on('exit', r));
await sleep(400);
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: hit.x, y: hit.y, button: 'left', clickCount: 1 }, sessionId);
await sleep(6000);

console.log('\n== 驰声返回（完整）==');
for (const f of frames) { console.log(f.slice(0, 1500)); }
child.kill();
process.exit(0);
