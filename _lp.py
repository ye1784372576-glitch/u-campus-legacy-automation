import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = {"err": None, "obj": {}}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    u = (f"https://u.unipus.cn/user/student/myscore/scoreDetailNewV2"
         f"?school_id=&tch_id=&class_id={rw.CLASS_ID}&cur_id=230414")
    resp = r.s.get(u, headers={"X-Requested-With": "XMLHttpRequest"}, timeout=40)
    try:
        j = resp.json()
        det = (j.get("rs") or {}).get("gradeDetail") or []
        for m in det:
            for sub in (m.get("moduleDetail") or []):
                if sub.get("moduleType") == 2:
                    out["obj"] = (sub.get("moduleDetail") or [{}])[0]
    except Exception as e2:
        out["err"] = "notjson:" + resp.text[:200]
finally:
    sys.stdout = _real
print(json.dumps(out, ensure_ascii=False, indent=1)[:1500])