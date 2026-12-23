import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = []
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    cat = r.catalog()
finally:
    sys.stdout = _real
items = cat if isinstance(cat, list) else (cat.get("items") or cat.get("catalog") or [])
for it in items:
    t = (it.get("title") or "")
    if "Unit test" in t:
        out.append({k: it.get(k) for k in ("title","gid","url","role","id")})
print(json.dumps(out, ensure_ascii=False, indent=1))