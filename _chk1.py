import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    from run_week import Runner
    r = Runner(); r.login()
    st = (r.leaf_state("u1g10").get("state") or {})
finally:
    sys.stdout = _real
print("u1g10 state:", json.dumps({k: st.get(k) for k in ("lastSubmit","score_pct","state","score_avg","score")}, ensure_ascii=False)[:500])