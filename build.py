import json, pathlib

ROOT = pathlib.Path(__file__).parent
tpl = (ROOT / "src/template.html").read_text(encoding="utf-8-sig")
css = (ROOT / "src/styles.css").read_text(encoding="utf-8-sig")
js = (ROOT / "src/app.js").read_text(encoding="utf-8-sig")
data = json.loads((ROOT / "data/markets.json").read_text(encoding="utf-8-sig"))

for fname, key in (("listings.json", "listings"), ("marketplaces.json", "marketplaces"), ("benchmarks.json", "benchmarks")):
    fp = ROOT / "data" / fname
    if fp.exists():
        obj = json.loads(fp.read_text(encoding="utf-8-sig"))
        data[key] = obj.get(key) if isinstance(obj, dict) else obj

payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))

out = tpl.replace("/*__CSS__*/", css)
out = out.replace("/*__DATA__*/ null", payload)
out = out.replace("/*__JS__*/", js)

target = ROOT / "全球车市看板.html"
target.write_text(out, encoding="utf-8")

print(f"built {target.name}: {len(out)/1024:.1f} KB | countries={len(data['countries'])} "
      f"| models={sum(len(c.get('models',[])) for c in data['countries'])} "
      f"| news={sum(len(c.get('news',[])) for c in data['countries'])} "
      f"| listings={len(data.get('listings') or [])} | benchmarks={len(data.get('benchmarks') or [])}")
