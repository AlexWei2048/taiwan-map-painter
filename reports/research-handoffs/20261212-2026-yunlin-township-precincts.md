# 2026 云林 20 场乡镇市长逐所开票与村里汇总

任务 `research:2026-township:10009:precinct-village-results`。2026-11-28 定期选举，云林县 20 个独立乡镇市长选区，基线 `a95d67b`。不重录 [#698](https://github.com/AlexWei2048/taiwan-map-painter/pull/698) 县长票。

- [云林县选委会原件](https://web.cec.gov.tw/ylec/article/66450)，[县表3-3](https://web.cec.gov.tw/api/file/38395c23-7329-43d1-a4ea-2d9740370e8d.pdf#page=129)，PDF物理页129–161（印刷1–33）。保留每所物理页、当届原印地名、所号、候选票和投票统计。未印候选列为空，不当作零。用候选号次及原印姓名对上项目既有ID。
- 新增 638 所、1,568 个候选票格、2,552 项核心统计；按官方原印同乡镇同村里合计 392 组，附组成所号。不是独立逐里原表，不推定村里代码、历史边界或辖邻。
- 逐所→村里→20 场选区均闭合，49 个候选票数和 80 项选区核心统计与主库一致。20 场累计 550,966 选举人数、370,959 实投、350,442 有效、20,517 无效；31 张已领未投保留且不计实投。不是另设一个县级选区。
- 与 #698 的 638 个所号、乡镇、原印村里全同；有 335 所两票种选举人数不同，各保留对应票种原值，不互补。官方原表与官方概况一致，不冒称三源独立验证。
- 核验：`python sources/history-expansion/research/2026-yunlin-township-precincts/verify.py ORIGINAL.pdf assets/history-2026.json`，需 Poppler。无主库／网页／地图修改。后续同 PDF 第25–128页议员另立研究范围。
