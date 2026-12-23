#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_oral_make_scripts.py —— 用「页面上真实抓到的句子」生成跟读稿（这次以页面为准）。

读 _oral_page_texts_all.json，写到桌面 `U校园跟读稿-新/`，一题一文件 + 一份总目录。
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
SRC = "_oral_page_texts_all.json"
DESK = os.path.join(os.path.expanduser("~"), "Desktop", "U校园跟读稿-新")


def safe(s):
    return re.sub(r'[\\/:*?"<>|]', "_", s)


def main():
    data = json.load(open(SRC, encoding="utf-8"))
    os.makedirs(DESK, exist_ok=True)
    # 清掉上一版生成的文件（只删本脚本产出的命名）
    for f in os.listdir(DESK):
        if f.startswith("跟读-") or f == "00-先看这里.txt":
            os.remove(os.path.join(DESK, f))

    # 先按「句子集合」去重：同一道练习会挂在多个 leaf 上
    groups = {}
    for leaf in sorted(data):
        d = data[leaf]
        sents = [s.strip() for s in (d.get("sents") or []) if s.strip()]
        if not sents:
            continue
        key = tuple(re.sub(r"\W+", " ", s.lower()).strip() for s in sents)
        g = groups.setdefault(key, {"leaves": [], "sents": sents, "tab": d.get("tab") or 0})
        g["leaves"].append(leaf)

    rows = []
    idx = 0
    for key in sorted(groups, key=lambda k: groups[k]["leaves"][0]):
        g = groups[key]
        leaf = g["leaves"][0]
        sents = g["sents"]
        tab = g["tab"]
        idx += 1
        tab = d.get("tab") or 0
        name = safe(f"跟读-{idx:02d}-{'_'.join(g['leaves'])}.txt")
        body = [f"【跟读 {idx}】{ ' / '.join(g['leaves']) }   共 {len(sents)} 句", ""]
        for i, s in enumerate(sents, 1):
            body.append(f"{i}. {s}")
        body += ["", "念法：一句一句念，正常语速；念完等它跳下一句，不用赶。"]
        open(os.path.join(DESK, name), "w", encoding="utf-8").write("\n".join(body))
        rows.append((leaf, tab, len(sents), name))

    lines = ["U校园 跟读稿（按页面真实内容重建）", "=" * 34, "",
             f"共 {idx} 道跟读，逐题一文件。这份是从**页面实际显示的句子**抓的，不再是接口内容。", "",
             "怎么用：打开平台那道题 → 点录音 → 按文件里的句子念 → 提交看分", "",
             "-" * 34]
    for leaf, tab, n, note in rows:
        if n:
            lines.append(f"{leaf}   练习{tab or '默认'}   {n} 句")
        else:
            lines.append(f"{leaf}   ——  {note}")
    open(os.path.join(DESK, "00-先看这里.txt"), "w", encoding="utf-8").write("\n".join(lines))

    total = sum(r[2] for r in rows)
    print(f"已写入 {DESK}")
    print(f"跟读题 {idx} 道，共 {total} 句")
    for leaf, tab, n, note in rows:
        print(f"  {leaf:8} 练习{str(tab or '默认'):2}  {n:2} 句" if n else f"  {leaf:8} —— {note}")


if __name__ == "__main__":
    main()
