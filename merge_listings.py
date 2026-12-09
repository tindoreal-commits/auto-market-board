"""Merge listing packs -> data/listings.json (dedupe by URL, normalize)."""
import json, pathlib, re

ROOT = pathlib.Path(__file__).parent
PACKS = ROOT / "data/listing_packs"
OUT = ROOT / "data/listings.json"
FX = json.loads((ROOT / "data/fx.json").read_text(encoding="utf-8-sig"))

def num(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = re.sub(r"[^\d.]", "", str(v))
    try:
        return float(s) if s else None
    except ValueError:
        return None

def key(s):
    return re.sub(r"[^a-z0-9]+", " ", str(s or "").lower()).strip()

# canonical model keys: brands spelled out, trim levels removed
ALIASES = {
    "vw golf": "volkswagen golf", "vw passat": "volkswagen passat",
    "vw polo": "volkswagen polo", "vw tiguan": "volkswagen tiguan",
    "vw t roc": "volkswagen t roc", "vw id 3": "volkswagen id 3",
    "mersedes benz c class": "mercedes benz c class",
    "mercedes c class": "mercedes benz c class",
    "mercedes benz c class": "mercedes benz c class",
    "benz c class": "mercedes benz c class",
    "merc c class": "mercedes benz c class",
    "bmw 3": "bmw 3 series", "bmw 3er": "bmw 3 series", "bmw 320": "bmw 3 series",
    "bmw 330": "bmw 3 series", "bmw 3er touring": "bmw 3 series",
    "toyota land cruiser prado": "toyota land cruiser prado",
    "land cruiser prado": "toyota land cruiser prado",
    "toyota prado": "toyota land cruiser prado",
    "tesla model y": "tesla model y",
    "byd atto3": "byd atto 3", "byd atto 3": "byd atto 3",
    "skoda octavia": "skoda octavia",
    "kia sportage": "kia sportage",
    "hyundai tucson": "hyundai tucson",
    "toyota rav 4": "toyota rav4", "toyota rav4": "toyota rav4",
    "honda accord": "honda accord",
    "suzuki swift": "suzuki swift",
    "peugeot 208": "peugeot 208",
    "dacia duster": "dacia duster",
    "ford ranger": "ford ranger",
}

def canon_model(raw, given=""):
    k = key(given) or key(raw)
    k = ALIASES.get(k, k)
    # strip trailing trim / body words that sometimes leak into keys
    for suf in (" touring", " avant", " variant", " limousine", " combi", " sedan", " hatchback"):
        if k.endswith(suf) and len(k.split()) > 2:
            k2 = k[: -len(suf)]
            if k2 in ALIASES:
                k = ALIASES[k2]
    return k

def main():
    seen, out = set(), []
    for p in sorted(PACKS.glob("*.json")):
        obj = json.loads(p.read_text(encoding="utf-8-sig"))
        for l in obj.get("listings", []):
            url = str(l.get("url") or "").strip()
            if not url.startswith("http") or url in seen:
                continue
            price = num(l.get("price_local"))
            year = num(l.get("year"))
            if not price or not year or year < 2015 or year > 2025:
                continue
            cur = (l.get("currency") or "").upper()
            if cur not in FX:
                print("!! bad currency", l.get("model"), cur)
                continue
            seen.add(url)
            out.append({
                "country": l.get("country", ""), "code": (l.get("code") or "").upper(),
                "model": l.get("model", ""), "model_key": canon_model(l.get("model"), l.get("model_key")),
                "year": int(year), "title": l.get("title", ""),
                "mileage_km": num(l.get("mileage_km")),
                "price_local": price, "currency": cur,
                "platform": l.get("platform", ""), "url": url,
                "date": l.get("date", ""),
            })
    order = {"toyota corolla": 0, "toyota hilux": 1, "volkswagen golf": 2,
             "honda civic": 3, "toyota rav4": 4, "tesla model 3": 5}
    out.sort(key=lambda x: (order.get(x["model_key"], 9), x["code"], -x["year"], x["price_local"]))
    OUT.write_text(json.dumps({"listings": out, "meta": {"count": len(out)}}, ensure_ascii=False, indent=1), encoding="utf-8")
    models = len({x["model_key"] for x in out})
    countries = len({x["code"] for x in out})
    print(f"merged {len(out)} listings 路 {models} models 路 {countries} countries")

if __name__ == "__main__":
    main()

