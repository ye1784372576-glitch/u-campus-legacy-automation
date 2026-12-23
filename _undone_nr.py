import json, os, sys, io, collections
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
    undone = []
    for l in leaves:
        if l["id"] in reqmap: continue
        try: st = (r.leaf_state(l["id"]).get("state") or {})
        except Exception: st = {}
        if bool(st.get("lastSubmit")) or (st.get("score_pct") or 0) >= 1: continue
        undone.append(l)
    cnt = collections.Counter([u["base"] for u in undone])
    res = {"undone_nonreq": len(undone), "by_base": dict(cnt), "list": [(u["id"], u["name"], u["base"]) for u in undone]}
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1)[:2500])