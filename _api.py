import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
info = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for name in dir(r):
        if not name.startswith("_"):
            info[name] = name
finally:
    sys.stdout = _real
print(json.dumps(list(info.keys()), ensure_ascii=False))