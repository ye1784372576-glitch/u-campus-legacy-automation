import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
targets = ["u1g11","u1g20","u1g29","u2g78","u2g79","u2g89","u2g98","u3g147","u3g148","u3g156","u3g568","u4g214","u4g224","u4g225","u5g285","u5g550","u5g607","u6g354","u6g355","u6g365","u7g423","u7g424","u8g492"]
items = json.load(open("_required_map.json", encoding="utf-8"))
names = {x["leaf"]: x.get("name") for x in items}
sys.stdout = open(os.devnull, "w")
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    res = {}
    for leaf in targets:
        try:
            cd = r.content(leaf)
            keys = list(cd.keys())
            kinds = sorted(set(k.split(":")[-1] for k in keys))
            qs = 0
            for k in keys:
                b = cd.get(k) or {}
                if isinstance(b, dict):
                    qs += len(b.get("questions") or [])
            im = (r.summary(leaf) or {}).get("indexMap") or {}
            res[leaf] = {"kinds": kinds, "pages": list(im.keys()), "qs": qs}
        except Exception as e:
            res[leaf] = {"err": str(e)[:60]}
finally:
    sys.stdout = _real
for leaf in targets:
    v = res.get(leaf, {})
    print(leaf, "|", names.get(leaf,""), "|", v.get("kinds"), "| pages", v.get("pages"), "| qs", v.get("qs"), v.get("err",""))
json.dump(res, open("_content_kinds.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)