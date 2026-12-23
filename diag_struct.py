#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""只读：在课程结构 JSON 里找 state 模板 / multichoice 定义。"""
import json
import sys

from run_week import Runner, COURSE


def main():
    r = Runner()
    r.login()
    j = r._json(f"a", retries=0) if False else None
    url = f"https://ucontent.unipus.cn/course/api/course/{COURSE}/default/"
    data = r._json(url, timeout=90)
    raw = json.dumps(data, ensure_ascii=False)
    open("_course_struct.json", "w", encoding="utf-8").write(raw)
    print("bytes", len(raw))
    for k in ["student_answers", "multichoice", "contain", "scoopquestions", "state"]:
        print(f"  {k}: {raw.count(k)}")
    # 找 multichoice 出现处的上下文
    i = raw.find("multichoice")
    n = 0
    while i >= 0 and n < 4:
        print("--- multichoice ctx:", raw[max(0, i - 300):i + 400].replace("\n", " "))
        i = raw.find("multichoice", i + 1)
        n += 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
