#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读：打印本账号教程学习时长（秒）+ 总分。"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
sys.path.insert(0, HERE)

import run_week as rw

CUR = "230414"
r = rw.Runner()
r._login_with_sso()
tj = r.s.get(f"{rw.UU}/user/data/getToken", timeout=30).json()
r.openid, r.jwt = tj["openId"], tj["token"]
u = (f"https://u.unipus.cn/user/student/myscore/scoreDetailNewV2"
     f"?school_id=&tch_id=&class_id={rw.CLASS_ID}&cur_id={CUR}")
j = r.s.get(u, headers={"X-Requested-With": "XMLHttpRequest"}, timeout=40).json()
rs = j["rs"]
for g in rs["gradeDetail"]:
    for m in g["moduleDetail"]:
        if m.get("moduleType") == 1:
            dur = None
            for t in m.get("moduleDetail") or []:
                if "tutorialDuration" in t:
                    dur = t["tutorialDuration"]
            print(f"学习时长 {dur} 秒  权重分 {m.get('moduleGrade')}  总分 {rs.get('totalGrade')}")
            if dur is not None:
                print(f"        = {dur//3600}:{(dur%3600)//60:02d}:{dur%60:02d}")
