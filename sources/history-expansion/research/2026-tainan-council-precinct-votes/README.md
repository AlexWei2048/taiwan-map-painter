# 2026 台南议员第 1–13 区逐所候选人票
任务：village:2026:council:67000，2026-11-28，区域 1–11 区、平地 12 区、山地 13 区。旧村里研究未含逐所候选票；本批仅补该字段，不重交四项统计或村里票。
- 1,563 个实体所；区域 12,557 格，平地及山地各 3,126 格，合计 18,809 格。逐所与两批参考的 18,756 项统计一致，各区候选总票与项目基线一致。
- 区域复算 650 里、4,903 个既有候选票格及 2,600 项村里统计，无差异。7 处里名造字通过同届逐所原始辖里和里级对账建立对应，CSV 保留原始字形，JSON 记 13 所对应。
- 平地／山地分别与 468／480 个已有映射统计单元逐候选复算相符。两类原表各有 47 个有选民的跨里合报所记录，以相邻续行保留完整原印名单，不拆票。麻豆 0423 所继续保留跨里范围，不能由合报结果倒推两个里的票。未确认的历史边界仍待核。
- 独立研究，待主 Chat 验收；无生产资料、审计或网页改动。未把同源转发视为三源独立证据。

## 原始表、参考及复验
- [中选会 ZIP](https://vote.cec.gov.tw/home/assets/all.zip) 保存为 all.zip。县表3-2-67000，工作表「第1選舉區」至「第13選舉區」。ZIP SHA-256 29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d；工作簿 e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047。
- [主库基线](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/assets/history-2026.json) 保存为 history-2026.json。
- 区域：[逐所四项](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/sources/history-expansion/research/2026-tainan-regional-council-village-returns/station-statistics.json.gz) 保存为 stats.gz，[现行村里数据](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/assets/village-elections/2026-council-regional/67000.json) 保存为 vill.json。运行 python verify-regional.py all.zip stats.gz vill.json history-2026.json OUTDIR。
- 平地／山地：[票种逐所](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/8e4fd2c9492234c616ea66a7ebbeb5b1f9bc1492/sources/history-expansion/research/2026-tainan-indigenous-council-village-returns/station-ballot-statistics.json.gz) 保存为 station-ballot-statistics.json.gz；[既有村里单元](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/8e4fd2c9492234c616ea66a7ebbeb5b1f9bc1492/sources/history-expansion/research/2026-tainan-indigenous-council-village-returns/original-village-units.json.gz) 保存为 original-village-units.json.gz。运行 python verify-special.py all.zip station-ballot-statistics.json.gz original-village-units.json.gz history-2026.json OUTDIR。两脚本需要 xlrd，验证指纹；CSV 标明工作表、候选人号次、项目 ID、原始行列及合报标签续行。
