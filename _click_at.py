#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_click_at.py —— 用 Windows SendInput 在屏幕坐标处做一次「真实」鼠标点击。

用途：CDP 的合成事件点不动某些自绘控件时，改用硬件级输入（与人手点击无法区分）。

用法：python _click_at.py <x> <y> [--double]
"""
import ctypes
import sys
import time
from ctypes import wintypes

user32 = ctypes.windll.user32
MOUSEEVENTF_MOVE = 0x0001
MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004
MOUSEEVENTF_ABSOLUTE = 0x8000


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG),
                ("mouseData", wintypes.DWORD), ("dwFlags", wintypes.DWORD),
                ("time", wintypes.DWORD), ("dwExtraInfo", ctypes.POINTER(ctypes.c_ulong))]


class INPUT(ctypes.Structure):
    class _I(ctypes.Union):
        _fields_ = [("mi", MOUSEINPUT)]

    _anonymous_ = ("i",)
    _fields_ = [("type", wintypes.DWORD), ("i", _I)]


def send(x, y, flags):
    sw = user32.GetSystemMetrics(0)
    sh = user32.GetSystemMetrics(1)
    ax = int(x * 65535 / max(1, sw - 1))
    ay = int(y * 65535 / max(1, sh - 1))
    inp = INPUT()
    inp.type = 0  # INPUT_MOUSE
    inp.mi.dx = ax
    inp.mi.dy = ay
    inp.mi.mouseData = 0
    inp.mi.dwFlags = flags | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_MOVE
    inp.mi.time = 0
    inp.mi.dwExtraInfo = None
    user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))


def main():
    if len(sys.argv) < 3:
        print("用法: _click_at.py <x> <y> [--double] [--hold 秒]")
        return 2
    x, y = int(sys.argv[1]), int(sys.argv[2])
    dbl = "--double" in sys.argv
    hold = 0.0
    if "--hold" in sys.argv:
        hold = float(sys.argv[sys.argv.index("--hold") + 1])
    send(x, y, 0)          # 先移动
    time.sleep(0.12)
    send(x, y, MOUSEEVENTF_LEFTDOWN)
    if hold > 0:
        time.sleep(hold)   # 按住不放（有些录音控件是「按住录」）
    else:
        time.sleep(0.08)
    send(x, y, MOUSEEVENTF_LEFTUP)
    if dbl:
        time.sleep(0.05)
        send(x, y, MOUSEEVENTF_LEFTDOWN)
        time.sleep(0.08)
        send(x, y, MOUSEEVENTF_LEFTUP)
    print(f"clicked at {x},{y}" + (f" (hold {hold}s)" if hold else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
