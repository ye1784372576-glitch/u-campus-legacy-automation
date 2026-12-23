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
    allleaf = []
    def walk(n):
        if not isinstance(n, dict): return
        nid = n.get("id") or ""
        ch = n.get("children") or []
        if not ch and nid:
            allleaf.append({"id": nid, "name": n.get("name"), "role": n.get("role"), "base": n.get("base"), "ut": n.get("is_test")})
        for c in ch: walk(c)
    for n in toc: walk(n)
    reqmap = {x["leaf"]: x for x in json.load(open("_required_map.json", encoding="utf-8")) if x.get("required")}
    done = 0; undone_nonreq = []
    for lf in allleaf:
        try:
            st = (r.leaf_state(lf["id"]).get("state") or {})
        except Exception:
            st = {}
        if bool(st.get("lastSubmit")) or (st.get("score_pct") or 0) >= 1:
            done += 1
        elif lf["id"] not in reqmap:
            undone_nonreq.append(lf)
    res = {"leaf_total": len(allleaf), "done": done, "pct": round(done / max(1, len(allleaf)) * 100, 2), "undone_nonreq": len(undone_nonreq), "sample": undone_nonreq[:15]}
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1)[:2200])