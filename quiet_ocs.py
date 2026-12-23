#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""quiet_ocs.py —— 让 OCS 的「学生学习页面」窗口别挡在前面，但**不动它的进程、不改窗口大小**。

做法：周期性把这些窗口压到 Z 序最底层（HWND_BOTTOM，不激活、不移动、不改尺寸）。
OCS 照常跑、页面照常渲染评分，只是不再盖住你正在用的东西。

用法：
  pythonw quiet_ocs.py            # 常驻（每 15 秒压一次）
  pythonw quiet_ocs.py --once     # 只压一次
  pythonw quiet_ocs.py --restore  # 什么都不做，仅提示（窗口本来就在原位，无需还原）
日志：accounts/_quiet_ocs.log（仅记次数与窗口标题，不刷屏）
"""
import ctypes
import ctypes.wintypes as wt
import os
import sys
import time

user32 = ctypes.windll.user32
HWND_BOTTOM = 1
SWP_NOSIZE = 0x0001
SWP_NOMOVE = 0x0002
SWP_NOACTIVATE = 0x0010

TITLE_HINTS = ("学生学习页面",)


def titles():
    """返回 [(hwnd, title)]，只取可见的顶层窗口。"""
    out = []

    @ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)
    def cb(hwnd, _):
        if not user32.IsWindowVisible(hwnd):
            return True
        n = user32.GetWindowTextLengthW(hwnd)
        if n <= 0:
            return True
        buf = ctypes.create_unicode_buffer(n + 1)
        user32.GetWindowTextW(hwnd, buf, n + 1)
        t = buf.value
        if any(h in t for h in TITLE_HINTS):
            out.append((hwnd, t))
        return True

    user32.EnumWindows(cb, 0)
    return out


def push_back(hwnd):
    # 只改 Z 序：不移动、不改尺寸、不激活
    return user32.SetWindowPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0,
                               SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)


_last_fg = [0]


def fg_guard(log):
    """OCS 窗口一旦抢到前台，立刻把前台还给上一个窗口（只切焦点，不动窗口）。"""
    fg = user32.GetForegroundWindow()
    if not fg:
        return
    n = user32.GetWindowTextLengthW(fg)
    buf = ctypes.create_unicode_buffer(n + 1)
    user32.GetWindowTextW(fg, buf, n + 1)
    t = buf.value
    if any(h in t for h in TITLE_HINTS):
        prev = _last_fg[0]
        if prev and prev != fg and user32.IsWindow(prev) and user32.IsWindowVisible(prev):
            user32.SetForegroundWindow(prev)
            log("抢焦点已还回")
        return
    _last_fg[0] = fg


def main():
    once = "--once" in sys.argv
    guard = "--guard" in sys.argv or True       # 默认同时开焦点守卫
    hits = 0
    last_print = 0

    def log(msg):
        print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)

    while True:
        found = titles()
        for hwnd, _t in found:
            if push_back(hwnd):
                hits += 1
        if guard:
            fg_guard(log)
        now = time.time()
        if now - last_print > 300:              # 5 分钟才报一次，别刷日志
            log(f"压底 {len(found)} 个 OCS 窗口（累计 {hits}）")
            last_print = now
        if once:
            return 0
        time.sleep(15)


if __name__ == "__main__":
    sys.exit(main())
