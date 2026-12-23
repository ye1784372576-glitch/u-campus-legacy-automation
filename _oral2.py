import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
rows = [x for x in json.load(open("_required_map.json", encoding="utf-8")) if x.get("required")]
oral = [x for x in rows if (x.get("base") or "") == "presentation"]
print("presentation 必修总数", len(oral))
for x in oral:
    print(" ", x["leaf"], "|", x.get("name"))
magic = [x for x in rows if (x.get("base") or "").startswith("magic_")]
print("magic 必修数", len(magic))