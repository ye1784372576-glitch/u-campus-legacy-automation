// cdp_grab_cookies.mjs —— 用 CDP 从 Edge 自己的 cookie 库里读（不解密，浏览器自己给），
// 结果写成 accounts/<alias>/cookie_curl.txt
// 用法: node cdp_grab_cookies.mjs <alias> [端口]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const ALIAS = process.argv[2] || 'me';
const PORT = Number(process.argv[3] || 9222);
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const UD = join(process.env.LOCALAPPDATA, 'Microsoft', 'Edge', 'User Data');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const child = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${UD}`,
  '--no-first-run', '--no-default-browser-check', 'about:blank',
], { stdio: 'ignore', detached: true });

let v = null;
for (let i = 0; i < 40; i++) {
  try { v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; }
  catch { await sleep(300); }
}
if (!v) { console.error('CDP 端口没起来（Edge 可能拒绝在默认配置上开调试）'); process.exit(3); }

const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id); pending.delete(m.id);
    m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
  }
};
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const mid = ++id; pending.set(mid, { res, rej });
  ws.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) }));
});

const { targetId } = await send('Target.createTarget', { url: 'https://u.unipus.cn/user/student' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Network.enable', {}, sessionId);
await sleep(5000);
const { cookies } = await send('Network.getCookies', { urls: ['https://u.unipus.cn/', 'https://ucontent.unipus.cn/'] }, sessionId);
const jar = cookies.filter(c => c.domain.includes('unipus')).map(c => `${c.name}=${c.value}`);
console.log('拿到 cookie 条数:', jar.length);
if (jar.length < 3) { console.error('cookie 太少，可能没登录'); process.exit(4); }

const out = join('accounts', ALIAS, 'cookie_curl.txt');
const body = "# 由 cdp_grab_cookies.mjs 从 Edge（CDP）导出\n" +
  "curl 'https://ucontent.unipus.cn/course/api/v3/submit/x/x/' \\\n" +
  `  -b '${jar.join('; ')}' \\\n` +
  "  -H 'user-agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 Safari/537.36'\n";
writeFileSync(out, body, 'utf8');
console.log('写出:', out);
ws.send(JSON.stringify({ id: ++id, method: 'Browser.close' }));
await sleep(500);
process.exit(0);
