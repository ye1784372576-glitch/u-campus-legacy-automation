#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""tasks_after_hang.py —— 等这个账号的挂机结束，再自动接着刷题（免得互抢）。

用法：.venv\\Scripts\\python.exe -u -X utf8 tasks_after_hang.py <alias> [最多等几小时=3]
"""
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
PY = os.path.join(HERE, ".venv", "Scripts", "python.exe")

ALIAS = sys.argv[1] if len(sys.argv) > 1 else ""
MAX_HOURS = float(sys.argv[2]) if len(sys.argv) > 2 else 3
if not ALIAS:
    raise SystemExit("用法：tasks_after_hang.py <alias> [最多等几小时]")


def hanging():
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command",
             "Get-CimInstance Win32_Process -Filter \"Name='python.exe'\" | "
             "ForEach-Object { $_.CommandLine }"],
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60).stdout
    except Exception:
        return False
    for line in (out or "").splitlines():
        if ("hang_time.py" in line or "hang_after_tasks.py" in line) and f"--account {ALIAS}" in line:
            return True
    return False


deadline = time.time() + MAX_HOURS * 3600
while time.time() < deadline:
    if not hanging():
        print(f"[{ALIAS}] 挂机结束，开始刷题")
        break
    print(f"[{ALIAS}] 还在挂机，120 秒后再看…", flush=True)
    time.sleep(120)
else:
    print(f"[{ALIAS}] 等超时（{MAX_HOURS} 小时），先跑题")
    sys.exit(1)

p = subprocess.run([PY, "-u", "-X", "utf8", "run_week.py", "--account", ALIAS,
                    "--count", "300", "--interval-min", "22", "--interval-max", "34",
                    "--cool-every", "15", "--cool-secs", "180"],
                   capture_output=True, text=True, encoding="utf-8", errors="replace")
out = (p.stdout or "") + (p.stderr or "")
print(out[-800:])
with open(os.path.join(HERE, "accounts", ALIAS, "tasks_after_hang.log"), "a", encoding="utf-8") as f:
    f.write(out)
sys.exit(p.returncode)
