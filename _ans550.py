import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    cd = r.content("u5g550")
    b = cd["content_1:scoopquestions"]
    qs = b.get("questions") or []
    ans = []
    for q in qs:
        a = q.get("answers") or []
        ans.append(a[0] if a else "")
finally:
    sys.stdout = _real
print(json.dumps(ans, ensure_ascii=False))
json.dump(ans, open(r"<工作目录>\u校园刷课\_browser\_u5g550_ans.json","w",encoding="utf-8"), ensure_ascii=False)