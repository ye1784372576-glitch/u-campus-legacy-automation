import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    from run_week import Runner, build_leaves
    r = Runner(); r.login()
    leaves = build_leaves(r.catalog())
    want = {"u1g20","u1g29","u2g89","u2g98","u3g156","u3g568","u4g224","u4g225","u5g550","u5g607","u6g365"}
    for l in leaves:
        if l["leaf"] not in want: continue
        try:
            sm = r.summary(l["leaf"]) or {}
            im = sm.get("indexMap") or {}
            ql = sm.get("questionsList") or []
            parent = None
            if ql and ql[0].get("path") and len(ql[0]["path"]) > 1:
                parent = ql[0]["path"][1]
            res[l["leaf"]] = {"name": l["name"], "parent": parent, "pages": list(im.keys())}
        except Exception as e:
            res[l["leaf"]] = {"err": str(e)[:60]}
finally:
    sys.stdout = _real
try:
    del res["u1g20"]["err"]
except Exception: pass
print(json.dumps(res, ensure_ascii=False, indent=1))