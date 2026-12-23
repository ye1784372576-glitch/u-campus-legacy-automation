#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""play_oral.py —— 用「电脑播放 + 麦克风拾音」的方式把录音喂给 U校园口语题。

原理：平台只认麦克风输入；这里不改任何驱动，直接把 wav 放到默认扬声器外放，
笔记本的麦克风阵列会把声音收进去。适合「先试试能不能被评分」的小成本验证。

用法：
  python play_oral.py <音频文件.wav> [--wait 5] [--volume 60] [--loop]
    --wait    倒数多少秒后开始播（默认 5，留时间点平台的录音按钮）
    --volume  系统音量（0-100，默认 60；外放太响会削波）
    --loop    循环播放（跟读题一句一句时用）

注意：外放 → 麦克风 会拾取环境噪声，评分可能偏低；如果效果不稳，
      再考虑装 VB-Cable 做「软件回环」（完全无损，但要装驱动）。
"""
import argparse
import ctypes
import os
import sys
import time
import wave


def set_volume(percent):
    """调系统主音量（0-100）。失败不致命。"""
    try:
        from ctypes import wintypes
        class GUID(ctypes.Structure):
            _fields_ = [("Data1", wintypes.DWORD), ("Data2", wintypes.WORD),
                        ("Data3", wintypes.WORD), ("Data4", ctypes.c_byte * 8)]
        # 简化：用 waveOutSetVolume 调默认波形输出
        val = int(max(0, min(100, percent)) / 100 * 0xFFFF)
        ctypes.windll.winmm.waveOutSetVolume(0, val | (val << 16))
        return True
    except Exception:
        return False


def play_wav(path):
    """用 Windows 自带 MCI 播放（支持 wav），等到播完。"""
    mci = ctypes.windll.winmm.mciSendStringW
    buf = ctypes.create_unicode_buffer(256)
    alias = "playoral"
    mci(f'close {alias}', None, 0, 0)
    err = mci(f'open "{path}" type waveaudio alias {alias}', None, 0, 0)
    if err:
        mci(f'open "{path}" alias {alias}', None, 0, 0)
    mci(f'set {alias} time format milliseconds', None, 0, 0)
    mci(f'play {alias} wait', None, 0, 0)
    mci(f'close {alias}', None, 0, 0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio")
    ap.add_argument("--wait", type=int, default=5)
    ap.add_argument("--volume", type=int, default=60)
    ap.add_argument("--loop", action="store_true")
    a = ap.parse_args()

    path = os.path.abspath(a.audio)
    if not os.path.exists(path):
        print(f"找不到文件：{path}")
        return 2
    if path.lower().endswith(".wav"):
        try:
            with wave.open(path, "rb") as w:
                secs = w.getnframes() / max(1, w.getframerate())
            print(f"音频：{os.path.basename(path)}，时长 {secs:.1f} 秒")
        except Exception:
            pass

    if set_volume(a.volume):
        print(f"系统音量已设为 {a.volume}%")

    for i in range(a.wait, 0, -1):
        print(f"{i}…", flush=True)
        time.sleep(1)
    print("开始播放", flush=True)
    while True:
        play_wav(path)
        if not a.loop:
            break
        time.sleep(0.3)
    print("播放结束")
    return 0


if __name__ == "__main__":
    sys.exit(main())
