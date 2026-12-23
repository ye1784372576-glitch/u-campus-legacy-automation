import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
try:
    import run_week as rw
    r = rw.Runner(); r.login()
finally:
    sys.stdout = _real
req = [x for x in json.load(open("_required_map.json", encoding="utf-8")) if x.get("required")]
undone = []
for x in req:
    try:
        st = (r.leaf_state(x["leaf"]).get("state") or {})
    except Exception:
        continue
    ok = bool(st.get("lastSubmit")) or (st.get("score_pct") or 0) >= 1
    if not ok: undone.append((x["leaf"], x.get("base") or "", x.get("name") or ""))
print("UNDONE", len(undone), "/", len(req))
for leaf, base, name in undone: print(" ", leaf, "|", base[:24], "|", name)