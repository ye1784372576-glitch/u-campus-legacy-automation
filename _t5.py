import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    from run_week import Runner
    r = Runner(); r.login()
    cat = r.catalog()
finally:
    sys.stdout = _real
paths = []
def walk(node, ids):
    for ch in node.get("children") or []:
        u = ch.get("url")
        ni = ids + [u]
        paths.append(ni)
        walk(ch, ni)
walk(cat, [])
want = {"u3g156","u4g224","u4g225","u3g566","u3g570"}
for p in paths:
    if p and p[-1] in want:
        print("PATH", p[-1], "=>", " / ".join(p))