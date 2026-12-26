# 2026-11-28 彰化县原住民议员第9–10区：408组原报表四项

- 研究任务 `cec-2026-11-28-council-indigenous-10007-official-reported-village-statistics`；接 #783 村里及 #821 逐所候选票，旧票与旧四项不重提。独立研究，不改生产、公共审计或地图。
- [中选会公开全国逐所原件](https://vote.cec.gov.tw/home/assets/all.zip)「縣表3-2」第9–10区。保留原印工作表、Excel 行及两级文件 SHA-256，并链接 #783 候选票原 CSV 列。为同系统不同分发，不称独立三源。
- 对照2,174个所×票种四项全部一致，逐所有效票及乡镇、选区总票闭合。只新增与既有村里票逐候选精确匹配的408个统计单位（1,632个四项字段，503有效票）；23个组合不拆，254组明确零选民。本轮重核一致的549组未计入新增。
- 入库取 `new-original-report-unit-statistics.json.gz`，按日期、县代码、contestId、乡镇及完整标签成员集合匹配，不按地址、名称或一般票推断村界。33个已有全值在不同统计范围下不一致，暂不覆盖；其余差异也只作待核证据。原报表地理不等同法定邻别或准确当届边界。
- 复现：Python + xlrd，运行 `bash fetch-inputs.sh && python verify-county.py && python reconcile-changhua.py`，对比 `results-10007/` 文件。
