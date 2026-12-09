---
name: auto-market-board
description: 生成并刷新「全球车市看板」——51 国车型价格与销量、中国品牌海外份额、出口情报、资讯流的单文件离线 HTML + 8 表 Excel。用于出板、加国家/车型、补真实车源、查某款车在某国的价格与车源，或按日刷新汇率与资讯。
---

# 全球车市看板（Auto Market Board）

把「各国车市价格 × 销量 × 中国品牌份额 × 出口政策 × 资讯」压进**一个可离线打开的单文件 HTML**，另出一份 8 个工作表的 Excel。纯 Python 标准库构建，无服务器、无 CDN、无外部字体。

## 产出物

| 文件 | 内容 |
|---|---|
| `全球车市看板.html` | 7 个视图：市场总览 / 车型价格 / 车型查价 / 中国品牌 / 出口情报 / 资讯流 / 口径与信源 |
| `全球车市数据表.xlsx` | 市场总览、车型明细、中国品牌、出口情报、海外工厂、汽车资讯、车源明细、车型比价 |
| `data/history/YYYY-MM-DD-report.md` | 每次刷新的差异报告（新增/消失/价格变动） |

## 快速开始

```bash
python update.py        # 刷新汇率 → 重建 markets.json → 对比快照 → 出 HTML + XLSX + 报告
```

只重建不联网：

```bash
python build.py         # 用现有 data/ 生成 HTML
python export_xlsx.py   # 生成 Excel（需要 openpyxl）
python qa.py            # 数据体检：价格异常、新闻过少的国家、车源/基准计数
```

## 文件结构

```
src/template.html   页面骨架（7 个 view + 路由容器）
src/styles.css      设计系统（暗色、等宽数字、响应式断点 1180/860/700）
src/app.js          全部渲染逻辑：总览、价格、查价、中国品牌、情报、资讯、口径
data/markets.json   构建产物：51 国 × 308 车型 + 份额 + 关税 + 资讯
data/packs/*.json   区域原始包（按地区分文件，news 与 models 在这里维护）
data/listings.json  真实在售车源（逐条 URL + 价格 + 里程 + 日期）
data/benchmark*.json 行情基准（媒体/平台披露的中位价，无单条车源的市场用）
data/fx.json        汇率（USD 基准），update.py 每日刷新
merge.py            区域包 → markets.json（去重、品牌归并、中国品牌分期）
merge_listings.py   listing_packs → listings.json（按 URL 去重、车型 key 归一）
merge_benchmarks.py benchmark_packs → benchmarks.json
build.py            模板 + CSS + JS + 数据 → 单文件 HTML
```

## 怎么扩

**加一个国家**：在 `data/packs/<region>.json` 的 `countries` 里补一条（`code`、`name_zh`、`currency`、`models[]`、`news[]`），跑 `python merge.py && python build.py`。`models[]` 每条至少要有 `name` / `price_local` / `price_basis`（`new` 或 `used`）/ `conf`（A/B/C）。

**加真实车源**：把采集结果写成 `data/listing_packs/<name>.json`：

```json
{"listings":[{"country":"德国","code":"DE","model":"Toyota Corolla","model_key":"toyota corolla",
 "year":2021,"title":"...","mileage_km":91499,"price_local":13990,"currency":"EUR",
 "platform":"AutoScout24","url":"https://...","date":"2026-12-09"}]}
```

然后 `python merge_listings.py && python build.py`。按 URL 去重，同款车重复采集不会翻倍。

**加行情基准**（拿不到单条车源的市场）：写 `data/benchmark_packs/<name>.json`，字段同上但用 `basis` 说明口径（KBB 估价 / Encar 挂牌中位 / カーセンサー 相场 …），跑 `python merge_benchmarks.py`。

**加资讯**：直接往 `data/packs/*.json` 对应国家的 `news[]` 追加 `{title, source, date, url, tag, summary}`，跑 `python merge.py && python build.py`。标题或 URL 重复会被跳过。

## 硬性口径

- **不编造数字**。每条车源必须有可打开的详情页 URL；每条基准必须有 `source`。
- **抽样不是全量**。车源数就是样本数，表格里逐国标出；不要把它说成该国库存。
- **基准与车源分开统计**。带 `bm` 的行在表里标「基准」，样本列写「1 基准」，不与在售车源混算中位价。
- **汇率异常的市场**（IR、TM 等自由汇率/双轨汇率）不进入跨国价差，避免口径污染。
- **置信度**：A 官方/协会、B 媒体、C 平台/估算，`conf` 字段必须如实。

## 每日刷新

`update.py` 做四件事：拉 USD 汇率 → 重建 markets.json → 与上一份 `data/history/*.json` 对比 → 重建 HTML/XLSX 并写报告。汇率接口失败会保留上一份 `fx.json` 继续跑，报告里会注明。

定时刷新用系统计划任务，或在 GitHub 仓库里启用 `.github/workflows/daily.yml`（默认 19:30 Asia/Shanghai）。

## 校验

```bash
python qa.py
```

输出每个市场的价格区间、样本量、资讯条数，并列出告警（价格缺失、新闻过少的国家、车源/基准计数）。告警不阻断构建——数据缺口要看，但不要为了让告警消失而删数据。
