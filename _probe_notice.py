#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读：找「课程公告 / 学习要求」在哪。抓学生端页面并 grep 关键词，再试几个候选接口。"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
sys.path.insert(0, HERE)

import run_week as rw

CLS = rw.CLASS_ID
PAGES = [
    f"{rw.UU}/user/student",
    f"{rw.UU}/user/student/index",
    f"{rw.UU}/user/student/myscore/scoreDetailNewV2?class_id={CLS}&cur_id=230414",
]
APIS = [
    f"{rw.UU}/api/course/notice?class_id={CLS}",
    f"{rw.UU}/api/notice/list?class_id={CLS}",
    f"{rw.UU}/user/student/notice/list?class_id={CLS}",
    f"{rw.UU}/user/notice/list",
    f"{rw.UC}/course/api/course/{rw.COURSE}/notice/",
    f"{rw.UC}/course/api/v1/notice/{rw.COURSE}/",
]

KW = ("公告", "通知", "必修", "要求", "完成全部", "notice", "announce")


def main():
    r = rw.Runner()
    r.login()
    print("login OK\n")

    for u in PAGES:
        try:
            rr = r.s.get(u, timeout=40, allow_redirects=True)
            t = rr.text
            print(f"--- {u}\n    HTTP {rr.status_code} {len(t)} chars")
            for k in KW:
                n = t.count(k)
                if n:
                    i = t.find(k)
                    print(f"    [{k}] x{n}   …{t[max(0,i-60):i+80]!r}")
        except Exception as e:
            print(f"--- {u}\n    ERR {e}")

    print()
    for u in APIS:
        try:
            rr = r.s.get(u, timeout=30, allow_redirects=False,
                         headers={**r.H, "X-Requested-With": "XMLHttpRequest"})
            ct = rr.headers.get("content-type", "")
            print(f"--- {u}\n    HTTP {rr.status_code} {ct} {rr.text[:150]!r}")
        except Exception as e:
            print(f"--- {u}\n    ERR {e}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
