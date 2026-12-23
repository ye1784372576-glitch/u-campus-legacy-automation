#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""hang_after_tasks.py —— 等这个账号的刷题进程跑完，再自动挂学习时长。

用法：.venv\\Scripts\\python.exe -u -X utf8 hang_after_tasks.py <alias> [分钟=90] [最多等几小时=6]

为什么：同一账号"刷题"和"挂页面"不能同时（平台只记最近活跃一端，会互抢时长），
所以这里的顺序是"先等刷题结束 → 再挂机"。
"""
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
PY = os.path.join(HERE, ".venv", "Scripts", "python.exe")

ALIAS = sys.argv[1] if len(sys.argv) > 1 else ""
MINUTES = int(sys.argv[2]) if len(sys.argv) > 2 else 90
MAX_HOURS = float(sys.argv[3]) if len(sys.argv) > 3 else 6
if not ALIAS:
    raise SystemExit("用法：hang_after_tasks.py <alias> [分钟] [最多等几小时]")


def busy():
    """本账号还有刷题进程在跑吗？"""
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command",
             "Get-CimInstance Win32_Process -Filter \"Name='python.exe'\" | "
             "ForEach-Object { $_.CommandLine }"],
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60).stdout
    except Exception:
        return False
    for line in (out or "").splitlines():
        if "run_week.py" in line and f"--account {ALIAS}" in line:
            return True
    return False


deadline = time.time() + MAX_HOURS * 3600
while time.time() < deadline:
    if not busy():
        print(f"[{ALIAS}] 刷题进程已结束，开始挂 {MINUTES} 分钟")
        break
    print(f"[{ALIAS}] 还在刷题，120 秒后再看…", flush=True)
    time.sleep(120)
else:
    print(f"[{ALIAS}] 等超时（{MAX_HOURS} 小时），先挂再说")
    sys.exit(1)

p = subprocess.run([PY, "-u", "-X", "utf8", "hang_time.py", "--account", ALIAS,
                    "--minutes", str(MINUTES), "--reload", "15"],
                   capture_output=True, text=True, encoding="utf-8", errors="replace")
out = (p.stdout or "") + (p.stderr or "")
print(out[-800:])
with open(os.path.join(HERE, "accounts", ALIAS, "hang_after_tasks.log"), "a", encoding="utf-8") as f:
    f.write(out)
sys.exit(p.returncode)
