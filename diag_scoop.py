#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读诊断：对比 scoop 填空题的 content / summary 结构（u1g7 成功 vs u1g9 失败）。"""
import json
import sys

from run_week import Runner


def show(r, leaf):
    print("=" * 70)
    print("LEAF", leaf)
    cd = r.content(leaf)
    root = list(cd.keys())[0]
    body = cd[root]
    print("root:", root, "body keys:", list(body.keys()))
    qs = body.get("questions") or []
    print("questions:", len(qs))
    for i, q in enumerate(qs):
        print(f"  q{i}: keys={list(q.keys())}")
        print("      answers=", json.dumps(q.get("answers"), ensure_ascii=False)[:300])
        print("      answer =", json.dumps(q.get("answer"), ensure_ascii=False)[:200])
        print("      options=", json.dumps(q.get("options"), ensure_ascii=False)[:300])
        print("      stem   =", json.dumps(q.get("stem") or q.get("title") or q.get("html"), ensure_ascii=False)[:200])
    print("scoop questions?", json.dumps(body.get("scoopquestions"), ensure_ascii=False)[:1500])
    sm = r.summary(leaf)
    print("summary keys:", list(sm.keys()))
    print("indexMap:", json.dumps(sm.get("indexMap"), ensure_ascii=False)[:2000])
    print("questionsList:", json.dumps(sm.get("questionsList"), ensure_ascii=False)[:2000])


def main():
    r = Runner()
    r.login()
    for leaf in sys.argv[1:] or ["u1g7", "u1g9"]:
        show(r, leaf)
    return 0


if __name__ == "__main__":
    sys.exit(main())
