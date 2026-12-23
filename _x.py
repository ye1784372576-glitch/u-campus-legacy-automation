import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
data = json.load(open("_oral_leaves.json", encoding="utf-8"))
want = {d["leaf"] for d in data}
cache = json.load(open("_audit_cache_cat.json","w")) if False else None
# 用一个不含 unit children 的路径推导：从 _oral_leaves 里找 summary 的 questionsList path
res = {}
for d in data:
    pass
print(json.dumps([{"leaf": d["leaf"], "name": d["name"]} for d in data], ensure_ascii=False))