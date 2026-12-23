import os, sys, json
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    os.environ["UACC"] = "me"
    r = rw.Runner(); r.login()
    res["openid"] = getattr(r, "openid", None)
    try:
        u = r.s.get("https://ucontent.unipus.cn/auth/api/user", timeout=20).json()
        res["user"] = u
    except Exception as e:
        res["user_err"] = str(e)[:80]
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1)[:800])