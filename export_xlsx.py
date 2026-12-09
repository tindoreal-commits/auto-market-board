import json, pathlib
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

ROOT = pathlib.Path(__file__).parent
D = json.loads((ROOT / "data/markets.json").read_text(encoding="utf-8"))
REG = {"europe":"欧洲","na":"北美","latam":"拉丁美洲","mena":"中东与非洲","apac":"亚太",
       "oceania":"大洋洲","cis":"独联体","sasia":"南亚与高加索"}

INK = "11161A"; LINE = "D8D4CB"; HEAD = "E9B44C"
thin = Side(style="thin", color="D9D5CC")
BORDER = Border(bottom=thin)
HDR_FILL = PatternFill("solid", fgColor=INK)
HDR_FONT = Font(name="Consolas", size=9, bold=True, color="E9B44C")
BODY = Font(name="Microsoft YaHei", size=10, color="1A1A1A")
MONO = Font(name="Consolas", size=10, color="1A1A1A")

def finish(ws, widths, ncol):
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.border = BORDER
            cell.alignment = Alignment(vertical="center")
    for c in range(1, ncol + 1):
        cell = ws.cell(row=1, column=c)
        cell.fill = HDR_FILL; cell.font = HDR_FONT
        cell.alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[1].height = 24
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(ncol)}{ws.max_row}"

def med(vals):
    a = sorted([v for v in vals if v])
    if not a: return None
    n = len(a)
    return a[n//2] if n % 2 else (a[n//2-1] + a[n//2]) / 2

wb = Workbook()

# ---- 1 market overview
ws = wb.active; ws.title = "市场总览"
cols = ["国家/地区","代码","区域","货币","1 USD =","车型数","中位价 USD","样本销量合计","销量口径","中国品牌份额%","关税","市场备注"]
ws.append(cols)
for c in D["countries"]:
    fx = D["meta"]["fx"].get(c["currency"], 1)
    medv = med([m["price_local"] / fx for m in c.get("models", []) if m.get("price_local")])
    sales = [m["sales"] for m in c.get("models", []) if m.get("sales")]
    per = sorted({m.get("sales_period") for m in c.get("models", []) if m.get("sales_period")})
    cn = c.get("cn") or {}
    it = c.get("intel") or {}
    ws.append([c["name_zh"], c["code"], REG.get(c["region"], c["region"]), c["currency"], fx,
               len(c.get("models", [])), round(medv) if medv else None, sum(sales) if sales else None,
               " / ".join(per) if per else "—",
               cn.get("share"), it.get("tariff") or None, c.get("market_note","")])
for r in range(2, ws.max_row + 1):
    ws.cell(row=r, column=5).number_format = '#,##0.0000'
    ws.cell(row=r, column=7).number_format = '"$"#,##0'
    ws.cell(row=r, column=8).number_format = '#,##0'
    ws.cell(row=r, column=10).number_format = '0.0'
finish(ws, [16, 7, 13, 7, 12, 8, 12, 14, 12, 12, 16, 66], len(cols))

# ---- 2 models
ws = wb.create_sheet("车型明细")
cols = ["国家","代码","车型","中文名","细分市场","当地挂价","货币","折合美元","价格口径","价格备注","销量(台)","统计期","在售车源","置信度","来源"]
ws.append(cols)
for c in D["countries"]:
    fx = D["meta"]["fx"].get(c["currency"], 1)
    for m in c.get("models", []):
        usd = m["price_local"] / fx if m.get("price_local") else None
        ws.append([c["name_zh"], c["code"], m["name"], m.get("name_zh",""), m.get("segment",""),
                   m.get("price_local"), c["currency"], round(usd) if usd else None,
                   "二手" if m.get("price_basis") == "used" else "新车", m.get("price_note",""),
                   m.get("sales"), m.get("sales_period","—"), m.get("attention"), m.get("conf",""),
                   m.get("source","")])
for r in range(2, ws.max_row + 1):
    for col in (6, 11, 13):
        ws.cell(row=r, column=col).number_format = '#,##0'
    ws.cell(row=r, column=8).number_format = '"$"#,##0'
finish(ws, [12, 7, 26, 20, 12, 14, 7, 12, 9, 26, 11, 10, 10, 7, 52], len(cols))

# ---- 3 china brands
ws = wb.create_sheet("中国品牌")
cols = ["国家","代码","区域","中国份额%","销量(台)","统计期","同比%","头部品牌(份额%)","代表车型","当地价","货币","备注","置信度","来源"]
ws.append(cols)
for c in D["countries"]:
    cn = c.get("cn")
    if not cn: continue
    brands = " / ".join(f"{b['name']}{(' ' + str(round(b['share'],1)) + '%') if b.get('share') is not None else ''}" for b in cn.get("brands", [])[:5])
    mdl = (cn.get("models") or [{}])[0]
    ws.append([c["name_zh"], c["code"], REG.get(c["region"], c["region"]), cn.get("share"), cn.get("sales"),
               cn.get("period",""), cn.get("yoy"), brands, mdl.get("model",""),
               mdl.get("price_local"), c["currency"], cn.get("note",""), cn.get("conf",""), cn.get("source","")])
for r in range(2, ws.max_row + 1):
    ws.cell(row=r, column=4).number_format = '0.0'
    ws.cell(row=r, column=5).number_format = '#,##0'
    ws.cell(row=r, column=7).number_format = '+0.0;-0.0'
    ws.cell(row=r, column=10).number_format = '#,##0'
finish(ws, [12, 7, 12, 11, 12, 10, 9, 40, 22, 13, 7, 40, 7, 46], len(cols))

# ---- 4 export intel
ws = wb.create_sheet("出口情报")
cols = ["国家","代码","区域","燃油车关税","电动车附加","非关税壁垒","进口新车","进口二手","进口口径","中国份额%","本地工厂","置信度","来源"]
ws.append(cols)
for c in D["countries"]:
    it = c.get("intel")
    if not it: continue
    facs = [f for f in (D["meta"].get("intel", {}).get("factories") or [])
            if f.get("country") == c["name_zh"]]
    fab = " / ".join(f"{f.get('brand') or f.get('oem')} {f.get('city','')}" for f in facs[:2])
    ws.append([c["name_zh"], c["code"], REG.get(c["region"], c["region"]), it.get("tariff"),
               it.get("ev_tariff"), it.get("non_tariff"), it.get("import_new"), it.get("import_used"),
               it.get("import_period",""), (c.get("cn") or {}).get("share"), fab,
               it.get("conf",""), it.get("source","")])
for r in range(2, ws.max_row + 1):
    for col in (7, 8):
        ws.cell(row=r, column=col).number_format = '#,##0'
    ws.cell(row=r, column=10).number_format = '0.0'
finish(ws, [13, 7, 12, 16, 20, 36, 12, 12, 10, 11, 30, 7, 46], len(cols))

# ---- 5 factories
ws = wb.create_sheet("海外工厂")
cols = ["车企","品牌","国家","城市","类型","状态","年产能","SOP","产品","备注","来源"]
ws.append(cols)
for f in (D["meta"].get("intel", {}).get("factories") or []):
    ws.append([f.get("oem",""), f.get("brand",""), f.get("country",""), f.get("city",""), f.get("type","整车"),
               f.get("status",""), f.get("capacity"), f.get("sop",""), f.get("products",""),
               f.get("note",""), f.get("source","")])
for r in range(2, ws.max_row + 1):
    ws.cell(row=r, column=7).number_format = '#,##0'
finish(ws, [12, 10, 14, 12, 9, 10, 10, 10, 30, 46, 44], len(cols))

# ---- 6 news
ws = wb.create_sheet("汽车资讯")
cols = ["国家","代码","日期","标题","来源","类型","摘要","链接"]
ws.append(cols)
news = []
for c in D["countries"]:
    for n in c.get("news", []):
        news.append([c["name_zh"], c["code"], n.get("date",""), n.get("title",""), n.get("source",""),
                     n.get("tag",""), n.get("summary",""), n.get("url","")])
news.sort(key=lambda x: x[2], reverse=True)
for n in news:
    ws.append(n)
finish(ws, [12, 7, 11, 56, 22, 9, 50, 60], len(cols))

# ---- 7 listings
LP = ROOT / "data/listings.json"
LIST = json.loads(LP.read_text(encoding="utf-8")).get("listings", []) if LP.exists() else []
ws = wb.create_sheet("车源明细")
cols = ["国家","代码","车型","年款","标题","里程(km)","价格","货币","折合美元","平台","链接","抓取日期"]
ws.append(cols)
for l in LIST:
    fx = D["meta"]["fx"].get(l.get("currency"), 1)
    ws.append([l.get("country",""), l.get("code",""), l.get("model",""), l.get("year"),
               l.get("title",""), l.get("mileage_km"), l.get("price_local"), l.get("currency",""),
               round(l["price_local"] / fx) if l.get("price_local") else None,
               l.get("platform",""), l.get("url",""), l.get("date","")])
for r in range(2, ws.max_row + 1):
    ws.cell(row=r, column=6).number_format = '#,##0'
    ws.cell(row=r, column=7).number_format = '#,##0'
    ws.cell(row=r, column=9).number_format = '"$"#,##0'
finish(ws, [12, 7, 22, 7, 46, 12, 13, 7, 12, 14, 54, 11], len(cols))

# ---- 8 model x year x country aggregate
ws = wb.create_sheet("车型比价")
cols = ["车型","年款","国家","代码","中位价","货币","中位价USD","最低USD","最高USD","样本数","示例链接"]
ws.append(cols)
agg = {}
for l in LIST:
    k = (l.get("model",""), l.get("year"), l.get("code"))
    agg.setdefault(k, []).append(l)
rows = []
for (model, year, code), arr in agg.items():
    fx = D["meta"]["fx"].get(arr[0].get("currency"), 1)
    usd = sorted([a["price_local"] / fx for a in arr if a.get("price_local")])
    med = usd[len(usd)//2] if usd else None
    rows.append([model, year, arr[0].get("country",""), code, round(med * fx) if med else None,
                 arr[0].get("currency",""), round(med) if med else None,
                 round(usd[0]) if usd else None, round(usd[-1]) if usd else None,
                 len(arr), arr[0].get("url","")])
rows.sort(key=lambda x: (x[0], -int(x[1] or 0), x[6] or 0))
for r in rows:
    ws.append(r)
for r in range(2, ws.max_row + 1):
    for c in (5, 7, 8, 9):
        ws.cell(row=r, column=c).number_format = '#,##0'
finish(ws, [22, 7, 12, 7, 12, 6, 12, 11, 11, 7, 54], len(cols))

out = ROOT / "全球车市数据表.xlsx"
wb.save(out)
print("saved", out, "| sheets:", wb.sheetnames)
