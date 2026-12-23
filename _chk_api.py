import os, sys, json
os.chdir(r"<工作目录>\u校园刷课\AutoFinish_UxiaoyuanAI")
_real = sys.stdout
sys.stdout = open(os.devnull, "w")
res = {}
try:
    import run_week as rw
    import acc
    os.environ["UACC"] = "me"
    r = rw.Runner(); r.login()
    menus = r.s.get(f"{rw.UC}/courses/{rw.COURSE}/menus", timeout=40)
    res["menus_status"] = menus.status_code
    body = menus.text
    res["menus_len"] = len(body)
    res["menus_head"] = body[:200]
    cat = r.catalog()
    res["catalog_code"] = (cat or {}).get("code") if isinstance(cat, dict) else "list"
finally:
    sys.stdout = _real
print(json.dumps(res, ensure_ascii=False, indent=1)[:1200])