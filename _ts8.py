import json, os, sys, io, time
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = []
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for leaf in ["u3g165", "u5g294", "u5g303", "u6g374", "u7g434", "u7g443", "u8g502", "u8g511"]:
        try:
            sm = r.summary(leaf) or {}
            ql = sm.get("questionsList") or []
            parent = ql[0]["path"][1] if ql and len(ql[0].get("path") or []) > 1 else None
            cd = r.content(leaf)
            kinds = sorted(set(k.split(":")[-1] for k in cd.keys()))
            out.append({"leaf": leaf, "parent": parent, "kinds": kinds, "pages": len(sm.get("indexMap") or {})})
        except Exception as e:
            out.append({"leaf": leaf, "err": str(e)[:70]})
finally:
    sys.stdout = _real
print(json.dumps(out, ensure_ascii=False, indent=1)[:1600])