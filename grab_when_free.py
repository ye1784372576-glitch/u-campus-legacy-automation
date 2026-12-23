#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""grab_when_free.py —— 等 Edge 释放 cookie 库后自动抓取（用户只需关掉 Edge）。

用法：.venv\\Scripts\\python.exe -u -X utf8 grab_when_free.py <alias> [最多等几分钟]
每 10 秒试一次，抓到就验证 openId 并退出。
"""
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
PY = os.path.join(HERE, ".venv", "Scripts", "python.exe")

ALIAS = sys.argv[1] if len(sys.argv) > 1 else ""
WAIT_MIN = int(sys.argv[2]) if len(sys.argv) > 2 else 15
if not ALIAS:
    raise SystemExit("用法：grab_when_free.py <alias> [等待分钟]")

deadline = time.time() + WAIT_MIN * 60
try_no = 0
while time.time() < deadline:
    try_no += 1
    p = subprocess.run([PY, "-u", "-X", "utf8", "grab_cookies_to_account.py", ALIAS],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = (p.stdout or "") + (p.stderr or "")
    if "openId =" in out:
        print(f"[第 {try_no} 次] 抓到并验证成功：")
        print(out.strip()[-400:])
        sys.exit(0)
    if "CreateFileW 失败" not in out and "共享" not in out:
        print(f"[第 {try_no} 次] 其他错误：{out.strip()[-200:]}")
    else:
        print(f"[第 {try_no} 次] Edge 还占着 cookie 库，10 秒后再试…", flush=True)
    time.sleep(10)
print("超时：Edge 一直没释放 cookie 库。")
sys.exit(1)
