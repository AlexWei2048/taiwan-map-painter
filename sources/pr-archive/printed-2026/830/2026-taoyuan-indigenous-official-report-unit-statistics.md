# 2026-11-28 桃园原住民议员第13–14区村里四项

- 任务：cec-2026-11-28-council-indigenous-68000-official-reported-village-statistics。接 #790 与 #819，不重提已交逐所票。
- [中选会全国逐所原件](https://vote.cec.gov.tw/home/assets/all.zip)「縣表3-2」对应工作表。保存 ZIP 和成员指纹、原表行及既有 CSV 原印定位。同来源不同分发，不算独立三源核实。
- 2958 条所×票种的四项与既有逐所表一致；乡镇原印小计、逐所有效票及选区主库总票闭合。仅补 269 个原报表单位的四项，共 1076 个字段、覆盖 6380 有效票；788 个既有组只核验，不重提。
- new-original-report-unit-statistics.json.gz 可供验收，按日期、票种、选区、乡镇及完整成员集合匹配，仅补四项，不另推定村里法律边界或辖邻。余1组缺少同口径复核且原表无选民，暂不补；大园改所从前批保留，不以一般票名录推断。
- 复现：Python + xlrd，bash fetch-inputs.sh && python verify-county.py && python reconcile-cities.py，与 results-68000/ 对照。无需修改正式数据、审计、地图或网站。
