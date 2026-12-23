import json, os, sys, collections
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    req = [x for x in json.load(open("_required_map.json", encoding="utf-8")) if x.get("required")]
    graded = []; partial = []
    for x in req:
        st = (r.leaf_state(x["leaf"]).get("state") or {})
        avg = st.get("score_avg")
        if avg is None: continue
        graded.append(avg)
        if avg < 100:
            partial.append({"leaf": x["leaf"], "name": x.get("title"), "avg": avg})
    res["graded_count"] = len(graded)
    res["not_full"] = len(partial)
    res["sum"] = round(sum(graded), 2)
    res["mean"] = round(sum(graded)/len(graded), 2) if graded else None
    res["worst"] = sorted(partial, key=lambda z: z["avg"])[:12]
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1))