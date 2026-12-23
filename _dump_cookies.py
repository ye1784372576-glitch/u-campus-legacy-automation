#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""导出登录后的 cookie jar（给无头浏览器用）+ 取续学 URL。只读。"""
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
r.s.get(f"{rw.UC}/courses/{rw.COURSE}/menus", timeout=40)
r.s.get(f"{rw.UC}/_pc_default/pc.html", params={"cid": rw.CLASS_ID}, timeout=40)

cookies = []
for c in r.s.cookies:
    cookies.append({"name": c.name, "value": c.value,
                    "domain": c.domain or ".unipus.cn", "path": c.path or "/"})

# 续学入口，拿真实落地 URL
land = ""
try:
    rp = r.s.get(f"{rw.UC}/course/api/continue_study/{rw.COURSE}/{r.openid}/",
                 params={"classId": rw.CLASS_ID, "jwt": r.jwt}, timeout=40)
    txt = rp.text
    i, j = txt.find('"url"'), txt.find('}', i if i >= 0 else 0)
    if i >= 0:
        land = txt[txt.find('"', i + 5) + 1: txt.find('"', txt.find('"', i + 5) + 1)]
except Exception as e:
    print("continue_study err", e)

out = {"openid": r.openid, "cookies": cookies, "land": land,
       "pc": f"{rw.UC}/_pc_default/pc.html?cid={rw.CLASS_ID}"}
open(os.path.join(HERE, "_cookies.json"), "w", encoding="utf-8").write(
    json.dumps(out, ensure_ascii=False, indent=1))
print("openid", r.openid, "| cookies", len(cookies), "| land", land or "(none)")
print("pc", out["pc"])
