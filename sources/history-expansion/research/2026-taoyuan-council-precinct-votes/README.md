# 2026 桃园市议员全 14 区逐所候选票
投票日 2026-11-28。范围为全市 1,479 所、区域第 1–12 区、平地第 13 区、山地第 14 区。仅补逐所候选票，不重交已有的村里票或四项统计。
- 区域 16,008 个逐所候选票格、94 人；与 529 里 5,417 个既有候选票格、2,116 项村里统计及 5,916 项逐所统计一致。区域第 6 区包含大溪、复兴两个行政区，均对账。
- 平地 8,874 格、山地 11,832 格；与逐所四项共 11,832 项、26 个行政区×票种小计和主库选区及候选总票一致。原表明印零才录零。
- 八德大信里先前仅列 0484 所，逐候选核对说明还差 0483 所的票。0483 的中选会两类票查询均指大信里，计票 XLS 两张工作表第 491 行原印同里；两所相加，平地 86、山地 32 有效票及逐候选票与既有里结果完全一致。新增的这所分别为 22、11 有效票；可用作统计范围对账，尚无签章原件时不升格为法定范围或邻级边界。其他未核所的里范围不由票表标签或地址单独推定。
- 山地大园 0673 所第 683–684 行合读「大海里、竹圍里」，10 张有效票整组合报，不拆票。两行精确定位随 CSV 输出。
- 此为独立研究 PR。待主 Chat 验收；不改生产资料、地图、公共审计或部署。CSV 含县市语境（本目录桃园市）、票种／区号、所号、原印地理标签、号次、候选 ID、票数与来源单元。各脚本只依真实数值核验，不以算术补缺。票数未声称逐所三源独立印证。

## 原件、参考与复验
- [中选会 ZIP](https://vote.cec.gov.tw/home/assets/all.zip) 保存为 `all.zip`。县表「縣表3-2-68000」第 1–14 選舉區。ZIP SHA-256 `29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d`；XLS `953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54`。
- [主库固定基线](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/assets/history-2026.json) 保存为 `baseline.json`。
- 区域参考：[逐所统计](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/sources/history-expansion/research/2026-taoyuan-regional-council-village-returns/station-statistics.json.gz) 保存为 `stats.gz`、[村里票表](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/assets/village-elections/2026-council-regional/68000.json) 保存为 `vill.json`。运行 `python verify.py all.zip stats.gz vill.json baseline.json OUTDIR`。
- 平地／山地参考：[逐所统计与分票种辖里](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/817587cd010fc0dd8bd6bdb1496db3de432896e8/sources/history-expansion/research/2026-taoyuan-special-council-village-returns/station-ballot-statistics.json.gz) 保存为 `station-ballot-statistics.json.gz`、[原始村里单元整理](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/817587cd010fc0dd8bd6bdb1496db3de432896e8/sources/history-expansion/research/2026-taoyuan-special-council-village-returns/original-village-units.json.gz) 保存为 `original-village-units.json.gz`。运行 `python verify-special.py all.zip station-ballot-statistics.json.gz original-village-units.json.gz baseline.json OUTDIR`。两脚本需要 xlrd，均校验原件及参考数据 SHA-256。
