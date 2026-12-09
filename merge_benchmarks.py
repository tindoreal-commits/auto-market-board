"""Merge benchmark packs -> data/benchmarks.json (dedupe by code+model+year+basis)."""
import json, pathlib, re

ROOT = pathlib.Path(__file__).parent
PACKS = ROOT / "data/benchmark_packs"
OUT = ROOT / "data/benchmarks.json"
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

def main():
    seen, out = set(), []
    for p in sorted(PACKS.glob("*.json")):
        obj = json.loads(p.read_text(encoding="utf-8-sig"))
        for b in obj.get("benchmarks", []):
            price, year = num(b.get("price_local")), num(b.get("year"))
            cur = (b.get("currency") or "").upper()
            mk = b.get("model_key") or key(b.get("model"))
            if not price or not year or cur not in FX or not mk:
                continue
            k = (b.get("code"), mk, int(year), str(b.get("basis") or ""))
            if k in seen:
                continue
            seen.add(k)
            out.append({
                "code": (b.get("code") or "").upper(), "country": b.get("country", ""),
                "model": b.get("model", ""), "model_key": mk, "year": int(year),
                "price_local": price, "currency": cur, "basis": b.get("basis", ""),
                "source": b.get("source", ""), "date": b.get("date", ""), "note": b.get("note", ""),
            })
    out.sort(key=lambda x: (x["model_key"], x["code"], -x["year"]))
    OUT.write_text(json.dumps({"benchmarks": out, "meta": {"count": len(out)}}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"merged {len(out)} benchmarks 路 {len({b['model_key'] for b in out})} models 路 {len({b['code'] for b in out})} countries")

if __name__ == "__main__":
    main()

