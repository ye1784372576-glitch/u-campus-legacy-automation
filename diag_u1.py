#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读：逐个看 U1 里「没做且脚本跳过」的任务，判断哪些能补。"""
import json
import sys

from run_week import Runner, build_leaves, OBJECTIVE_BASES, PURE_BASES, SKIP_REASON


def show(r, l):
    leaf = l["leaf"]
    print("=" * 72)
    print(f"{leaf} base={l['base']} name={l.get('name')} tab={l['tab_type']}")
    try:
        cd = r.content(leaf)
    except Exception as e:
        print("  content ERR", str(e)[:100])
        return
    pages = cd if isinstance(cd, list) else [cd]
    print(f"  pages={len(pages)}")
    for i, pg in enumerate(pages):
        roots = list(pg.keys())
        for root in roots:
            body = pg[root]
            keys = list(body.keys()) if isinstance(body, dict) else type(body).__name__
            cat = body.get("category") if isinstance(body, dict) else None
            nq = len(body.get("questions") or []) if isinstance(body, dict) else None
            print(f"   pg{i} {root} cat={cat} keys={keys} nq={nq}")
            if isinstance(body, dict):
                if body.get("questions"):
                    q = body["questions"][0]
                    print("      q0 keys:", list(q.keys()), "| answers:", json.dumps(q.get("answers"))[:80])
                for k in ("content", "options", "audios", "text", "title", "duration"):
                    if k in body and k != "content":
                        print(f"      {k}:", json.dumps(body[k], ensure_ascii=False)[:150])
                if "content" in body:
                    print("      content:", json.dumps(body["content"], ensure_ascii=False)[:200])
    try:
        sm = r.summary(leaf)
        im = sm.get("indexMap") or {}
        print("  indexMap:", json.dumps(im, ensure_ascii=False)[:400])
        print("  questionsList scores:", [x.get("score") for x in (sm.get("questionsList") or [])][:12])
    except Exception as e:
        print("  summary ERR", str(e)[:100])


def main():
    r = Runner()
    r.login()
    leaves = build_leaves(r.catalog())
    st = json.load(open("state_done.json", encoding="utf-8"))
    done, skip = st["done"], st["skip"]
    u1 = [l for l in leaves if (l.get("unit") or {}).get("name") == "Traces of the  past"]
    for l in u1:
        base, tab = l["base"], l["tab_type"]
        if l["leaf"] in done or l["leaf"] in skip:
            continue
        if base in OBJECTIVE_BASES or (base in PURE_BASES and tab in ("text", "video")):
            continue
        show(r, l)
    return 0


if __name__ == "__main__":
    sys.exit(main())
