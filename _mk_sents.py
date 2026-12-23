import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
data = json.load(open("_sentences.json", encoding="utf-8"))
targets = ["u3g147","u4g214","u5g285","u6g354","u7g423","u8g492"]
out = {}
for l in targets:
    v = data.get(l, {})
    pages = [p["sents"] for p in v.get("pages", []) if p.get("sents")]
    if pages: out[l] = pages
fn = r"<工作目录>\u校园刷课\_browser\_sents.json"
json.dump(out, open(fn, "w", encoding="utf-8"), ensure_ascii=False)
print("nodes:", len(out), list(out.keys()))
for k, v in out.items(): print(" ", k, "pages", len(v), "sents", sum(len(p) for p in v))