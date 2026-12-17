# 台南 10 组原印统计候选（#828，不与 #1017 重复）

固定主线 `e5afbd8ca96e3af2c35048cd7e20486122914771`、原 #828 证据头 `b04e4ac39d6ba6cde0f0351c3a7eb3477977ebbb`，造字依据固定 #871 `72b3a5db735842fda9ac050935609de9c435300e` 的 reconciliation.ndjson。平地 6 组、山地 4 组、20 个分票种所记录：平地与山地同所号分开。逐行把中选会原工作簿物理行名、所号、候选号次及四项对正式逐所；再以原印成员组比对分片和法定村里目录，10 组均未上线为**原印统计组**。既有证据存过同值，不能重复计候选票或视为正式村里赋值。#1017 已独立上线的西港 0359 山地合报不在本批，西港 0359 平地与 0360 原印同名零所是另一票种。没有改生产、进行分票或证明历史边界。

## 复现
`ten-seeds.json` 将 #871 确切匹配的10个已核对来源（原/正规字、物理行、TaiwanVotes 行等值）按原顺序精简。准备以下固定 main 文件，用 Python 3+xlrd 运行 `python verify-ten-printed.py`，输出 `ten-printed-candidates.json`。输出有各输入 SHA-256；证据来源同一选务体系及 TaiwanVotes 转载不冒充独立三源。政大未作为本轮独立来源。

- `official.xls.gz`：sources/history-expansion/research/2026-tainan-council-precinct-votes/cec-67000-council.xls.gz （解压 SHA e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047；第12和13选区）。
- `plains.json` / `mountain.json`：assets/village-precincts/2026-council-plains.json / 2026-council-mountain.json。
- `current-plains.json` / `current-mountain.json`：assets/village-precincts/2026-council-reporting-67000-plains-expanded.json / 2026-council-reporting-67000-mountain-xigang-extension.json。
- `current-villages.json`：assets/village-elections/manifest.json。
