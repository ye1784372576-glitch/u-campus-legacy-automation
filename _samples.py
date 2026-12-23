import json, os, sys
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
out = {}
try:
    import run_week as rw
    r = rw.Runner(); r.login()
    for leaf in ["u3g147","u4g214","u5g285","u6g354","u7g423","u8g492","u5g550","u5g607","u1g20"]:
        cd = r.content(leaf)
        keys = list(cd.keys())
        # 取页面里带出的句子/题目文本
        sample = ""
        for k in keys:
            b = cd.get(k) or {}
            if isinstance(b, dict):
                for f in ("content", "text", "html", "prompt"):
                    if b.get(f): sample = str(b[f])[:300]; break
            if sample: break
        out[leaf] = {"keys": keys[:4], "sample": sample}
finally:
    sys.stdout = _real
for k, v in out.items():
    print(k, "|", v["keys"])
    print("   ", v["sample"].replace(chr(10), " ")[:200])