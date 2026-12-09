import json, pathlib, statistics
ROOT = pathlib.Path(__file__).parent
D = json.loads((ROOT / "data/markets.json").read_text(encoding="utf-8"))
FX = D["meta"]["fx"]
rows, warn = [], []
for c in D["countries"]:
    fx = FX.get(c["currency"], 1)
    us = [m["price_local"] / fx for m in c["models"]]
    med = statistics.median(us)
    sales = [m["sales"] for m in c["models"] if m.get("sales")]
    used = sum(1 for m in c["models"] if m.get("price_basis") == "used")
    cn = c.get("cn") or {}
    it = c.get("intel") or {}
    rows.append((c["name_zh"], c["code"], len(c["models"]), round(med), round(min(us)), round(max(us)),
                 used, sum(sales) if sales else 0, len(c.get("news", [])), len(c.get("sources", [])),
                 cn.get("share"), it.get("tariff_pct")))
    if med < 1500 or med > 150000: warn.append(f"{c['code']} median ${med:,.0f} out of band")
    if len(c["models"]) < 5: warn.append(f"{c['code']} only {len(c['models'])} models")
    if len(c.get("news", [])) < 3: warn.append(f"{c['code']} only {len(c.get('news', []))} news")
    if not c.get("sources"): warn.append(f"{c['code']} no sources")
    names = [m["name"].lower() for m in c["models"]]
    if len(set(names)) != len(names): warn.append(f"{c['code']} duplicate model names")
    for m in c["models"]:
        u = m["price_local"] / fx
        if u < 400 or u > 300000: warn.append(f"{c['code']} {m['name']} ${u:,.0f} implausible")
        if m.get("sales") and m["sales"] > 1_500_000: warn.append(f"{c['code']} {m['name']} sales {m['sales']:,} implausible")
    if cn:
        s = cn.get("share")
        if s is None or s < 0 or s > 95: warn.append(f"{c['code']} cn share {s} odd")
        if cn.get("sales") and cn["sales"] > 3_000_000: warn.append(f"{c['code']} cn sales {cn['sales']} odd")
    if it.get("tariff_pct") is not None and not (0 <= it["tariff_pct"] <= 300):
        warn.append(f"{c['code']} tariff {it['tariff_pct']} odd")

print(f"{'market':<10}{'code':<5}{'n':>3}{'median':>10}{'min':>9}{'max':>10}{'used':>5}{'sales':>11}{'news':>5}{'cn%':>6}{'tariff':>8}")
for r in sorted(rows, key=lambda x: x[3]):
    print(f"{r[0]:<10}{r[1]:<5}{r[2]:>3}{r[3]:>10,}{r[4]:>9,}{r[5]:>10,}{r[6]:>5}{r[7]:>11,}{r[8]:>5}"
          f"{('' if r[10] is None else f'{r[10]:.1f}'):>6}{('' if r[11] is None else f'{r[11]:.0f}%'):>8}")
print("\nWARNINGS:" if warn else "\nno warnings")
for w in warn: print(" -", w)
cn_n = sum(1 for c in D["countries"] if c.get("cn"))
it_n = sum(1 for c in D["countries"] if c.get("intel") and c["intel"].get("tariff"))
LP = ROOT / "data/listings.json"
if LP.exists():
    LS = json.loads(LP.read_text(encoding="utf-8")).get("listings", [])
    bad = []
    for l in LS:
        if not l.get("price_local") or l["price_local"] <= 0: bad.append(f"{l.get('model')} {l.get('year')} price")
        if not (1990 <= int(l.get("year") or 0) <= 2027): bad.append(f"{l.get('model')} year {l.get('year')}")
        if not str(l.get("url","")).startswith("http"): bad.append(f"{l.get('model')} url")
        if l.get("currency") not in FX: bad.append(f"{l.get('model')} currency {l.get('currency')}")
    models = len({l.get("model_key") for l in LS})
    countries_l = len({l.get("code") for l in LS})
    print(f"\nlistings: {len(LS)} 条 · {models} 款车型 · {countries_l} 国")
    if bad:
        print("listings warnings:")
        for b in bad[:10]: print(" -", b)

BP = ROOT / "data/benchmarks.json"
if BP.exists():
    BS = json.loads(BP.read_text(encoding="utf-8")).get("benchmarks", [])
    badb = []
    for b in BS:
        if not b.get("price_local") or b["price_local"] <= 0: badb.append(f"{b.get('model')} {b.get('year')} price")
        if not (1990 <= int(b.get("year") or 0) <= 2027): badb.append(f"{b.get('model')} year")
        if not str(b.get("source","")).startswith("http"): badb.append(f"{b.get('model')} source")
    print(f"benchmarks: {len(BS)} 条 · {len({b.get('model_key') for b in BS})} 款 · {len({b.get('code') for b in BS})} 国")
    for x in badb[:5]: print(" -", x)

print(f"\ntotal {len(rows)} markets, {sum(r[2] for r in rows)} models, {sum(r[8] for r in rows)} news, "
      f"{cn_n} cn, {it_n} tariff, {len(D['meta']['intel']['factories'])} factories")
