# 2026 澎湖县议员逐所票 → 96 村里汇总

- 日期 2026-11-28；县代码 10016；研究键 `2026-11-28:10016:council-village-aggregation`。基线 `351396ae68c283161c39b53e7def451df0353222`。本轮只增加 96 村里汇总、号次映射及可复算证据，不重交 #368 已核验的六区县乡小计，也不重复 #687 的设所邻别。
- [县选委会开票结果](https://web.cec.gov.tw/phec/article/66422)，[县表3-2逐所原件物理页11–21](https://web.cec.gov.tw/api/file/1262a878-b6ea-4529-b9b7-5ac58f1223f2.pdf#page=11)，SHA-256 `66736ed4f2b6d1242829547df55783e89bae602459734f0c2e6a9f45d9b9b2b1`（2026-12-12 UTC+8 获取）。使用 [当届设所公告](https://web.cec.gov.tw/phec/article/63671) 和 #687 逐所村里资料作乡镇与村名对齐，不按地址、年份相同编号或现行几何推断。
- 121 所各自印载的村里标签与当届公告全相同，按「选区×乡镇市×村里」汇总，得 96 行、866 格候选人票和 384 格核心统计字段。每行保留参加汇总的投开票所代码及原件物理页；号次由同场选区候选人标识关联。明确标为逐所算术汇总，不冒充独立村里原表。未纳入乡镇市民代表、村里长或公投资料。
- 逐所核验候选人得票之和、有效＋无效＝实投、实投＋领未投＝发出、发出＋用余＝选举人数及原表投票率。村里重加后，六区 36 个候选人总票、24 项核心统计与 #368 原件核验和基线主库完全一致。全县92,166选举人、52,648实投、51,405有效、1,243无效；另2张领未投，湖西隘门村和白沙赤崁村各1张，不计入实投或无效。既有县乡资料只作核验，不作新增。
- 相关旧任务 `991512e01af0128271c502e1`（统一核验）、`8fe86dcea2b86391af9e575b`（地理核验）只引用，不更改状态。正式村里台账未单独生成本次选举的任务 ID；关联范围交主项目验收。政大与 TaiwanVotes 未用于这批逐所/村里证据，未检查不等于无记录。未核实历史村里几何或跨年边界同一性。
- 复现：`python verify.py results.pdf scope.csv prior.json history-2026.json out/council-villages-derived.csv`，需要 Poppler。scope.csv 来自 #687 `e37aa8ec306c1e3ff4393ec7e3b84816279adda7` 的 `station-neighborhoods.csv`；prior.json 为基线 `sources/history-expansion/research/2026-penghu-council-county-original/evidence.json`，主库数据为基线 `assets/history-2026.json`。只交研究，不改正式数据、地图、公共审计或部署。
