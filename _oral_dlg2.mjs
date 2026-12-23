// _oral_dlg2.mjs —— 精确定位两个弹窗的按钮（打印 rect），硬件点击，逐步验证。
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'D:/dsh/用户要求安装-github-仓库-create-try-now-autofini/AutoFinish_UxiaoyuanAI';
const PY = BASE + '/.venv/Scripts/python.exe';
const CLICKER = BASE + '/_click_at.py';
const FFP = 'C:/Users/YourUser/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.2-full_build/bin/ffplay.exe';
const URL_PAGE = process.argv[2];
const CLIP = process.argv[3] || '';
const PORT = 9517;
const SHOTS = BASE + '/_tmp_oral/flow';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oraldlg2-'));

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
  '--window-size=1200,900', 'about:blank',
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
try {
  const { windowId } = await send('Browser.getWindowForTarget', { targetId });
  await send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal', left: 100, top: 100, width: 1200, height: 900 } });
} catch {}
await send('Network.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Network.setCookies', { cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })) }, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await sleep(11000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;
const shot = async (n) => { try { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, n), Buffer.from(r.data, 'base64')); } catch {} };

const dumpButtons = () => ev(`(() => {
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  const out=[];
  for (const b of document.querySelectorAll('div,button,span')) {
    const t=(b.innerText||'').trim();
    if (!/^(确定|我知道了|关闭|知道了)$/.test(t)) continue;
    const r=b.getBoundingClientRect();
    if (r.width<10||r.height<10) continue;
    out.push({ t, css:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)], screen:[Math.round(sx+r.left+r.width/2), Math.round(sy+r.top+r.height/2)], cls:String(b.className).slice(0,36) });
  }
  return JSON.stringify(out);
})()`);

console.log('弹窗按钮清单:', await dumpButtons());
await shot('d0.png');

// 逐个点：先 我知道了，再 确定（每步重新取坐标）
for (const want of ['我知道了', '确定', '确定']) {
  const list = JSON.parse(await dumpButtons());
  const b = list.find((x) => x.t === want && x.screen[0] > 0 && x.screen[1] > 0);
  if (!b) { console.log(`没有「${want}」了`); continue; }
  const cssX = b.css[0] + b.css[2] / 2, cssY = b.css[1] + b.css[3] / 2;
  console.log(`点「${want}」→ css`, Math.round(cssX), Math.round(cssY), b.cls);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cssX, y: cssY, button: 'left', clickCount: 1 }, sessionId);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cssX, y: cssY, button: 'left', clickCount: 1 }, sessionId);
  await sleep(1600);
  console.log('   剩下:', await dumpButtons());
  await shot('d-after-' + want + '.png');
}

// 麦克风：点击并观察 class 变化
const mic = JSON.parse(await ev(`(() => {
  const el=document.querySelector('[class*="record-circle-player"]');
  const r=el.getBoundingClientRect();
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  return JSON.stringify({x:Math.round(sx+r.left+r.width/2),y:Math.round(sy+r.top+r.height/2),cls:String(el.className.baseVal||el.className).slice(0,80)});
})()`));
console.log('麦克风:', mic);
const cp = CLIP ? spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' }) : null;
const micCss = JSON.parse(await ev(`(() => {
  const el=document.querySelector('[class*="record-circle-player"]');
  const r=el.getBoundingClientRect();
  return JSON.stringify({x:r.left+r.width/2, y:r.top+r.height/2});
})()`));
console.log('麦克风 CSS:', micCss);
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: micCss.x, y: micCss.y, button: 'left', clickCount: 1 }, sessionId);
await sleep(5200);
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: micCss.x, y: micCss.y, button: 'left', clickCount: 1 }, sessionId);
if (cp) await new Promise((r) => cp.on('exit', r));
for (let i = 0; i < 10; i++) {
  await sleep(1000);
  const st = await ev(`(() => {
    const el=document.querySelector('[class*="record-circle-player"]');
    const lis=[...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
    const sc=[...document.querySelectorAll('[class*="score-wrap"]')].map(e=>(e.innerText||'').trim()).filter(Boolean);
    return JSON.stringify({cls:String((el&&(el.className.baseVal||el.className))||'').slice(0,50), idx:lis.findIndex(x=>/item-active/.test(x.className)), sc});
  })()`);
  console.log(`  +${i + 1}s`, st);
}
await shot('d-after-rec.png');
child.kill();
process.exit(0);
