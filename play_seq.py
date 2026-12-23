#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""play_seq.py —— 按顺序播放一个文件夹里的 01.mp3、02.mp3…，按空格播下一句。

给 U校园跟读题用：平台放完原音、轮到录音时，你按空格把这一句放出去，
麦克风拾音 → 平台评分 → 自动跳下一句。

用法：
  python play_seq.py "C:\\Users\\YourUser\\Desktop\\语音成品（使用者）\\跟读\\跟读-01-u1g10"
  python play_seq.py <文件夹> --volume 65        # 先调系统音量
  python play_seq.py <文件夹> --auto 2.5         # 不按空格，每句自动间隔 2.5 秒播

按键：空格 = 播下一句；q = 退出。
"""
import argparse
import ctypes
import os
import sys
import time

AUDIO_EXT = (".mp3", ".wav", ".m4a")


def set_volume(percent):
    try:
        val = int(max(0, min(100, percent)) / 100 * 0xFFFF)
        ctypes.windll.winmm.waveOutSetVolume(0, val | (val << 16))
        return True
    except Exception:
        return False


def play_file(path):
    """MCI 播放（wav/mp3 都支持），阻塞到播完。"""
    mci = ctypes.windll.winmm.mciSendStringW
    alias = "psq"
    mci(f"close {alias}", None, 0, 0)
    err = mci(f'open "{path}" alias {alias}', None, 0, 0)
    if err:
        print(f"  [打不开] {os.path.basename(path)} (MCI {err})")
        return False
    mci(f"play {alias} wait", None, 0, 0)
    mci(f"close {alias}", None, 0, 0)
    return True


def wait_space():
    """等空格（True）或 q（False）。Windows 用 msvcrt。"""
    import msvcrt
    while True:
        ch = msvcrt.getch()
        if ch in (b" ", b"\r"):
            return True
        if ch in (b"q", b"Q", b"\x1b"):
            return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("folder")
    ap.add_argument("--volume", type=int, default=0)
    ap.add_argument("--auto", type=float, default=0, help="自动模式：每句之间停几秒")
    a = ap.parse_args()

    folder = os.path.abspath(a.folder)
    if not os.path.isdir(folder):
        print(f"不是文件夹：{folder}")
        return 2
    files = sorted(f for f in os.listdir(folder) if f.lower().endswith(AUDIO_EXT))
    if not files:
        print("这个文件夹里没有音频文件")
        return 2

    if a.volume:
        set_volume(a.volume)
        print(f"系统音量 → {a.volume}%")

    print(f"{os.path.basename(folder)}：共 {len(files)} 句")
    if a.auto:
        print(f"自动模式：每句间隔 {a.auto} 秒")
    else:
        print("按【空格】播下一句，按 q 退出")
    print("-" * 40)

    for i, name in enumerate(files, 1):
        if not a.auto:
            print(f"第 {i}/{len(files)} 句  {name} —— 轮到录音时按空格…", flush=True)
            if not wait_space():
                print("已退出")
                return 0
        else:
            print(f"第 {i}/{len(files)} 句  {name}", flush=True)
        play_file(os.path.join(folder, name))
        print("   ✓ 播完")
        if a.auto:
            time.sleep(a.auto)

    print("-" * 40)
    print("全部播完")
    return 0


if __name__ == "__main__":
    sys.exit(main())
