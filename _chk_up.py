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
    cat = r.catalog()
    toc = cat["rt"]["toc"]
    tot = 0; done = 0
    def walk(nodes):
        global tot, done
        for n in nodes:
            if n.get("role") == "group":
                tot += 1
                sd = n.get("scoreDetail") or []
                if sd and any(s and s > 0 for s in sd): done += 1
            if n.get("children"): walk(n["children"])
    walk(toc)
    res["groups"] = {"total": tot, "done": done}
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False))