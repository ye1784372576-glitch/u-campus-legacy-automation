import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
rows = json.load(open("_required_map.json", encoding="utf-8"))
req = [x for x in rows if x.get("required")]
print("required total", len(req))
from collections import Counter
print(Counter(x.get("base") for x in req).most_common())
print("---- presentation / 口语相关 ----")
for x in req:
    b = x.get("base") or ""
    if any(k in b for k in ("presentation","record","roleplay","oral","sentence")):
        print(" ", x.get("leaf"), "|", b, "|", x.get("name"), "| tab:", x.get("tab_type"))