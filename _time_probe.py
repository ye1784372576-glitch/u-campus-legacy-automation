#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读探针：看平台侧「时长」类数据到底存在哪里。

- 走 SSO 账号登录（不读 judge_curl.txt / cookie_curl.txt）
- 只 GET，不提交任何东西
输出：course_progress 全量 + 若干 leaf 的 progress/v2 全量
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
sys.path.insert(0, HERE)

import run_week as rw


def make_runner():
    r = rw.Runner()
    r._login_with_sso()
    tj = r.s.get(f"{rw.UU}/user/data/getToken", timeout=30).json()
    r.openid, r.jwt = tj["openId"], tj["token"]
    r.s.get(f"{rw.UC}/courses/{rw.COURSE}/menus", timeout=40)
    r.s.get(f"{rw.UC}/_pc_default/pc.html", params={"cid": rw.CLASS_ID}, timeout=40)
    csrf = r.s.cookies.get("csrftoken", "", domain="ucontent.unipus.cn") or ""
    r.H = {"X-CSRFTOKEN": csrf, "X-ANNOTATOR-AUTH-TOKEN": r.jwt,
           "uni-client-ver": "12040", "appid": "5",
           "Accept": "application/json, text/plain, */*",
           "Referer": f"{rw.UC}/_pc_default/pc.html?cid={rw.CLASS_ID}"}
    return r


def main():
    r = make_runner()
    print(f"openId={r.openid}")

    prog = r._json(f"{rw.UC}/course/api/v2/course_progress/{rw.COURSE}/{r.openid}/default/")
    print("=== course_progress 全量 ===")
    print(json.dumps(prog, ensure_ascii=False, indent=1)[:6000])

    st = json.load(open(os.path.join(HERE, "state_done.json"), encoding="utf-8"))
    leaves = list(st["done"].keys())
    print("\n=== leaf progress/v2 全量（抽样）===")
    for leaf in leaves[:4] + leaves[-2:]:
        d = r._json(f"{rw.UC}/api/mobile/user_module/{rw.COURSE}/{leaf}/progress/v2/")
        print(f"--- {leaf}")
        print(json.dumps(d, ensure_ascii=False)[:1200])
    return 0


if __name__ == "__main__":
    sys.exit(main())
