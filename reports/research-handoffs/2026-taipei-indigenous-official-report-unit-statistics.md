# 2026-11-28 台北原住民议员第7–8区村里四项

- 任务：cec-2026-11-28-council-indigenous-63000-official-reported-village-statistics。接 #786 与 #819，不重提已交逐所票。
- [中选会全国逐所原件](https://vote.cec.gov.tw/home/assets/all.zip)「縣表3-2」对应工作表。保存 ZIP 和成员指纹、原表行及既有 CSV 原印定位。同来源不同分发，不算独立三源核实。
- 3580 条所×票种的四项与既有逐所表一致；乡镇原印小计、逐所有效票及选区主库总票闭合。仅补 8 个原报表单位的四项，共 32 个字段、覆盖 0 有效票；883 个既有组只核验，不重提。
- new-original-report-unit-statistics.json.gz 可供验收，按日期、票种、选区、乡镇及完整成员集合匹配，仅补四项，不另推定村里法律边界或辖邻。8组均为原表明载零选民；2组既有全值范围不同，保持既有值，不能据零值增加推定分母。
- 复现：Python + xlrd，bash fetch-inputs.sh && python verify-county.py && python reconcile-cities.py，与 results-63000/ 对照。无需修改正式数据、审计、地图或网站。
