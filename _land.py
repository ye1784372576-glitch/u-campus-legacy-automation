import json, os, sys, io
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
land = ""
try:
    d = json.load(open(r"<工作目录>\u校园刷课\_browser\_edge_cookies.json", encoding="utf-8"))
    land = d.get("land") or ""
finally:
    sys.stdout = _real
print(land)