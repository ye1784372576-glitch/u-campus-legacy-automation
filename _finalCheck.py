import os, sys, json, datetime
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    os.environ["UACC"] = "me"
    r = rw.Runner(); r.login()
    leaves = {"1-14":"u1g68","2-14":"u2g137","3-14":"u3g203","4-14":"u4g275","5-14":"u5g343","6-14":"u6g413","7-14":"u7g482","8-14":"u8g549"}
    det = {}
    for k, leaf in leaves.items():
        d = r.leaf_state(leaf)
        st = d.get("state") or {}; fp = d.get("first_pass") or {}
        ts = fp.get("datetime")
        det[k] = {"avg": st.get("score_avg"), "first": datetime.datetime.fromtimestamp(ts).strftime("%m-%d %H:%M") if ts else None}
    res["ut"] = det
    res["openid"] = r.openid
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1))