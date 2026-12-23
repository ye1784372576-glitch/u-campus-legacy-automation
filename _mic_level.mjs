// _mic_level.mjs —— 让浏览器开麦克风（CABLE Output），同时外部播音频，测 Chrome 实际收到的音量（RMS）。
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const FFP = 'C:/Users/YourUser/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.2-full_build/bin/ffplay.exe';
const CLIP = process.argv[2];
const PORT = 9641;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'mlev-'));
const prefsDir = join(profile, 'Default');
mkdirSync(prefsDir, { recursive: true });
writeFileSync(join(prefsDir, 'Preferences'), JSON.stringify({
  profile: { content_settings: { exceptions: { media_stream_mic: {
    'https://ucontent.unipus.cn:443,*': { last_modified: String((Date.now() + 11644473600000) * 1000), setting: 1 },
    'https://ucontent.unipus.cn,*': { last_modified: String((Date.now() + 11644473600000) * 1000), setting: 1 },
  } } } },
}), 'utf8');

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--window-size=800,600', 'about:blank',
], { stdio: 'ignore' });

let v = null;
for (let i = 0; i < 120; i++) { try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); } };
const send = (method, params = {}, sid) => new Promise((res, rej) => { const mid = ++id; pending.set(mid, { res, rej }); ws.send(JSON.stringify({ id: mid, method, params, ...(sid ? { sessionId: sid } : {}) })); });
const { targetId } = await send('Target.createTarget', { url: 'https://ucontent.unipus.cn/_pc_default/pc.html?cid=1063529' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await sleep(6000);

const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId))?.result?.value;

// 开麦 + 测电平
await ev(`(() => {
  window.__rms = [];
  navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(stream => {
    window.__label = stream.getAudioTracks()[0].label;
    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser(); an.fftSize = 2048;
    src.connect(an);
    const buf = new Float32Array(an.fftSize);
    setInterval(() => {
      an.getFloatTimeDomainData(buf);
      let s = 0; for (const x of buf) s += x * x;
      window.__rms.push(Math.sqrt(s / buf.length));
    }, 100);
  }).catch(e => { window.__err = e.name + ':' + e.message; });
  return 'go';
})()`);
await sleep(1500);
console.log('麦克风(16k约束):', await ev('window.__label || window.__err || "unknown"'));
console.log('播放前 RMS:', await ev('JSON.stringify((window.__rms||[]).slice(-5).map(x=>+x.toFixed(5)))'));

const p = spawn(FFP, ['-nodisp', '-autoexit', '-loglevel', 'quiet', CLIP], { stdio: 'ignore' });
await new Promise((r) => p.on('exit', r));
await sleep(300);
console.log('播放期间/之后 RMS:', await ev('JSON.stringify((window.__rms||[]).slice(-25).map(x=>+x.toFixed(5)))'));
console.log('最大 RMS:', await ev('Math.max(...(window.__rms||[0])).toFixed(5)'));
child.kill();
process.exit(0);
