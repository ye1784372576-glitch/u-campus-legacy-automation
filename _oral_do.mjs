// _oral_do.mjs —— 按用户实测流程自动录音：关弹窗 → 前置窗口 → 按麦克风 N 秒（同时把音频送进 CABLE）→ 读分数
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'D:/dsh/用户要求安装-github-仓库-create-try-now-autofini/AutoFinish_UxiaoyuanAI';
const FFP = 'C:/Users/YourUser/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.2-full_build/bin/ffplay.exe';
const URL_PAGE = process.argv[2];
const DIR = process.argv[3];              // 句子文件夹（01.wav ...）
const ONLY = Number(process.argv[4] || 1); // 只做前几句
const PORT = 9541;
const SHOTS = BASE + '/_tmp_oral/flow';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('_cookies.json', 'utf8'));
const profile = mkdtempSync(join(tmpdir(), 'oraldo-'));
const { readdirSync } = await import('node:fs');
const clips = readdirSync(DIR).filter((f) => /\.wav$/i.test(f)).sort();

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
  '--window-size=1250,950', 'about:blank',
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
await sleep(11000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;
const scores = () => ev(`JSON.stringify([...document.querySelectorAll('[class*="score-wrap"]')].map(e=>(e.innerText||'').trim()).filter(Boolean))`);

// 关两个弹窗（DOM click 实测有效）
await ev(`(()=>{const b=document.querySelector('.iKnow')||[...document.querySelectorAll('div')].find(x=>/^我知道了$/.test((x.innerText||'').trim()));b&&b.click();})()`);
await sleep(1000);
await ev(`[...document.querySelectorAll('div,button,span')].filter(b=>/^确定$/.test((b.innerText||'').trim())&&b.getBoundingClientRect().width>0).forEach(b=>b.click())`);
await sleep(1500);
console.log('弹窗状态:', await ev(`JSON.stringify({masks:document.querySelectorAll('.bfg-mask').length, score:${await scores()}})`).catch(() => '?'));

// 找 svg 顶层点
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
console.log('麦克风坐标:', hit);

for (let n = 0; n < Math.min(ONLY, clips.length); n++) {
  const audio = join(DIR, clips[n]);
  console.log(`\n[第 ${n + 1} 句] ${clips[n]}`);
  const before = JSON.parse(await scores()).length;
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: hit.x, y: hit.y, button: 'left', clickCount: 1 }, sessionId);
  const player = spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', audio], { stdio: 'ignore' });
  await new Promise((r) => player.on('exit', r));
  await sleep(600);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: hit.x, y: hit.y, button: 'left', clickCount: 1 }, sessionId);
  console.log('  已松开，等评分…');
  let got = null;
  for (let t = 0; t < 15; t++) {
    await sleep(1000);
    const sc = JSON.parse(await scores());
    if (sc.length > before) { got = sc[sc.length - 1]; break; }
  }
  console.log('  分数:', got ?? '(无)');
  try { const r = await send('Page.captureScreenshot', { format: 'png' }, sessionId); writeFileSync(join(SHOTS, `do-${n + 1}.png`), Buffer.from(r.data, 'base64')); } catch {}
  await sleep(1500);
}
console.log('\n最终分数:', await scores());
child.kill();
process.exit(0);
