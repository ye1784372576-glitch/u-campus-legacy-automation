import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    from run_week import Runner, build_leaves
    r = Runner(); r.login()
    leaves = build_leaves(r.catalog())
finally:
    sys.stdout = _real
want = {"u1g20","u1g29","u2g89","u2g98","u3g156","u3g568","u4g224","u4g225","u5g550","u5g607","u6g365"}
for l in leaves:
    if l["leaf"] in want:
        u = l.get("unit"); sec = l.get("section")
        un = u.get("caption") if isinstance(u, dict) else u
        print(l["leaf"], "||", l["name"], "||", un, "||", sec)