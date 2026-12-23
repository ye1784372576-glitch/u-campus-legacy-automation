import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    cat = r.catalog()
    toc = (cat.get("rt") or {}).get("toc") or []
    targets = {"u1g68","u2g137","u3g203","u4g275","u5g343","u6g413","u7g482","u8g549"}
    def walk(n, path):
        if not isinstance(n, dict): return
        cur = path + [n.get("id") or ""]
        if n.get("id") in targets:
            out[n["id"]] = {"path": cur, "role": n.get("role"), "url": n.get("url"), "name": n.get("name"), "base": n.get("base")}
        for c in (n.get("children") or []): walk(c, cur)
    for n in toc: walk(n, [])
finally:
    sys.stdout = _real
print(json.dumps(out, ensure_ascii=False, indent=1)[:2500])