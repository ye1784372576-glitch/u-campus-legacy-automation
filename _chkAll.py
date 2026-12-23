import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    cat = r.catalog()
    toc = cat["rt"]["toc"]
    total = 0; done = 0
    def walk(nodes):
        global total, done
        for n in nodes:
            if n.get("role") == "group":
                total += 1
                sd = n.get("scoreDetail") or []
                if sd and any(s and s > 0 for s in sd):
                    done += 1
            if n.get("children"): walk(n["children"])
    walk(toc)
    out["groups"] = {"total": total, "done": done}
    # 7-14 的 leaf_state
    st = r.leaf_state("u7g482")
    out["7-14"] = {k: (st.get("state") or {}).get(k) for k in ("state","score_pct","score_avg","lastSubmit")}
    out["7-14_raw_keys"] = list((st.get("state") or {}).keys())[:20]
finally:
    sys.stdout = _real
print(json.dumps(out, ensure_ascii=False, indent=1))