#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读：看 leaf 的目录节点配置（record_max_submit 等）与当前评分状态。"""
import json
import sys

from run_week import Runner, build_leaves


def main():
    r = Runner()
    r.login()
    leaves = build_leaves(r.catalog())
    idx = {l["leaf"]: l for l in leaves}
    for leaf in sys.argv[1:]:
        l = idx.get(leaf)
        print("=" * 60)
        print(leaf, json.dumps({k: v for k, v in (l or {}).items() if k not in ("unit", "section")},
                               ensure_ascii=False)[:600])
        st = r.leaf_state(leaf).get("state") or {}
        print("  progress:", json.dumps(st, ensure_ascii=False)[:400])
    return 0


if __name__ == "__main__":
    sys.exit(main())
