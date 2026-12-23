// _oral_real.mjs —— 用「真实麦克风」（不注入假设备）跑一句：预置权限 + 播放音频进 CABLE + 读分数
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'D:/dsh/u校园刷课/AutoFinish_UxiaoyuanAI';
const FFP = 'C:/Users/YourUser/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.2-full_build/bin/ffplay.exe';
const URL_PAGE = process.argv[2];
const DIR = process.argv[3];
const ONLY = Number(process.argv[4] || 1);
const PORT = 9551;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = JSON.parse(readFileSync('accounts/me/_cookies.json', 'utf8'));
const { readdirSync } = await import('node:fs');
const clips = readdirSync(DIR).filter((f) => /\.(wav|mp3)$/i.test(f)).sort();

const profile = mkdtempSync(join(tmpdir(), 'oralreal-'));
// 预置麦克风权限（真实设备，不弹窗）
const prefsDir = join(profile, 'Default');
mkdirSync(prefsDir, { recursive: true });
writeFileSync(join(prefsDir, 'Preferences'), JSON.stringify({
  profile: {
    content_settings: {
      exceptions: {
        media_stream_mic: {
          'https://ucontent.unipus.cn:443,*': { last_modified: String((Date.now() + 11644473600000) * 1000), setting: 1 },
          'https://ucontent.unipus.cn,*': { last_modified: String((Date.now() + 11644473600000) * 1000), setting: 1 },
        },
        media_stream_camera: {
          'https://ucontent.unipus.cn:443,*': { last_modified: String((Date.now() + 11644473600000) * 1000), setting: 1 },
        },
      },
    },
  },
}), 'utf8');

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check',
  '--autoplay-policy=no-user-gesture-required',
  '--window-size=1250,950', 'about:blank',
], { stdio: 'ignore' });

let v = null;
for (let i = 0; i < 120; i++) { try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
const wsFrames = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; }
  if (m.method === 'Network.webSocketCreated') wsFrames.push('OPEN ' + String(m.params.url).slice(0, 80));
  if (m.method === 'Network.webSocketFrameReceived') {
    const d = String(m.params.response.payloadData || '');
    if (d.includes('finalResult')) wsFrames.push('RECV ' + d);
  }
  if (m.method === 'Network.webSocketFrameSent') {
    const d = String(m.params.response.payloadData || '');
    if (d.includes('stop') || d.includes('sent.score')) wsFrames.push('SENT ' + d.slice(0, 160));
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
await sleep(11000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;
const scores = () => ev(`JSON.stringify([...document.querySelectorAll('[class*="score-wrap"]')].map(e=>(e.innerText||'').trim()).filter(Boolean))`);

await ev(`(()=>{const b=document.querySelector('.iKnow')||[...document.querySelectorAll('div')].find(x=>/^我知道了$/.test((x.innerText||'').trim()));b&&b.click();})()`);
await sleep(1000);
await ev(`[...document.querySelectorAll('div,button,span')].filter(b=>/^确定$/.test((b.innerText||'').trim())&&b.getBoundingClientRect().width>0).forEach(b=>b.click())`);
await sleep(1500);

// 等页面渲染出录音按钮（最多 20 秒），并做遮罩穿透定位
const findMic = `(() => {
  const sels = ['[class*="record-circle-player"]', '[class*="record-wrap"]', '[class*="record"]'];
  let el = null;
  for (const s of sels) { const list=[...document.querySelectorAll(s)]; el = list.find(x=>{const r=x.getBoundingClientRect();return r.width>=25&&r.width<=60&&r.height>=25;}); if(el) break; }
  if (!el) return JSON.stringify({ err: 'no-record-btn', counts: sels.map(s=>document.querySelectorAll(s).length) });
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width/2, cy = r.top + r.height/2;
  const top = document.elementFromPoint(cx, cy);
  const cls = top ? String(top.className && top.className.baseVal !== undefined ? top.className.baseVal : top.className) : '';
  return JSON.stringify({ x: Math.round(cx), y: Math.round(cy), w: Math.round(r.width), h: Math.round(r.height), topCls: cls.slice(0,60), blocked: !/record/.test(cls) });
})()`;
let hitRaw = null;
for (let i = 0; i < 20; i++) {
  hitRaw = await ev(findMic);
  if (hitRaw) { const o = JSON.parse(hitRaw); if (o.x) { hitRaw = JSON.stringify(o); break; } }
  await sleep(1000);
}
const hit = JSON.parse(hitRaw || '{}');
console.log('麦克风坐标:', hit, ' 弹窗遮罩:', await ev(`document.querySelectorAll('.bfg-mask').length`));

for (let n = 0; n < Math.min(ONLY, clips.length); n++) {
  const before = JSON.parse(await scores()).length;
  // 预播：音频先响 0.8 秒，再按录音；按住 4 秒
  const player = spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', '-af', 'volume=5', '-loop', '3', join(DIR, clips[n])], { stdio: 'ignore' });
  await sleep(800);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: hit.x, y: hit.y, button: 'left', clickCount: 1 }, sessionId);
  await sleep(4000);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: hit.x, y: hit.y, button: 'left', clickCount: 1 }, sessionId);
  try { player.kill(); } catch {}
  let got = null;
  for (let t = 0; t < 25; t++) {
    await sleep(1000);
    const sc = JSON.parse(await scores());
    const last = sc[sc.length - 1] || '';
    // 过滤 loading 占位（"..." 或空），等真正的「N分」
    if (/\d/.test(last)) { got = last; break; }
  }
  console.log(`[第 ${n + 1} 句 ${clips[n]}] 分数:`, got ?? '(无)');
}
console.log('全部分数:', await scores());
console.log('WS 帧:');
for (const f of wsFrames) console.log('   ', f);
child.kill();
process.exit(0);
