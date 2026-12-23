// _oral_flow3.mjs —— 硬件点击版：我知道了 → 对话框确定（按几何位置挑按钮）→ 按住麦克风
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
const PORT = 9513;
const SHOTS = BASE + '/_tmp_oral/flow';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralfl3-'));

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
  await send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal', left: 80, top: 80, width: 1200, height: 900 } });
} catch {}
await send('Network.enable', {}, sessionId);
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Network.setCookies', { cookies: cfg.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/' })) }, sessionId);
await send('Page.navigate', { url: URL_PAGE }, sessionId);
await sleep(11000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;
const shot = async (n) => { try { const r = await send('Page.captureScreenshot', { format: 'png' }, sessionId); writeFileSync(join(SHOTS, n), Buffer.from(r.data, 'base64')); } catch {} };
const state = () => ev(`(() => {
  const lis=[...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
  const idx=lis.findIndex(x=>/item-active/.test(x.className));
  const sc=[...document.querySelectorAll('[class*="score-wrap"]')].map(e=>(e.innerText||'').trim()).filter(Boolean);
  return JSON.stringify({idx,sc,masks:document.querySelectorAll('.bfg-mask').length});
})()`);
const click = (p) => { if (p && p.x) execFileSync(PY, [CLICKER, String(p.x), String(p.y)], { stdio: 'ignore' }); };

// 所有可见「确定」按钮的屏幕坐标（不滤遮挡，交给几何筛）
const allOks = async () => JSON.parse(await ev(`(() => {
  const bs=[...document.querySelectorAll('div,button,span')].filter(b=>/^确定$/.test((b.innerText||'').trim()));
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  return JSON.stringify(bs.map(b=>{const r=b.getBoundingClientRect();return {cx:Math.round(r.left+r.width/2), cy:Math.round(r.top+r.height/2), w:Math.round(r.width), x:Math.round(sx+r.left+r.width/2), y:Math.round(sy+r.top+r.height/2)};}).filter(o=>o.w>0));
})()`));

console.log('0', await state());
await shot('f0-open.png');

// ① 我知道了你（左下角那个：取屏幕位置最大 y 的）
let oks = await allOks();
const know = JSON.parse(await ev(`(() => {
  const b=[...document.querySelectorAll('div,button,span')].filter(x=>/^我知道了$/.test((x.innerText||'').trim()));
  if(!b.length) return JSON.stringify({});
  const r=b[0].getBoundingClientRect();
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  return JSON.stringify({x:Math.round(sx+r.left+r.width/2),y:Math.round(sy+r.top+r.height/2)});
})()`));
console.log('1 我知道了 @', know);
click(know);
await sleep(1500);
console.log('  after', await state());
await shot('f1-guide.png');

// ② 确定：挑位于页面中部（cy 在 300~700）的那个
oks = await allOks();
console.log('2 候选确定:', JSON.stringify(oks));
const mid = oks.filter((o) => o.cy > 300 && o.cy < 760).sort((a, b) => a.cy - b.cy)[0] || oks[0];
console.log('  点:', mid);
click(mid);
await sleep(1500);
console.log('  after', await state());
await shot('f2-ok.png');

// ③ 麦克风
const mic = JSON.parse(await ev(`(() => {
  const el=document.querySelector('[class*="record-circle-player"]');
  const r=el.getBoundingClientRect();
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  return JSON.stringify({x:Math.round(sx+r.left+r.width/2),y:Math.round(sy+r.top+r.height/2)});
})()`));
console.log('3 麦克风 @', mic);
const cp = CLIP ? spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' }) : null;
execFileSync(PY, [CLICKER, String(mic.x), String(mic.y), '--hold', '6'], { stdio: 'ignore' });
if (cp) await new Promise((r) => cp.on('exit', r));
for (let i = 0; i < 12; i++) { await sleep(1000); const st = await state(); console.log(`  +${i + 1}s`, st); if (!st.includes('"sc":[]')) break; }
await shot('f3-rec.png');
child.kill();
process.exit(0);
