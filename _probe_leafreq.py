#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读：单个 leaf 的 progress/v2 返回里有没有 required / 分值 之类字段。
对比：口语 leaf vs 客观 leaf vs 纯内容 leaf vs 简答 leaf。"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
sys.path.insert(0, HERE)

import run_week as rw

SAMPLES = [
    ("u1g32", "口语 sentencerecord"),
    ("u1g40", "口语 roleplay"),
    ("u1g555", "口语 presentation"),
    ("u1g6", "简答 shortAnswer"),
    ("u1g7", "客观 objectivesimple"),
    ("u1g2", "纯内容 purecontent"),
]


def main():
    r = rw.Runner()
    r.login()
    for leaf, tag in SAMPLES:
        try:
            j = r._json(f"{rw.UC}/api/mobile/user_module/{rw.COURSE}/{leaf}/progress/v2/")
            d = j.get("data") or {}
            print(f"\n===== {leaf}  {tag}")
            print("  top keys:", list(j))
            print("  data keys:", list(d))
            print("  data:", json.dumps(d, ensure_ascii=False)[:700])
        except Exception as e:
            print(f"\n===== {leaf} {tag}  ERR {type(e).__name__}: {e}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
