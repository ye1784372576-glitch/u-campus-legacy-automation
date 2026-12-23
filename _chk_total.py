import os, sys, json
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    os.environ["UACC"] = "me"
    r = rw.Runner(); r.login()
    up = r.unit_progress()
    res["unit_test"] = {u: v.get("test") for u, v in up.items()}
    # 总分
    r2 = rw.Runner(); r2._login_with_sso()
    tj = r2.s.get(f"{rw.UU}/user/data/getToken", timeout=30).json()
    r2.openid, r2.jwt = tj["openId"], tj["token"]
    u = (f"https://u.unipus.cn/user/student/myscore/scoreDetailNewV2"
         f"?school_id=&tch_id=&class_id={rw.CLASS_ID}&cur_id=230414")
    resp = r2.s.get(u, headers={"X-Requested-With": "XMLHttpRequest",
                                "Accept": "application/json, text/plain, */*"}, timeout=40)
    j = resp.json().get("rs") or {}
    res["total"] = j.get("totalGrade")
    for g in j.get("gradeDetail") or []:
        for m in g.get("moduleDetail") or []:
            if m.get("moduleType") == 2:
                res["course"] = m.get("moduleGrade")
                for t in m.get("moduleDetail") or []:
                    res["progress"] = t.get("learnProgress")
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False))