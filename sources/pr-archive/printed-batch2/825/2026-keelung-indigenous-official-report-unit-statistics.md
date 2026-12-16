# 2026-11-28 基隆市原住民议员：121组四项与9组部分统计补全

- 研究任务 `cec-2026-11-28-council-indigenous-10017-reported-village-statistics`，关联村里队列 `village:2026-council-{plains,mountain}:10017:`。继续 #762，不重录已交的逐所候选票或 161 个重核一致的报表组。
- 来源：[中选会全国逐所 XLS](https://vote.cec.gov.tw/home/assets/all.zip)「縣表3-2」基隆第8、9区，及 [TaiwanVotes](https://www.taiwanvotes.tw/download/)两个对应县市 CSV。保留实际所列行号、原印表头和标签、CSV 行、原件指纹。两套为同系统资料不同分发，不冒充独立三源。
- 576 条所×票种逐所候选票与四项和 #762 一致，逐区/市候选总票对主库及乡镇小计闭合。121 新报表组补 484 个字段，覆盖638有效票；9组合并范围原样保留，33组明确零选民。旧组161个只对照。
- `partial-unit-replacements.json.gz` 是9个单里部分值的完整报表替换建议，**不叠加**。既有逐所记录为新报表组的子集、候选票与 TaiwanVotes 精确一致。例如中正区砂子里第8区有效票340→381、第9区22→34，原值留档。
- 32组留待核（4组有选举人数），不借投开票所地址或一般票辖里解释。可验收只限明确报表的统计地理；不主张准确当届村界、正式邻别或跨年同一性。组合范围不拆。
- 复现（Python + xlrd）：`bash fetch-inputs.sh && python verify-county.py && python reconcile-north.py`，与 `results-10017/`比较。不修改生产、审计或网站。
