"""Daily refresh: FX -> merge -> diff -> build -> xlsx -> report.

Usage:
  python update.py            # full daily run
  python update.py --fx-only  # just refresh exchange rates
"""
import json, pathlib, datetime, shutil, sys, urllib.request

ROOT = pathlib.Path(__file__).parent
DATA = ROOT / "data"
HIST = DATA / "history"
FX_URL = "https://open.er-api.com/v6/latest/USD"
CUR = ["USD","GBP","EUR","PLN","HUF","EUR","NOK","CAD","MXN","BRL","ARS","CLP","COP",
       "AED","SAR","TRY","ILS","KWD","QAR","JOD","ZAR","EGP","MAD","KES","NGN","GHS","TZS",
       "CNY","JPY","KRW","THB","IDR","MYR","VND","AUD","NZD",
       "RUB","BYN","KZT","UZS","KGS","TMT","GEL","AMD","IRR","PKR","RSD"]

def today():
    return datetime.datetime.now().strftime("%Y-%m-%d")

def fetch_fx():
    req = urllib.request.Request(FX_URL, headers={"User-Agent": "auto-market-board/2.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        j = json.loads(r.read().decode("utf-8"))
    if j.get("result") != "success":
        raise SystemExit("FX fetch failed: " + str(j)[:200])
    rates = j["rates"]
    old = json.loads((DATA / "fx.json").read_text(encoding="utf-8"))
    out = {}
    for c in CUR:
        if c in rates:
            out[c] = rates[c]
        elif c in old:
            out[c] = old[c]
    out["USD"] = 1.0
    (DATA / "fx.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"fx updated {j.get('time_last_update_utc','')} · {len(out)} currencies")
    return out

def load(p):
    try:
        return json.loads(pathlib.Path(p).read_text(encoding="utf-8"))
    except Exception:
        return None

def diff(prev, cur):
    lines = []
    if not prev:
        lines.append("首次快照，无对比基线。")
        return lines
    pc = {c["code"]: c for c in prev.get("countries", [])}
    cc = {c["code"]: c for c in cur.get("countries", [])}
    lines.append(f"市场 {len(pc)} → {len(cc)} · 车型 {sum(len(c.get('models',[])) for c in prev.get('countries',[]))} → {sum(len(c.get('models',[])) for c in cur.get('countries',[]))}")
    pn = sum(len(c.get("news", [])) for c in prev.get("countries", []))
    cn = sum(len(c.get("news", [])) for c in cur.get("countries", []))
    lines.append(f"资讯 {pn} → {cn}")

    # new news
    old_titles = {n.get("title") for c in prev.get("countries", []) for n in c.get("news", [])}
    new_items = [(c["name_zh"], n.get("title"), n.get("date")) for c in cur.get("countries", [])
                 for n in c.get("news", []) if n.get("title") not in old_titles]
    if new_items:
        lines.append(f"\n### 新增资讯 {len(new_items)} 条")
        for m, t, d in new_items[:20]:
            lines.append(f"- {d} [{m}] {t}")
        if len(new_items) > 20:
            lines.append(f"- …另有 {len(new_items)-20} 条")

    # price moves
    moves = []
    for code, c in cc.items():
        p = pc.get(code)
        if not p:
            continue
        pm = {m["name"]: m["price_local"] for m in p.get("models", []) if m.get("price_local")}
        for m in c.get("models", []):
            old = pm.get(m["name"])
            new = m.get("price_local")
            if old and new and abs(new - old) / old > 0.02:
                moves.append((c["name_zh"], m["name"], old, new, (new - old) / old * 100))
    if moves:
        lines.append(f"\n### 挂价变动 >2% · {len(moves)} 项")
        for m, name, o, n, p in moves[:20]:
            lines.append(f"- {m} {name}: {o:,.0f} → {n:,.0f} ({p:+.1f}%)")

    # cn share moves
    sm = []
    for code, c in cc.items():
        p = pc.get(code)
        if not p:
            continue
        a = (p.get("cn") or {}).get("share")
        b = (c.get("cn") or {}).get("share")
        if a is not None and b is not None and abs(b - a) >= 0.5:
            sm.append((c["name_zh"], a, b))
    if sm:
        lines.append(f"\n### 中国品牌份额变动 ≥0.5pp · {len(sm)} 项")
        for m, a, b in sm[:15]:
            lines.append(f"- {m}: {a:.1f}% → {b:.1f}%")

    # tariff moves
    tm = []
    for code, c in cc.items():
        p = pc.get(code)
        if not p:
            continue
        a = (p.get("intel") or {}).get("tariff")
        b = (c.get("intel") or {}).get("tariff")
        if a != b and (a or b):
            tm.append((c["name_zh"], a, b))
    if tm:
        lines.append(f"\n### 关税/准入口径变动 · {len(tm)} 项")
        for m, a, b in tm:
            lines.append(f"- {m}: {a} → {b}")
    return lines

def export_xlsx():
    import subprocess
    try:
        import openpyxl  # noqa: F401
        subprocess.run([sys.executable, "export_xlsx.py"], cwd=ROOT, check=True)
        return
    except ImportError:
        pass
    bundled = pathlib.Path(r"C:\Users\86151\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe")
    if bundled.exists():
        subprocess.run([str(bundled), "export_xlsx.py"], cwd=ROOT, check=True)
    else:
        print("!! openpyxl 不可用，跳过 xlsx 导出")

def main():
    HIST.mkdir(parents=True, exist_ok=True)
    d = today()
    cur_path = DATA / "markets.json"
    prev = load(cur_path)

    if "--fx-only" in sys.argv:
        fetch_fx()
        return

    if prev and not (HIST / f"{d}.json").exists():
        shutil.copyfile(cur_path, HIST / f"{d}.json")
        print(f"archived {d}.json")

    fetch_fx()

    import subprocess
    subprocess.run([sys.executable, "merge.py"], cwd=ROOT, check=True)
    new = load(cur_path)

    # previous archive (before today)
    olds = sorted(p.name for p in HIST.glob("*.json") if p.name != f"{d}.json")
    prev_snap = load(HIST / olds[-1]) if olds else None
    lines = diff(prev_snap, new)

    subprocess.run([sys.executable, "build.py"], cwd=ROOT, check=True)
    export_xlsx()

    report = "\n".join(lines)
    (HIST / f"{d}-report.md").write_text(f"# 更新报告 {d}\n\n{report}\n", encoding="utf-8")
    print("\n" + report)

if __name__ == "__main__":
    main()
