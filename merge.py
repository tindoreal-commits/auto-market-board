"""Merge country packs -> data/markets.json (v2: + china brands + export intel)."""
import json, pathlib, re

ROOT = pathlib.Path(__file__).parent
FX = json.loads((ROOT / "data/fx.json").read_text(encoding="utf-8"))

CODES = {
    "GB": ("英国", "United Kingdom", "europe", "GBP"),
    "PL": ("波兰", "Poland", "europe", "PLN"),
    "HU": ("匈牙利", "Hungary", "europe", "HUF"),
    "RS": ("塞尔维亚", "Serbia", "europe", "EUR"),
    "DE": ("德国", "Germany", "europe", "EUR"),
    "FR": ("法国", "France", "europe", "EUR"),
    "IT": ("意大利", "Italy", "europe", "EUR"),
    "ES": ("西班牙", "Spain", "europe", "EUR"),
    "BE": ("比利时", "Belgium", "europe", "EUR"),
    "NL": ("荷兰", "Netherlands", "europe", "EUR"),
    "NO": ("挪威", "Norway", "europe", "NOK"),
    "US": ("美国", "United States", "na", "USD"),
    "CA": ("加拿大", "Canada", "na", "CAD"),
    "MX": ("墨西哥", "Mexico", "latam", "MXN"),
    "BR": ("巴西", "Brazil", "latam", "BRL"),
    "AR": ("阿根廷", "Argentina", "latam", "ARS"),
    "CL": ("智利", "Chile", "latam", "CLP"),
    "CO": ("哥伦比亚", "Colombia", "latam", "COP"),
    "AE": ("阿联酋", "United Arab Emirates", "mena", "AED"),
    "SA": ("沙特阿拉伯", "Saudi Arabia", "mena", "SAR"),
    "ZA": ("南非", "South Africa", "mena", "ZAR"),
    "EG": ("埃及", "Egypt", "mena", "EGP"),
    "MA": ("摩洛哥", "Morocco", "mena", "MAD"),
    "KE": ("肯尼亚", "Kenya", "mena", "KES"),
    "NG": ("尼日利亚", "Nigeria", "mena", "NGN"),
    "TR": ("土耳其", "Turkey", "mena", "TRY"),
    "IL": ("以色列", "Israel", "mena", "ILS"),
    "KW": ("科威特", "Kuwait", "mena", "KWD"),
    "QA": ("卡塔尔", "Qatar", "mena", "QAR"),
    "JO": ("约旦", "Jordan", "mena", "JOD"),
    "GH": ("加纳", "Ghana", "mena", "GHS"),
    "TZ": ("坦桑尼亚", "Tanzania", "mena", "TZS"),
    "CN": ("中国", "China", "apac", "CNY"),
    "JP": ("日本", "Japan", "apac", "JPY"),
    "KR": ("韩国", "South Korea", "apac", "KRW"),
    "TH": ("泰国", "Thailand", "apac", "THB"),
    "ID": ("印度尼西亚", "Indonesia", "apac", "IDR"),
    "MY": ("马来西亚", "Malaysia", "apac", "MYR"),
    "VN": ("越南", "Vietnam", "apac", "VND"),
    "AU": ("澳大利亚", "Australia", "oceania", "AUD"),
    "NZ": ("新西兰", "New Zealand", "oceania", "NZD"),
    "RU": ("俄罗斯", "Russia", "cis", "RUB"),
    "BY": ("白俄罗斯", "Belarus", "cis", "BYN"),
    "KZ": ("哈萨克斯坦", "Kazakhstan", "cis", "KZT"),
    "UZ": ("乌兹别克斯坦", "Uzbekistan", "cis", "UZS"),
    "KG": ("吉尔吉斯斯坦", "Kyrgyzstan", "cis", "KGS"),
    "TM": ("土库曼斯坦", "Turkmenistan", "cis", "TMT"),
    "GE": ("格鲁吉亚", "Georgia", "sasia", "GEL"),
    "AM": ("亚美尼亚", "Armenia", "sasia", "AMD"),
    "IR": ("伊朗", "Iran", "sasia", "IRR"),
    "PK": ("巴基斯坦", "Pakistan", "sasia", "PKR"),
}

ORDER = ["GB","DE","FR","IT","ES","BE","NL","NO","PL","HU","RS",
         "US","CA","MX","BR","AR","CL","CO",
         "AE","SA","TR","IL","KW","QA","JO","ZA","EG","MA","KE","NG","GH","TZ",
         "CN","JP","KR","TH","ID","MY","VN","AU","NZ",
         "RU","BY","KZ","UZ","KG","TM","GE","AM","IR","PK"]

TAG_RULES = [
    (r"政策|关税|法规|补贴|配额|税|准入|认证", "政策"),
    (r"新车|发布|换代|首发|上市", "新车"),
    (r"电动|EV|充电|新能源|电池|混动|插混", "电动化"),
    (r"产业|工厂|产能|投资|供应链|停产|裁员|组装|CKD", "产业"),
    (r"销量|价格|市场|行情|二手|库存|交付|份额|注册", "市场"),
]

def norm_tag(t):
    for pat, out in TAG_RULES:
        if re.search(pat, t or ""):
            return out
    return "市场"

def num(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).replace(",", "").strip()
    m = re.match(r"^([\d.]+)\s*(万|亿)?", s)
    if not m:
        return None
    x = float(m.group(1))
    if m.group(2) == "万": x *= 1e4
    if m.group(2) == "亿": x *= 1e8
    return x

TRADE = ("yallamotor","motory","hatla2ee","dubicars","carswitch","autotrader","webmotors","mercadolibre",
         "mercadolivre","cars.com","avito","kolesa","drom","auto.ru","olx","cheki","cars45","pakwheels",
         "bama","myauto","abw.by","otomoto","hasznaltauto","polovniautomobili","chileautos","contactcars",
         "seminuevos","mobiles","mobile.de","autoscout","subito","lacentrale","carwow","parkers","carsales",
         "trademe","carmax","craigslist","autohome","dongchedi","guazi")
BODY = ("smmt","naamsa","fenabrave","aivam","amda","anac","pama","autostat","desrosiers","vfacts","samar",
        "kba","ccfa","unrae","anfac","raivereniging","ofv","jada","kama","taia","gaikindo","maa","vama",
        "akab","kao","uzauto","jetro","mofcom","gov","odmd","caam")
MEDIA = ("news","gulfnews","drive","whatcar","pistonheads","quatrorodas","lanacion","clinic","semana",
         "medias24","okaz","masrawy","cars.co.za","topauto","autoblog","index.hu","autoreview","autonews",
         "autocar","caranddriver","motor1","insideevs","electrek","reuters","bloomberg","nikkei")

def guess_type(url):
    u = url.lower()
    if any(k in u for k in TRADE): return "交易"
    if any(k in u for k in BODY): return "机构"
    if any(k in u for k in MEDIA): return "媒体"
    return "来源"

def norm_sources(srcs):
    out = []
    for s in srcs or []:
        if isinstance(s, str) and s.startswith("http"):
            out.append({"name": re.sub(r"^https?://(www\.)?", "", s).split("/")[0], "url": s, "type": guess_type(s)})
        elif isinstance(s, dict) and s.get("url"):
            out.append({"name": s.get("name") or s["url"], "url": s["url"], "type": s.get("type", "")})
    return out

BRAND_MAP = {
    "byd": "比亚迪", "比亚迪": "比亚迪",
    "chery": "奇瑞", "奇瑞": "奇瑞",
    "geely": "吉利", "吉利": "吉利",
    "haval": "哈弗", "哈弗": "哈弗",
    "changan": "长安", "长安": "长安",
    "jetour": "捷途", "捷途": "捷途",
    "mg": "MG", "名爵": "MG",
    "leapmotor": "零跑", "零跑": "零跑",
    "xpeng": "小鹏", "小鹏": "小鹏",
    "jaecoo": "Jaecoo",
    "omoda": "欧萌达", "欧萌达": "欧萌达",
    "chery (omoda+jaecoo)": "奇瑞(欧萌达+Jaecoo)",
    "gwm": "长城", "长城": "长城",
    "belgee": "Belgee",
    "zeekr": "极氪",
    "hongqi": "红旗",
    "dongfeng": "东风",
    "gac aion": "埃安", "aion": "埃安",
    "gac": "广汽",
    "jetta": "捷达",
    "lynk & co": "领克",
}

def canon_brand(name):
    k = str(name or "").strip()
    return BRAND_MAP.get(k.lower(), BRAND_MAP.get(k, k))

def norm_cn(cn):
    if not isinstance(cn, dict):
        return None
    share = num(cn.get("share"))
    if share is None:
        return None
    brands = []
    for b in cn.get("brands", []) or []:
        if not b or not b.get("name"):
            continue
        brands.append({
            "name": canon_brand(b["name"]),
            "sales": num(b.get("sales")),
            "share": num(b.get("share")),
            "yoy": num(b.get("yoy")),
        })
    models = []
    for m in cn.get("models", []) or []:
        if not m or not m.get("model"):
            continue
        models.append({
            "brand": canon_brand(m.get("brand")),
            "model": str(m["model"]).strip(),
            "price_local": num(m.get("price_local")),
            "price_basis": m.get("price_basis") or "new",
        })
    return {
        "share": share, "sales": num(cn.get("sales")), "period": cn.get("period"),
        "yoy": num(cn.get("yoy")), "brands": brands, "models": models,
        "note": cn.get("note", ""), "source": cn.get("source", ""),
        "conf": (cn.get("conf") or "C").upper(),
    }

def norm_intel(it):
    if not isinstance(it, dict):
        return None
    tariff = it.get("tariff")
    pct = num(it.get("tariff_pct"))
    if pct is None and tariff:
        m = re.search(r"(\d+(?:\.\d+)?)\s*%", str(tariff))
        if m:
            pct = float(m.group(1))
    return {
        "tariff": tariff, "tariff_pct": pct,
        "ev_tariff": it.get("ev_tariff"), "non_tariff": it.get("non_tariff"),
        "tariff_note": it.get("tariff_note"),
        "import_new": num(it.get("import_new")), "import_used": num(it.get("import_used")),
        "import_period": it.get("import_period"),
        "conf": (it.get("conf") or "C").upper(),
        "source": it.get("source", ""),
    }

def main():
    packs = sorted((ROOT / "data/packs").glob("*.json"))
    acc, intel_meta = {}, {"factories": [], "alerts": [], "sources": []}
    for p in packs:
        obj = json.loads(p.read_text(encoding="utf-8"))
        if p.name == "intel.json":
            intel_meta["factories"] = obj.get("factories", [])
            intel_meta["alerts"] = obj.get("alerts", [])
            intel_meta["sources"] = obj.get("sources", [])
            continue
        for c in obj.get("countries", []):
            code = (c.get("code") or "").upper()
            if not code:
                continue
            a = acc.setdefault(code, {"code": code})
            for k in ("name_zh", "name_en", "currency", "market_note"):
                if c.get(k):
                    a[k] = c[k]
            if c.get("models"):
                a["models"] = c["models"] + (a.get("models") or [])
            if c.get("cn"):
                newcn, oldcn = c["cn"], a.get("cn")
                def _yr(x):
                    m = re.search(r"(20\d\d)", str((x or {}).get("period") or ""))
                    return int(m.group(1)) if m else 0
                if not oldcn or _yr(newcn) >= _yr(oldcn):
                    a["cn"] = newcn
            if c.get("intel"):
                a["intel"] = c["intel"]
            if c.get("news"):
                a["news"] = (a.get("news") or []) + c["news"]
            if c.get("sources"):
                a["sources"] = (a.get("sources") or []) + c["sources"]

    countries = []
    for code, c in acc.items():
        zh, en, region, cur = CODES.get(code, (c.get("name_zh"), c.get("name_en", ""), "sasia", "USD"))
        c["name_zh"] = (c.get("name_zh") or zh).strip()
        c["name_en"] = c.get("name_en") or en
        c["region"] = region
        pack_cur = (c.get("currency") or "").upper()
        c["currency"] = pack_cur if pack_cur in FX else cur
        if c["currency"] not in FX:
            print("!! missing fx", code, c["currency"]); continue
        c["fx"] = FX[c["currency"]]

        ms, seen_m = [], set()
        for m in c.get("models", []) or []:
            name = (m.get("name") or "").strip()
            pl = num(m.get("price_local"))
            if not name or not pl or pl <= 0 or name.lower() in seen_m:
                if name:
                    print(f"!! {code} {name} bad price {m.get('price_local')}")
                continue
            seen_m.add(name.lower())
            ms.append({
                "name": name, "name_zh": m.get("name_zh", ""),
                "segment": m.get("segment") or "乘用车", "price_local": pl,
                "price_basis": m.get("price_basis") or "new", "price_note": m.get("price_note", ""),
                "sales": num(m.get("sales")), "sales_period": m.get("sales_period"),
                "attention": num(m.get("attention")), "conf": (m.get("conf") or "C").upper(),
                "source": m.get("source", ""),
            })
        if ms:
            c["models"] = ms
        else:
            c.pop("models", None)

        ns, titles = [], set()
        for n in c.get("news", []) or []:
            t = (n.get("title") or "").strip()
            if not t or t in titles:
                continue
            titles.add(t)
            n["tag"] = norm_tag((n.get("tag") or "") + " " + t + " " + (n.get("summary") or ""))
            ns.append(n)
        c["news"] = sorted(ns, key=lambda x: x.get("date") or "", reverse=True)
        c["sources"] = norm_sources(c.get("sources"))
        c["cn"] = norm_cn(c.get("cn"))
        c["intel"] = norm_intel(c.get("intel"))
        if not c.get("models") and not c.get("cn"):
            continue
        countries.append(c)

    # attach intel from separate pack
    intel_pack = ROOT / "data/packs/intel.json"
    if intel_pack.exists():
        ip = json.loads(intel_pack.read_text(encoding="utf-8"))
        intel_meta["factories"] = ip.get("factories", [])
        intel_meta["alerts"] = ip.get("alerts", [])
        intel_meta["sources"] = ip.get("sources", [])
        by_code = {i.get("code"): i for i in ip.get("countries", []) if i.get("code")}
        for c in countries:
            if c["code"] in by_code and not c.get("intel"):
                c["intel"] = norm_intel(by_code[c["code"]].get("intel") or by_code[c["code"]])

    # factories pack overrides plugin seed
    fac_pack = ROOT / "data/packs/factories.json"
    if fac_pack.exists():
        fp = json.loads(fac_pack.read_text(encoding="utf-8"))
        if fp.get("factories"):
            intel_meta["factories"] = fp["factories"]

    # fallback: intel seed from plugin (factories + import structure)
    seed = ROOT / "data/intel_seed.json"
    sd = {}
    if seed.exists():
        sd = json.loads(seed.read_text(encoding="utf-8"))
    if not intel_meta["factories"] and sd:
        intel_meta["factories"] = sd.get("iSeedFactories", [])
    if not intel_meta["alerts"] and sd:
        intel_meta["alerts"] = sd.get("iSeedAlerts", [])

    # fill import structure from intel seed where missing
    stats = {x["code"]: x for x in sd.get("iSeedMarketStats", {}).get("countries", [])} if sd else {}
    for c in countries:
        st = stats.get(c["code"])
        if not st:
            continue
        if not c.get("intel"):
            c["intel"] = norm_intel({
                "tariff": None, "import_new": st["imports"]["new"], "import_used": st["imports"]["used"],
                "import_period": sd.get("iSeedMarketStats", {}).get("asOf"),
                "conf": "C", "source": "auto-export-intel seed",
            })
        else:
            it = c["intel"]
            if it.get("import_new") is None and st.get("imports"):
                it["import_new"] = st["imports"].get("new")
                it["import_used"] = st["imports"].get("used")
                it["import_period"] = sd.get("iSeedMarketStats", {}).get("asOf")

    countries.sort(key=lambda c: ORDER.index(c["code"]) if c["code"] in ORDER else 99)

    data = {
        "meta": {
            "snapshot": __import__("datetime").date.today().isoformat(),
            "fxDate": __import__("datetime").date.today().isoformat(),
            "source": "exchangerate-api.com",
            "fx": FX,
            "intel": {
                "asOf": "2026-12-03",
                "note": "关税/准入为公开税则整理；进口结构与政策预警部分来自汽车出口情报台快照",
                "factories": intel_meta["factories"],
                "alerts": intel_meta["alerts"],
                "sources": intel_meta["sources"],
            },
        },
        "countries": countries,
    }
    (ROOT / "data/markets.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"merged {len(countries)} countries, {sum(len(c.get('models', [])) for c in countries)} models, "
          f"{sum(len(c.get('news', [])) for c in countries)} news, "
          f"{sum(1 for c in countries if c.get('cn'))} cn, {sum(1 for c in countries if c.get('intel'))} intel, "
          f"{len(intel_meta['factories'])} factories")

if __name__ == "__main__":
    main()
