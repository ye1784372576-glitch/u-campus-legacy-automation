#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读诊断：抓 ucontent 前端 JS，定位 scoop(填空) 提交体构造逻辑。"""
import re
import sys
import urllib.parse

from run_week import Runner, UC, CLASS_ID

def main():
    r = Runner()
    r.login()
    print("openId ok")

    p = r.s.get(f"{UC}/_pc_default/pc.html", params={"cid": CLASS_ID}, timeout=40,
                headers={"User-Agent": r.s.headers["User-Agent"]})
    html = p.text
    print("pc.html", p.status_code, len(html))
    srcs = re.findall(r'<script[^>]+src="([^"]+)"', html)
    links = re.findall(r'<link[^>]+href="([^"]+)"', html)
    print("scripts:")
    for s in srcs:
        print("  ", s)
    print("links:")
    for s in links:
        print("  ", s)
    open("_pc.html", "w", encoding="utf-8").write(html)
    return 0

if __name__ == "__main__":
    sys.exit(main())
