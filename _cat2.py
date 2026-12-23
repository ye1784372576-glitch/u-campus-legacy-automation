import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = []
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    cat = r.catalog()
    if isinstance(cat, dict):
        keys = list(cat.keys())
    else:
        keys = ["LIST len=" + str(len(cat))]
    raw = json.dumps(cat, ensure_ascii=False)[:3000]
finally:
    sys.stdout = _real
print("KEYS:", json.dumps(keys, ensure_ascii=False)[:500])
print("RAW:", raw)