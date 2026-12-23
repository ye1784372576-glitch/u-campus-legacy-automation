import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
res = json.load(open("_content_kinds.json", encoding="utf-8"))
undone = ["u1g20","u1g29","u2g89","u2g98","u3g147","u3g148","u3g156","u3g568","u4g214","u4g224","u4g225","u5g285","u5g550","u5g607","u6g354","u6g355","u6g365","u7g423","u7g424","u8g492"]
groups = {}
for l in undone:
    k = tuple(sorted(res.get(l, {}).get("kinds") or ["?"]))
    groups.setdefault(k, []).append(l)
for k, v in groups.items():
    print(k, "=>", len(v), ":", ",".join(v))