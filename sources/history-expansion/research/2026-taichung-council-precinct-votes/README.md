# 2026 台中市议员全 17 区原始开票逐所候选票
任务 village-scope:council:2026:台中市，2026-11-28。1,980 实体所：区域 1–14 区 14,498 个候选票格，平地第 15 区 3,960 格，山地第 16、17 区 1,180、5,560 格。合计 25,198 格；缺值未补零。
- 区域票与项目 625 里 4,179 个既有候选票格、2,500 项里级统计、7,920 项逐所统计逐项一致。24 所涉及 4 组里的原印造字以正式辖里核对，保留原字和对应表。
- 平地与山地合计 3,960 个所×票种、15,840 项统计与既有逐所资料一致。已有明确所号的 1,155 个村里统计单元逐候选复算相符；三选区 27／9／4 条有选民合报不拆票，完整保留原印续行。未核实的历史边界不作推断。
- **本批是开票版本，不是法院重计版本。** 第 4 区 160 所原表有效 116,834、无效 1,790；法院重计全区汇总是独立版本，见 [#887](https://github.com/AlexWei2048/taiwan-map-painter/pull/887)。没有拿重计总数倒改各所。
- 仅研究交接，待主 Chat 审阅，不改生产、审计或发布。不重录旧村里、逐所四项及重计证据，不声明同源副本为独立核验。

## 原件及复验
1. [中选会 ZIP](https://vote.cec.gov.tw/home/assets/all.zip) 保存 all.zip；縣表3-2-66000 台中市第 1–17 區。ZIP SHA-256: 29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d；XLS: d6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f。
2. [主库固定基线](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/assets/history-2026.json) 保存 history-2026.json。
3. [区域逐所四项](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/sources/history-expansion/research/2026-taichung-regional-council-village-returns/station-statistics.json.gz) 保存 station-statistics.json.gz，[区域里票](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/assets/village-elections/2026-council-regional/66000.json) 保存 66000.json。运行 `python verify-regional.py all.zip station-statistics.json.gz 66000.json history-2026.json OUTDIR`。
4. [平地山地逐所参考](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/55f8a66d19250ff1702062a3fe593eea37d1401c/sources/history-expansion/research/2026-taichung-indigenous-council-village-returns/station-ballot-statistics.json.gz) 保存 station-ballot-statistics.json.gz，[村里原表单元](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/55f8a66d19250ff1702062a3fe593eea37d1401c/sources/history-expansion/research/2026-taichung-indigenous-council-village-returns/original-village-units.json.gz) 保存 original-village-units.json.gz。运行 `python verify-special.py all.zip station-ballot-statistics.json.gz original-village-units.json.gz history-2026.json OUTDIR`。脚本依赖 xlrd，带来源指纹及行列定位。
