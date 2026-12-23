import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for leaf in ["u2g78", "u2g79", "u6g365", "u3g156"]:
        s = (r.leaf_state(leaf).get("state") or {})
        res[leaf] = {"lastSubmit": s.get("lastSubmit"), "pct": s.get("score_pct")}
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False))