import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    cat = r.catalog()
    toc = (cat.get("rt") or {}).get("toc") or []
    leaves = []
    def walk(n):
        if not isinstance(n, dict): return
        nid = n.get("id") or ""
        ch = n.get("children") or []
        if not ch and nid: leaves.append({"id": nid, "name": n.get("name"), "base": n.get("base") or ""})
        for c in ch: walk(c)
    for n in toc: walk(n)
    reqmap = {x["leaf"] for x in json.load(open("_required_map.json", encoding="utf-8")) if x.get("required")}
    uts = [l for l in leaves if l["base"] == "ut"]
    res = {"leaves": len(leaves), "required": len(reqmap), "ut_count": len(uts), "ut_ids": [u["id"] for u in uts]}
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1))