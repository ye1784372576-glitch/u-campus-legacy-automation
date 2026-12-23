import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    cd = r.content("u3g147")
finally:
    sys.stdout = _real
print(json.dumps(cd, ensure_ascii=False)[:2000])