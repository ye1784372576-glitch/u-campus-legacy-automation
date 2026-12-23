import os, sys, json
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    os.environ["UACC"] = "me"
    p = "D:/dsh/u校园刷课/AutoFinish_UxiaoyuanAI/accounts/me/_cookies.json"
    ck = json.load(open(p, encoding="utf-8"))
    res["cookie_openid"] = ck.get("openid")
    res["cookie_n"] = len(ck.get("cookies") or [])
    import requests
    s = requests.Session()
    for c in ck.get("cookies") or []:
        s.cookies.set(c["name"], c["value"], domain=c.get("domain", ".unipus.cn"), path=c.get("path", "/"))
    r = s.get("https://u.unipus.cn/user/data/getToken", timeout=25, allow_redirects=False)
    res["getToken_status"] = r.status_code
    if r.status_code == 200 and "json" in (r.headers.get("content-type") or ""):
        j = r.json(); res["openId"] = j.get("openId"); res["tokenLen"] = len(j.get("token") or "")
    else:
        res["body"] = r.text[:150]
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1)[:800])