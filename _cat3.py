import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = []
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    cat = r.catalog()
    def walk(nodes, path):
        for n in nodes:
            nm = n.get("name") or ""
            if "Unit test" in nm:
                out.append({"name": nm, "url": n.get("url"), "role": n.get("role"), "path": "/".join(path)})
            ch = n.get("children")
            if ch: walk(ch, path + [n.get("url") or nm])
    walk(cat["rt"]["toc"], [])
finally:
    sys.stdout = _real
print(json.dumps(out, ensure_ascii=False, indent=1))