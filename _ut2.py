import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for leaf in ["u1g68","u2g137","u3g203","u4g275","u5g343","u6g413","u7g482","u8g549"]:
        try:
            sm = r.summary(leaf) or {}
            cd = r.content(leaf)
            ql = sm.get("questionsList") or []
            parent = ql[0]["path"][1] if ql and len(ql[0].get("path") or []) > 1 else None
            nq = 0; answers = []
            for k in cd.keys():
                b = cd.get(k) or {}
                if isinstance(b, dict):
                    for q in (b.get("questions") or []):
                        nq += 1
                        answers.append(q.get("answers") or [])
            out[leaf] = {"parent": parent, "kinds": sorted(set(k.split(":")[-1] for k in cd.keys())),
                         "pages": list((sm.get("indexMap") or {}).keys()), "nq": nq, "ans": answers[:3]}
        except Exception as e:
            out[leaf] = {"err": str(e)[:80]}
finally:
    sys.stdout = _real
print(json.dumps(out, ensure_ascii=False, indent=1)[:1800])