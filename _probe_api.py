import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for leaf in ["u1g7", "u1g11", "u1g20"]:
        try:
            cd = r.content(leaf)
            key = list(cd.keys())[0] if cd else None
            body = cd.get(key) if key else {}
            qs = (body or {}).get("questions") or []
            sys.stdout = _real
            print("LEAF", leaf, "| keys", list(cd.keys())[:3] if cd else None, "| qs", len(qs))
            if qs:
                print("   q0 keys:", list(qs[0].keys())[:12])
                print("   q0 answers:", json.dumps(qs[0].get("answers") or qs[0].get("answer"), ensure_ascii=False)[:200])
            sm = r.summary(leaf)
            im = sm.get("indexMap") or {}
            sys.stdout = _real
            print("   indexMap pages:", list(im.keys()), "| comps", sum(len(v) for v in im.values()))
        except Exception as e:
            sys.stdout = _real
            print("LEAF", leaf, "ERR", str(e)[:150])
finally:
    sys.stdout = _real