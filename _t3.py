import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    from run_week import Runner
    r = Runner(); r.login()
    cat = r.catalog()
finally:
    sys.stdout = _real
want = {"u3g156","u4g224","u4g225","u1g555"}
found = {}
def walk(node, path):
    for ch in node.get("children") or []:
        u = ch.get("url")
        np = path + [u]
        if u in want: found[u] = np
        walk(ch, np)
walk(cat, [])
for k, v in found.items(): print("PATH", k, "=>", " / ".join(v))