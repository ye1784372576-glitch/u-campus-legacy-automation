import os, sys, json
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    os.environ["UACC"] = "me"
    r = rw.Runner(); r.login()
    cat = r.catalog()
    res["catalog_code"] = (cat or {}).get("code") if isinstance(cat, dict) else "list"
    for leaf in ("u1g68","u3g203","u4g275","u7g482"):
        st = (r.leaf_state(leaf).get("state") or {})
        fp = (r.leaf_state(leaf).get("first_pass") or {})
        res[leaf] = {"state": st.get("state"), "avg": st.get("score_avg"), "first": fp.get("datetime")}
except Exception as e:
    res["error"] = str(e)[:120]
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1))