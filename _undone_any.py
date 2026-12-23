import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {"undone": [], "req": 0}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    req = [x for x in json.load(open("_required_map.json", encoding="utf-8")) if x.get("required")]
    res["req"] = len(req)
    for x in req:
        try:
            st = (r.leaf_state(x["leaf"]).get("state") or {})
        except Exception:
            continue
        if not (bool(st.get("lastSubmit")) or (st.get("score_pct") or 0) >= 1):
            res["undone"].append({"leaf": x["leaf"], "base": x.get("base") or "", "name": x.get("name") or ""})
finally:
    sys.stdout = _real
with io.open("_undone_out.json", "w", encoding="utf-8") as f:
    json.dump(res, f, ensure_ascii=False, indent=1)
print("undone", len(res["undone"]), "of", res["req"])