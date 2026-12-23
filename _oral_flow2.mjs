// _oral_flow2.mjs —— 简洁版：我知道了 → 对话框确定 → 按住麦克风（同时播音频）→ 看分数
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
const PORT = 9511;
const SHOTS = BASE + '/_tmp_oral/flow';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralfl2-'));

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
  const dlg=[...document.querySelectorAll('[class*="dialog"]')].filter(d=>d.offsetParent).length;
  const masks=document.querySelectorAll('.bfg-mask').length;
  return JSON.stringify({idx,sc,dlg,masks});
})()`);

console.log('0 打开:', await state());
// ① 我知道了
console.log('1 我知道了:', await ev(`(() => { const b=[...document.querySelectorAll('div,button,span')].find(x=>/^我知道了$/.test((x.innerText||'').trim()) && x.offsetParent); if(b){b.click();return 'ok'} return 'none'; })()`));
await sleep(1500);
console.log('  现在:', await state());
await shot('a-after-guide.png');

// ② 对话框里的确定：拿它的真实 rect
const okPos = JSON.parse(await ev(`(() => {
  const dlg=[...document.querySelectorAll('[class*="dialog"]')].filter(d=>d.offsetParent);
  const scope = dlg.length ? dlg[dlg.length-1] : document;
  const b=[...scope.querySelectorAll('div,button,span')].filter(x=>/^确定$/.test((x.innerText||'').trim()) && x.offsetParent)[0];
  if(!b) return JSON.stringify({});
  const r=b.getBoundingClientRect();
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  return JSON.stringify({x:Math.round(sx+r.left+r.width/2),y:Math.round(sy+r.top+r.height/2),rect:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]});
})()`));
console.log('2 对话框确定 @', okPos);
if (okPos.x) { execFileSync(PY, [CLICKER, String(okPos.x), String(okPos.y)], { stdio: 'ignore' }); }
await sleep(1800);
console.log('  现在:', await state());
await shot('b-after-ok.png');

// ③ 麦克风
const mic = JSON.parse(await ev(`(() => {
  const el=document.querySelector('[class*="record-circle-player"]');
  const r=el.getBoundingClientRect();
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  return JSON.stringify({x:Math.round(sx+r.left+r.width/2),y:Math.round(sy+r.top+r.height/2)});
})()`));
console.log('3 按住麦克风 @', mic);
const cp = CLIP ? spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' }) : null;
execFileSync(PY, [CLICKER, String(mic.x), String(mic.y), '--hold', '6'], { stdio: 'ignore' });
if (cp) await new Promise((r) => cp.on('exit', r));
for (let i = 0; i < 12; i++) { await sleep(1000); const st = await state(); console.log(`  +${i + 1}s`, st); if (!st.includes('"sc":[]')) break; }
await shot('c-after-rec.png');
console.log('截图:', SHOTS);
child.kill();
process.exit(0);
