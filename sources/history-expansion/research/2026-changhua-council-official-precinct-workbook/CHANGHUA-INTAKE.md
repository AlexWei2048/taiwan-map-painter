# 2026 彰化议员逐所候选交接（#821）
基线 `85cd1448b198c6e72cd2ccea4ca6fb607c28b547`。范围 2026-11-28、彰化县（10007）议员第1–10区，仅接续既有研究，不再提交 #781 已上线的591村里票及统计。

- 重新下载[中选会全国逐所原表 ZIP](https://vote.cec.gov.tw/home/assets/all.zip)，重跑原 `verify-changhua.py`。彰化工作簿10份逐所抽取与 #821 既有 Git blob 完全一致；78项乡镇市小计、86人选区总票及3,261所×票种四项统计对上。后者只作对账，不计新增。
- 区域第1–8区11,358格，与现行主库的591个村里原有候选票及投票统计全部闭合，main 原 `web_rows` 读取1,087所通过。使用既有认可的村里键，不改历史边界。平地第9区2,174格、山地第10区8,696格仅供逐所接入，保留180条原表接续行，不映射为村里 ID 或拆票。#783 的151组跨村里原统计与12所有选民但辖区待确认（21有效票）仍原样保留；#832、#871、#873 的合报统计及异文不由本批裁定。
- 每格都有明确候选 ID（不从 ID 后缀倒推号次）和原件工作表、行、列。三种票分别输出，附原始统计单元及旧范围核查状态供查证。审计中目前没有该县该场次议员逐所批次，不表示所有研究来源都没有这批数据；仍由主 Chat 正式查重、接入及上线。本包未经正式验收，不改变完整度。

复放：
1. 从基线取 `assets/history-2026.json` 和 `assets/village-elections/2026-council-regional/10007.json` 至 `main/` 对应路径。将 `scripts/build_village_2026_precincts.py`、`reports/village-2026-precincts.json` 分别复制为 `inputs/reader.py`、`inputs/current-audit.json`。
2. 固定 #781 `a768e05c9cdd4d54a7bc40108e5e1fc3987d32c1` 的 `2026-changhua-regional-council-village-returns/station-statistics.json.gz` 为 `inputs/old-general.gz`；固定 #783 `edef440e629fae524a5ecfd80d02a526f4b1b07e` 的 `2026-changhua-special-council-village-returns/station-ballot-statistics.json.gz` 为 `inputs/old-special.gz`。
3. 将原 ZIP 保存为 `inputs/all-home.zip`，同一基线的 history 文件复制为 `inputs/history-2026.json`。在 inputs/ 执行本研究目录 `python verify-changhua.py`（xlrd），然后在外层执行 `python build-changhua-intake.py inputs main staging`，与交接压缩包及清单做字节对比。
