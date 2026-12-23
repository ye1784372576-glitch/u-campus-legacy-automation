import json, os, sys, collections
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    # 取角色页的 state
    st = r.leaf_state("u1g40")
finally:
    sys.stdout = _real
print(json.dumps(st, ensure_ascii=False)[:1500])