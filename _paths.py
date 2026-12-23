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
paths = {}
def walk(node, ids):
    for ch in (node.get("children") or []):
        u = ch.get("url")
        ni = ids + [u]
        paths[u] = ni
        walk(ch, ni)
walk(cat, [])
want = ["u1g10","u1g11","u1g20","u1g29","u2g78","u2g79","u2g89","u2g98","u3g147","u3g148","u3g156","u3g568","u4g214","u4g224","u4g225","u5g285","u5g550","u5g607","u6g354","u6g355","u6g365","u7g423","u7g424","u8g492"]
out = {}
for w in want:
    out[w] = paths.get(w)
json.dump(out, open("_paths.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(paths))