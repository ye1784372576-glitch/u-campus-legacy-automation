import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
alias = sys.argv[1] if len(sys.argv) > 1 else "me"
os.environ["UACC"] = alias
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    up = r.unit_progress()
    out["units"] = {u: (v.get("test"), (v.get("state") or {}).get("pass")) for u, v in up.items()}
finally:
    sys.stdout = _real
print(alias, json.dumps(out, ensure_ascii=False))