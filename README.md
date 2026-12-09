# 全球车市看板 · Auto Market Board

[![daily-update](https://github.com/tindoreal-commits/auto-market-board/actions/workflows/daily.yml/badge.svg)](https://github.com/tindoreal-commits/auto-market-board/actions/workflows/daily.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

51 个国家的车型价格与销量、中国品牌海外份额、出口关税与工厂情报、逐条真实车源，压进**一个可离线打开的单文件 HTML**，外加一份 8 表 Excel。

仓库：**https://github.com/tindoreal-commits/auto-market-board**

![车型查价](docs/lookup.png)

## 它能回答什么

- 同一款车在 10 个国家卖多少钱，差价多少倍（例：Hilux 2021 智利 $14,586 ↔ 俄罗斯 $66,033，4.5 倍）
- 中国品牌在 45 个市场的份额、增速、当地关税
- 某国某年款的具体在售车源：配置、里程、本币价、美元价、原文链接
- 拿不到单条车源的市场（美/加/日/韩/海湾/英国）用平台披露的行情基准兜底，单独标注

## 安装（作为 DSH Skill）

```bash
git clone https://github.com/tindoreal-commits/auto-market-board.git ~/.dsh/skills/auto-market-board
```

或直接下载 HTML 看板：`全球车市看板.html`（克隆后双击即开，无网络请求）。

之后在会话里说「刷新车市看板」「查一下 Corolla 在智利的价格」，skill 会被按需加载。

不装 skill 也能用——它就是一个 Python 项目：

```bash
python update.py      # 刷新汇率 + 重建 HTML/Excel + 差异报告
python build.py       # 只重建 HTML
python qa.py          # 数据体检
```

依赖：Python 3.9+；Excel 导出需要 `openpyxl`（`pip install -r requirements.txt`）。HTML 构建零依赖。

## 产物

| 文件 | 说明 |
|---|---|
| `全球车市看板.html` | 单文件，双击即开，无网络请求 |
| `全球车市数据表.xlsx` | 市场总览 / 车型明细 / 中国品牌 / 出口情报 / 海外工厂 / 汽车资讯 / 车源明细 / 车型比价 |
| `data/history/*.json` | 每日快照，用于 diff |

![单国车源](docs/country.png)

## 数据来源与边界

- 价格与销量来自各国协会、官方统计、厂商指导价与主流平台，`conf` 分 A/B/C 三级
- 车源是**抽样**，不是全量库存；每条带可点开的详情页与抓取日期
- 基准价来自 KBB、CarGurus、カーセンサー、Encar、CarSwitch、Parkers 等公开行情页
- 反爬严格的市场（AutoTrader、mobile.de、Dubizzle、Kreedo 等）不硬凑，只给平台检索深链
- 不做预测，不给投资建议

## 每日更新

`.github/workflows/daily.yml` 每天 19:30（Asia/Shanghai）跑 `update.py`，把数据、HTML、Excel 提交回仓库；也可以在本地用 cron / 计划任务跑同一命令。

## 许可

MIT。数据版权归原始来源，转载注明出处。
