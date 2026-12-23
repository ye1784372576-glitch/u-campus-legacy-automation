import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = {}
try:
    import run_week as rw
    r2 = rw.Runner(); r2._login_with_sso()
    tj = r2.s.get(f"{rw.UU}/user/data/getToken", timeout=30).json()
    r2.openid, r2.jwt = tj["openId"], tj["token"]
    u = (f"https://u.unipus.cn/user/student/myscore/scoreDetailNewV2"
         f"?school_id=&tch_id=&class_id={rw.CLASS_ID}&cur_id=230414")
    resp = r2.s.get(u, headers={"X-Requested-With": "XMLHttpRequest",
                                "Accept": "application/json, text/plain, */*"}, timeout=40)
    j = resp.json().get("rs") or {}
    out["totalGrade"] = j.get("totalGrade")
    mods = []
    for g in j.get("gradeDetail") or []:
        for m in g.get("moduleDetail") or []:
            mods.append({"type": m.get("moduleType"), "name": m.get("moduleName"), "grade": m.get("moduleGrade"), "weight": m.get("moduleWeight")})
            if m.get("moduleType") == 2:
                for t in m.get("moduleDetail") or []:
                    mods.append({"sub": t.get("name") or t.get("tutorialName"), "grade": t.get("tutorialGrade"), "progress": t.get("learnProgress")})
    out["modules"] = mods
finally:
    sys.stdout = _real
print(json.dumps(out, ensure_ascii=False, indent=1))