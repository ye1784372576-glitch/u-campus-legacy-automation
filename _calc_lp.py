import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    cat = r.catalog()
    toc = (cat.get("rt") or {}).get("toc") or []
    leaves = []
    def walk(n):
        if not isinstance(n, dict): return
        nid = n.get("id") or ""
        ch = n.get("children") or []
        if not ch and nid: leaves.append({"id": nid, "name": n.get("name"), "base": n.get("base") or ""})
        for c in ch: walk(c)
    for n in toc: walk(n)
    state = {}
    for l in leaves:
        try: st = (r.leaf_state(l["id"]).get("state") or {})
        except Exception: st = {}
        state[l["id"]] = bool(st.get("lastSubmit")) or (st.get("score_pct") or 0) >= 1
    EXCL = {"roleplay", "roleplay_old", "discussion", "ut"}
    for name, excl in [("excl_rp_disc_ut", EXCL), ("excl_all_subjective", EXCL | {"scoopforsentencesrecord_course"})]:
        den = [l for l in leaves if l["base"] not in excl]
        num = [l for l in den if state[l["id"]]]
        res[name] = {"den": len(den), "done": len(num), "pct": round(len(num)/max(1,len(den))*100, 2),
                     "left": [(l["id"], l["name"], l["base"]) for l in den if not state[l["id"]]]}
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1)[:2000])