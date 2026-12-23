// _oral_tts.mjs —— 英文稿 → wav 字节（喂给虚拟麦克风，当「自己念的稿」）
// 走 tts_line.ps1（直连 Windows SAPI / Microsoft Zira Desktop，离线零成本、不限字数）。
// 注意：不要用 tts_oral.ps1 —— 它会跳过 <40 words 的短句，口语题几乎都在这条线以下。
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SAPI = join(HERE, 'tts_line.ps1');

function runPs(ps, args, timeoutMs = 90000) {
  return new Promise((resolve) => {
    const p = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps, ...args], { stdio: 'ignore' });
    const t = setTimeout(() => { try { p.kill(); } catch {} resolve(false); }, timeoutMs);
    p.on('exit', (code) => { clearTimeout(t); resolve(code === 0); });
    p.on('error', () => { clearTimeout(t); resolve(false); });
  });
}

/** 把一句英文合成成 wav Buffer；失败返回 null。rate 默认 -1（略慢，便于跟读）。 */
export async function synthesize(text, rate = -1) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  if (!existsSync(SAPI)) { console.error('[tts] 缺少 tts_line.ps1'); return null; }
  const dir = mkdtempSync(join(tmpdir(), 'tts-'));
  const txt = join(dir, 'line.txt');
  const wav = join(dir, 'line.wav');
  try {
    writeFileSync(txt, clean, 'utf8');
    const ok = await runPs(SAPI, [txt, wav, String(rate)]);
    if (!ok || !existsSync(wav)) { console.error('[tts] SAPI 合成失败'); return null; }
    return readFileSync(wav);
  } catch (e) {
    console.error('[tts] 异常: ' + (e && e.message ? e.message : e));
    return null;
  } finally {
    try { rmSync(dir, { recursive: true, force: true }); } catch {}
  }
}

// CLI: node _oral_tts.mjs "hello world" [out.wav]
if (process.argv[1] && process.argv[1].endsWith('_oral_tts.mjs')) {
  const text = process.argv[2] || 'Hello, this is a test of the speech synthesizer.';
  const out = process.argv[3] || join(process.cwd(), 'tts_test.wav');
  const buf = await synthesize(text);
  if (!buf) { console.error('FAIL'); process.exit(1); }
  writeFileSync(out, buf);
  console.log('OK ' + out + '  ' + buf.length + ' bytes');
}