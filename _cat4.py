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
            u = n.get("url") or ""
            role = n.get("role") or ""
            if "Unit test" in nm or (role == "link" and "Unit" in nm):
                out.append({"name": nm, "url": u, "role": role, "path": "/".join(path)})
            ch = n.get("children")
            if ch: walk(ch, path + [u or nm.replace(" ", "_")])
    walk(cat["rt"]["toc"], [])
finally:
    sys.stdout = _real
print(json.dumps(out, ensure_ascii=False, indent=0))