import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for leaf in ["u1g68","u2g137","u3g203","u4g275","u5g343","u6g413","u7g482","u8g549"]:
        sm = r.summary(leaf) or {}
        ql = sm.get("questionsList") or []
        parent = ql[0]["path"][1] if ql and len(ql[0].get("path") or []) > 1 else None
        out[leaf] = {"parent": parent, "pages": list((sm.get("indexMap") or {}).keys()), "nq": len(ql)}
finally:
    sys.stdout = _real
print(json.dumps(out, ensure_ascii=False, indent=1)[:1200])