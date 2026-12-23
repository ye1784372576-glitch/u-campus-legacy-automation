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
want = {"u3g156","u4g224","u4g225"}
res = {}
def walk(node, pathnames, pathids):
    for ch in node.get("children") or []:
        u = ch.get("url")
        nm = ch.get("name","")
        npn = pathnames + [nm]
        npi = pathids + [u]
        if u in want:
            res[u] = (" / ".join(npn), " / ".join(npi))
        walk(ch, npn, npi)
walk(cat, [], [])
for k, v in res.items():
    print("LEAF", k)
    print("  names:", v[0])
    print("  ids  :", v[1])