// _oral_hit.mjs —— 用「网格命中测试」精确找到麦克风按钮的真实可点坐标，然后硬件点击 + 播音频。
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
const PORT = 9515;
const SHOTS = BASE + '/_tmp_oral/flow';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oralhit-'));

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

// 关闭引导弹窗（点 y 最大的那个「我知道了」）
const know = JSON.parse(await ev(`(() => {
  const b=[...document.querySelectorAll('div,button,span')].filter(x=>/^我知道了$/.test((x.innerText||'').trim()) && x.offsetParent);
  if(!b.length) return JSON.stringify({});
  const r=b[0].getBoundingClientRect();
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  return JSON.stringify({x:Math.round(sx+r.left+r.width/2),y:Math.round(sy+r.top+r.height/2)});
})()`));
if (know.x) { console.log('点我知道了', know); execFileSync(PY, [CLICKER, String(know.x), String(know.y)], { stdio: 'ignore' }); await sleep(1500); }

// 关掉「本单元学习时间」对话框：找中心在页面中上部、宽 60~450 的确定
const ok = JSON.parse(await ev(`(() => {
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  const cands=[...document.querySelectorAll('div,button,span')].filter(b=>/^确定$/.test((b.innerText||'').trim()) && b.offsetParent)
    .map(b=>{const r=b.getBoundingClientRect();return {cx:r.left+r.width/2, cy:r.top+r.height/2, w:r.width, x:Math.round(sx+r.left+r.width/2), y:Math.round(sy+r.top+r.height/2)};})
    .filter(o=>o.cy>200 && o.cy<800);
  if(!cands.length) return JSON.stringify({});
  const p=cands.sort((a,b)=>a.cy-b.cy)[0];
  return JSON.stringify({x:p.x,y:p.y,cy:p.cy,w:p.w});
})()`));
if (ok.x) { console.log('点确定', ok); execFileSync(PY, [CLICKER, String(ok.x), String(ok.y)], { stdio: 'ignore' }); await sleep(1500); }

// 网格命中：找出元素栈里含 record-circle-player 的点
const hit = JSON.parse(await ev(`(() => {
  const targets=[...document.querySelectorAll('svg,div')].filter(e=>/record-circle-player/.test(String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className)));
  const sx=window.screenX+(window.outerWidth-window.innerWidth)/2;
  const sy=window.screenY+(window.outerHeight-window.innerHeight);
  for (const t of targets) {
    const r=t.getBoundingClientRect();
    for (let dx=2; dx<r.width; dx+=3) {
      for (let dy=2; dy<r.height; dy+=3) {
        const cx=r.left+dx, cy=r.top+dy;
        const stack=document.elementsFromPoint(cx, cy).map(e=>String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className));
        if (stack.some(s=>/record-circle-player/.test(s))) {
          return JSON.stringify({x:Math.round(sx+cx), y:Math.round(sy+cy), cssX:Math.round(cx), cssY:Math.round(cy), stack:stack.slice(0,3)});
        }
      }
    }
  }
  return JSON.stringify({});
})()`));
console.log('命中点:', JSON.stringify(hit));

if (hit.x) {
  const cp = CLIP ? spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' }) : null;
  execFileSync(PY, [CLICKER, String(hit.x), String(hit.y), '--hold', '6'], { stdio: 'ignore' });
  if (cp) await new Promise((r) => cp.on('exit', r));
  for (let i = 0; i < 12; i++) {
    await sleep(1000);
    const st = await ev(`(() => {
      const lis=[...document.querySelectorAll('li[class*="sentencesToRead--item"]')];
      const idx=lis.findIndex(x=>/item-active/.test(x.className));
      const sc=[...document.querySelectorAll('[class*="score-wrap"]')].map(e=>(e.innerText||'').trim()).filter(Boolean);
      return JSON.stringify({idx,sc});
    })()`);
    console.log(`  +${i + 1}s`, st);
    if (!st.includes('"sc":[]')) break;
  }
}
await shot('h-after.png');
console.log('截图:', SHOTS + '/h-after.png');
child.kill();
process.exit(0);
