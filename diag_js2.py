#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读诊断：下载前端 JS bundle 并搜索提交体构造关键字。"""
import re
import sys

from run_week import Runner, UC, CLASS_ID


def fetch(r, rel):
    url = rel if rel.startswith("http") else f"{UC}/_pc_default/{rel.lstrip('./')}"
    p = r.s.get(url, timeout=90, headers={"User-Agent": r.s.headers["User-Agent"]})
    name = re.sub(r'[^A-Za-z0-9._-]', '_', rel.split('?')[0].split('/')[-1])
    open("_js_" + name, "w", encoding="utf-8", errors="replace").write(p.text)
    print(f"{rel} -> {p.status_code} {len(p.text)} bytes  (_js_{name})")
    return "_js_" + name


KEYS = ["student_answers", "130005", "objectivesimple_scoop", "scoopquestions",
        "scoopselection", "record_version", "__EXTEND_DATA__", "answerList", "specific_scores"]


def grep(fn):
    t = open(fn, encoding="utf-8", errors="replace").read()
    for k in KEYS:
        idx = [m.start() for m in re.finditer(re.escape(k), t)]
        print(f"  {fn}: {k} x{len(idx)}")
        for i in idx[:3]:
            print("     ...", t[max(0, i - 120):i + 120].replace("\n", " "))


def main():
    r = Runner()
    r.login()
    files = []
    for rel in ["pc.html"]:
        pass
    for rel in ["pc-release-e9e3f488b048bc7e68f6.js", "v3Component.js?v=1768561019696",
                "vendors~v3Component.js?v=1768561019696", "dragonflyPc.js?v=1768561019696"]:
        files.append(fetch(r, rel))
    for f in files:
        grep(f)
    return 0


if __name__ == "__main__":
    sys.exit(main())
