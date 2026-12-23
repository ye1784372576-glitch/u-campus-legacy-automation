import json, os, sys
sys.path.insert(0, r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
# 彻底屏蔽所有库内的 print（含 fd 级）
sys.stdout.flush()
devnull = os.open(os.devnull, os.O_WRONLY)
old = os.dup(1)
os.dup2(devnull, 1)
sys.stdout = open(os.devnull, "w")
try:
    from run_week import Runner, build_leaves
    r = Runner(); r.login()
    leaves = build_leaves(r.catalog())
finally:
    sys.stdout.flush()
    os.dup2(old, 1)
    sys.stdout = sys.__stdout__
want = {"u2g562","u3g156","u3g570","u4g224","u4g225","u4g578","u5g597","u6g591","u7g593","u8g595"}
out = [{"leaf": l["leaf"], "base": l["base"], "name": l["name"], "unit": l["unit"]} for l in leaves if l["leaf"] in want]
for o in out: print("LEAF", o["leaf"], "| unit", o["unit"], "|", o["name"])
json.dump(out, open("_oral_leaves.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)