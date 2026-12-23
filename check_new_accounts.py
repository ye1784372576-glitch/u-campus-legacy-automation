#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""新账号体检（一次一个账号）：登录 → 找 classId → 探 curriculaId（cur_id）。只读。

用法：.venv\\Scripts\\python.exe -u -X utf8 check_new_accounts.py <alias>
注意：必须在 import run_week **之前**设好 UACC，否则会用默认账号（踩过这个坑）。
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
sys.path.insert(0, HERE)

ALIAS = sys.argv[1] if len(sys.argv) > 1 else ""
if not ALIAS:
    raise SystemExit("用法：check_new_accounts.py <alias>")
os.environ["UACC"] = ALIAS

import acc  # noqa: E402
import run_week as rw  # noqa: E402

r = rw.Runner()
r._login_with_sso()
tj = r.s.get(f"{rw.UU}/user/data/getToken", timeout=30).json()
r.openid, r.jwt = tj["openId"], tj["token"]
print(f"== {ALIAS}: openId={r.openid}")

page = r.s.get("https://u.unipus.cn/user/student", timeout=40).text
cls = sorted(set(re.findall(r"classId=(\d+)", page)))
print(f"   页面 classIds={cls}")

# 先找自己的课程目录（含 classId 的班课链接）
cands = []
for cid in cls:
    url = (f"https://u.unipus.cn/user/student/myscore/scoreDetailNewV2"
           f"?school_id=&tch_id=&class_id={cid}&cur_id=230414")
    try:
        j = r.s.get(url, headers={"X-Requested-With": "XMLHttpRequest",
                                  "Accept": "application/json, text/plain, */*"}, timeout=30).json()
        rs = j.get("rs") or {}
        print(f"   class={cid} → 总分 {rs.get('totalGrade')} 课程 {rs.get('curriculaName')} "
              f"进度 {[t.get('learnProgress') for g in (rs.get('gradeDetail') or []) for m in (g.get('moduleDetail') or []) for t in (m.get('moduleDetail') or [])]}")
        if rs.get("curriculaName"):
            cands.append((cid, rs.get("totalGrade")))
    except Exception as e:
        print(f"   class={cid} → 失败 {str(e)[:60]}")

print(f"   结论：可用班课 {cands}")
