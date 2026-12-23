import os, sys, json, datetime
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw, requests
    os.environ["UACC"] = "me"
    r = rw.Runner(); r.login()
    # 直接看 python 侧的 sso 状态
    u = r.s.get("https://ucontent.unipus.cn/auth/api/user", timeout=20).json()
    res["py_sso"] = u.get("ssoExpireTime")
    if u.get("ssoExpireTime"):
        res["py_sso_dt"] = str(datetime.datetime.fromtimestamp(int(u["ssoExpireTime"])))
    res["py_now"] = str(datetime.datetime.now())
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1))