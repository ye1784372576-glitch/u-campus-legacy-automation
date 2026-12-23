import json, os, sys, re
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
targets = ["u3g147","u4g214","u5g285","u6g354","u7g423","u8g492","u1g20","u1g29","u2g89","u2g98","u3g148","u3g156","u4g224","u4g225","u6g355","u6g365","u7g424","u5g550","u3g568"]
out = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for leaf in targets:
        try:
            cd = r.content(leaf)
        except Exception as e:
            out[leaf] = {"err": str(e)[:60]}; continue
        pages = []
        # 按 content_N 排序
        def keyf(k):
            m = re.match(r"content_(\d+)", k)
            return int(m.group(1)) if m else 99
        for k in sorted(cd.keys(), key=keyf):
            body = cd.get(k) or {}
            if not isinstance(body, dict): continue
            sents = []
            if "audios" in body:
                for a in body.get("audios") or []:
                    h = a.get("html") or ""
                    t = re.sub(r"<[^>]+>", "", h).replace("&nbsp;", " ").strip()
                    if t: sents.append(t)
            pages.append({"kind": k.split(":")[-1], "sents": sents})
        out[leaf] = {"pages": pages}
finally:
    sys.stdout = _real
for l in targets:
    v = out.get(l, {})
    if v.get("err"): print(l, "ERR", v["err"]); continue
    tot = sum(len(p["sents"]) for p in v["pages"])
    print(l, "| pages", len(v["pages"]), "| sents", tot, "| kinds", [p["kind"] for p in v["pages"]][:4])
json.dump(out, open("_sentences.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)