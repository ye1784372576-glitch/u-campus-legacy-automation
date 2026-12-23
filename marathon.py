#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""marathon.py —— 等账号空闲后，一次性往 24 小时满分线挂（分次跑，单次有上限）。

用法：python marathon.py <alias> [单次最多分钟=600] [最多等小时=4]
逻辑：等该账号没有 run_week / extra_* / hang_time / pipeline 在跑 → 跑
      `hang_time.py --target-24h --max-minutes <N>`，跑完就退出（下次再跑接着补）。
日志：accounts/<alias>/marathon.log
"""
import os
import subprocess
CREATE_NO_WINDOW = 0x08000000
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
PY = os.path.join(HERE, ".venv", "Scripts", "python.exe")
ALIAS = sys.argv[1] if len(sys.argv) > 1 else ""
CAP = int(sys.argv[2]) if len(sys.argv) > 2 else 600
WAIT_H = float(sys.argv[3]) if len(sys.argv) > 3 else 4.0
if not ALIAS:
    raise SystemExit("用法：marathon.py <alias> [单次最多分钟] [最多等小时]")
LOG = os.path.join(HERE, "accounts", ALIAS, "marathon.log")
OUT = os.path.join(HERE, "accounts", ALIAS, "hang_24h.log")


def say(msg):
    line = f"[{time.strftime('%m-%d %H:%M:%S')}] {msg}"
    print(line, flush=True)
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(line + chr(10))
    except Exception:
        pass


def busy():
    """该账号还有 run_week / hang_time 在跑吗（命令行里带 --account）？"""
    ps = ("Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'python.exe' } "
          "| ForEach-Object { $_.CommandLine }")
    try:
        out = subprocess.run(["powershell", "-NoProfile", "-Command", ps],
                             capture_output=True, text=True, encoding="utf-8",
                             errors="replace", timeout=60, creationflags=CREATE_NO_WINDOW).stdout or ""
    except Exception:
        return False
    for line in out.splitlines():
        if f"--account {ALIAS}" in line and ("run_week.py" in line or "hang_time.py" in line):
            return True
    return False


def main():
    say(f"=== {ALIAS} 24h 挂机任务启动（单次上限 {CAP} 分钟）===")
    deadline = time.time() + WAIT_H * 3600
    while time.time() < deadline:
        if not busy():
            break
        say("账号还在跑别的任务，2 分钟后重试…")
        time.sleep(120)
    else:
        say("等待超时，退出（稍后手动再跑一次即可）")
        return 1
    with open(OUT, "a", encoding="utf-8") as f:
        f.write(f"===== {time.strftime('%m-%d %H:%M')} 开始 ====={chr(10)}")
    rc = subprocess.call([PY, "-u", "-X", "utf8", "hang_time.py", "--account", ALIAS,
                          "--target-24h", "--max-minutes", str(CAP), "--reload", "15"],
                         cwd=HERE)
    say(f"挂机进程退出（code={rc}）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
