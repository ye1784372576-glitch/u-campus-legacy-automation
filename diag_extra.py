#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读：看看「脚本跳过」的那几类题，内容与判分规则长什么样。"""
import json
import sys
from collections import defaultdict

from run_week import Runner, build_leaves, OBJECTIVE_BASES, PURE_BASES, SKIP_REASON


def brief(o, depth=0, maxdepth=3):
    if depth >= maxdepth:
        return "..."
    if isinstance(o, dict):
        return {k: brief(v, depth + 1, maxdepth) for k, v in list(o.items())[:12]}
    if isinstance(o, list):
        return [brief(o[0], depth + 1, maxdepth)] + ([f"...x{len(o)}"] if len(o) > 1 else [])
    if isinstance(o, str):
        return o[:90] + ("…" if len(o) > 90 else "")
    return o


def main():
    r = Runner()
    r.login()
    leaves = build_leaves(r.catalog())
    st = json.load(open("state_done.json", encoding="utf-8"))
    done, skip = st["done"], st["skip"]
    by_base = defaultdict(list)
    for l in leaves:
        base, tab = l["base"], l["tab_type"]
        if l["leaf"] in done or l["leaf"] in skip:
            continue
        if base in OBJECTIVE_BASES or (base in PURE_BASES and tab in ("text", "video")):
            continue
        by_base[base].append(l)
    for base, ls in sorted(by_base.items(), key=lambda x: -len(x[1])):
        l = ls[0]
        print("=" * 70)
        print(f"{base}  x{len(ls)}   sample={l['leaf']} {l.get('name')}  tab={l['tab_type']}")
        try:
            cd = r.content(l["leaf"])
            root = list(cd.keys())[0]
            print("  root:", root, "| body keys:", list(cd[root].keys()))
            print("  body:", json.dumps(brief(cd[root]), ensure_ascii=False)[:900])
        except Exception as e:
            print("  content ERR", e)
        try:
            sm = r.summary(l["leaf"])
            print("  summary:", json.dumps(brief(sm, 0, 4), ensure_ascii=False)[:600])
        except Exception as e:
            print("  summary ERR", e)
    return 0


if __name__ == "__main__":
    sys.exit(main())
