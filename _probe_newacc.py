# -*- coding: utf-8 -*-
"""只读诊断：新号为什么挂机不计时 —— 看 continue_study / course_progress 的状态。"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
sys.path.insert(0, HERE)

import run_week as rw

r = rw.Runner()
r._login_with_sso()
tj = r.s.get(f"{rw.UU}/user/data/getToken", timeout=30).json()
r.openid, r.jwt = tj["openId"], tj["token"]
print("openid:", r.openid)

# 1) continue_study
try:
    rp = r.s.get(f"{rw.UC}/course/api/continue_study/{rw.COURSE}/{r.openid}/",
                 params={"classId": rw.CLASS_ID, "jwt": r.jwt}, timeout=40)
    print("\n== continue_study HTTP", rp.status_code, "len", len(rp.text))
    try:
        print(json.dumps(rp.json(), ensure_ascii=False)[:1500])
    except Exception:
        print(rp.text[:800])
except Exception as e:
    print("continue_study err", e)

# 2) course_progress（unit 级）
try:
    url = (f"{rw.UC}/course/api/v2/course_progress/{rw.COURSE}/{r.openid}/default/")
    rq = r.s.get(url, headers={"appid": "5", "uni-client-ver": "12040",
                               "x-annotator-auth-token": rw.Runner.annotator_token(r) if hasattr(rw.Runner, "annotator_token") else ""},
                 timeout=40)
    print("\n== course_progress HTTP", rq.status_code, "len", len(rq.text))
    print(rq.text[:1200])
except Exception as e:
    print("course_progress err", e)
