#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读：列出所有 multichoice(多选) leaf 的题量/选项数/正确答案。"""
import json
import sys

from run_week import Runner, build_leaves, OBJECTIVE_BASES


def main():
    r = Runner()
    r.login()
    leaves = {l["leaf"]: l for l in build_leaves(r.catalog())}
    rows = json.load(open("_audit.json", encoding="utf-8"))
    multi = [x["leaf"] for x in rows if x["base"] == "objectivesone_course"]
    out = []
    for leaf in multi:
        try:
            cd = r.content(leaf)
            b = cd[list(cd.keys())[0]]
            qs = b.get("questions") or []
            sm = r.summary(leaf)
            rules = []
            for p, page in (sm.get("indexMap") or {}).items():
                for c, comp in page.items():
                    rules.extend(comp.get("rules") or [])
            info = {
                "leaf": leaf,
                "category": b.get("category"),
                "nq": len(qs),
                "opts": [len(q.get("options") or []) for q in qs],
                "ans": [q.get("answers") or ([q["answer"]] if q.get("answer") else []) for q in qs],
                "rules": rules,
            }
            out.append(info)
            print(json.dumps(info, ensure_ascii=False))
        except Exception as e:
            print("ERR", leaf, e)
    json.dump(out, open("_multi.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
