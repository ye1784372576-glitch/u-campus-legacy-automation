import json, os
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
rows = [x for x in json.load(open("_required_map.json", encoding="utf-8")) if x.get("required")]
targets = {"u3g172","u3g173","u3g175","u3g177","u2g105"}
for x in rows:
    if x.get("leaf") in targets: print("REQ", x["leaf"], "|", x.get("base"), "|", x.get("name"))
print("--- 全部 required 里含 roleplay 的 ---")
for x in rows:
    b = x.get("base") or ""
    if "role" in b.lower() or "record" in b.lower(): print(" ", x["leaf"], "|", b, "|", x.get("name"))