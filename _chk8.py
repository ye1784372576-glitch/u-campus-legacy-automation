import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for leaf in ["u3g165","u5g294","u5g303","u6g374","u7g434","u7g443","u8g502","u8g511"]:
        st = (r.leaf_state(leaf).get("state") or {})
        res[leaf] = {"lastSubmit": st.get("lastSubmit"), "score_pct": st.get("score_pct"), "state": st.get("state")}
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1))