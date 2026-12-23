import json, os, sys, io, re
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
plan = json.load(open("_plan_out.json", encoding="utf-8"))
data = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for p in plan:
        leaf = p["leaf"]
        rec = {"kind": p.get("kinds") or [], "pages": p.get("pages") or 1, "parent": p.get("parent"), "name": p.get("name")}
        try:
            cd = r.content(leaf)
            def keyf(k):
                m = re.match(r"content_(\d+)", k)
                return int(m.group(1)) if m else 99
            pageSents = []
            scoopAns = []
            for k in sorted(cd.keys(), key=keyf):
                body = cd.get(k) or {}
                if not isinstance(body, dict): continue
                sents = []
                for a in (body.get("audios") or []):
                    t = re.sub(r"<[^>]+>", "", a.get("html") or "").replace("&nbsp;", " ").strip()
                    if t: sents.append(t)
                if sents: pageSents.append(sents)
                for q in (body.get("questions") or []):
                    ans = q.get("answers") or []
                    if ans: scoopAns.append(ans[0] if isinstance(ans[0], str) else str(ans[0]))
            rec["pageSents"] = pageSents
            rec["scoopAns"] = scoopAns
            rec["keys"] = list(cd.keys())
        except Exception as e:
            rec["err"] = str(e)[:60]
        data[leaf] = rec
finally:
    sys.stdout = _real
with io.open(r"<工作目录>\u校园刷课\_browser\_plan.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=1)
print("nodes:", len(data))
for k, v in data.items():
    print(" ", k, "| pages", v["pages"], "| sents", sum(len(x) for x in v.get("pageSents") or []), "| scoop", len(v.get("scoopAns") or []))