import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
rows = []
try:
    from run_week import Runner, build_leaves
    r = Runner(); r.login()
    leaves = build_leaves(r.catalog())
    want = {"u1g20","u1g29","u2g89","u2g98","u3g156","u3g568","u4g224","u4g225","u5g550","u5g607","u6g365"}
    for l in leaves:
        if l["leaf"] in want:
            u = l.get("unit")
            un = u.get("caption") if isinstance(u, dict) else str(u)
            rows.append({"leaf": l["leaf"], "name": l["name"], "unit": un, "section": l.get("section")})
finally:
    sys.stdout = _real
json.dump(rows, open("_loc.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(rows))