import json, os, sys
sys.path.insert(0, r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
p = os.path.join("accounts", "me", "_audit.json")
rows = json.load(open(p, encoding="utf-8"))
undone = [x for x in rows if (x.get("score_pct") or 0) < 1]
print("total", len(rows), "undone", len(undone))
from collections import Counter
c = Counter(x["base"] for x in undone)
for k, v in c.most_common():
    print(" ", k, v)
print("---- samples ----")
for x in undone[:20]:
    print(" ", x["leaf"], x["base"], x["name"])