# 2026-11-28 臺南市原住民议员第12–13区：新增227组原报表村里四项

- 研究任务：`cec-2026-11-28-council-indigenous-67000-official-reported-village-statistics`。关联村里队列 `village:2026-council-{plains,mountain}:67000:`。接 #798 既有研究，以及 #819 逐所候选票，旧成果不重复收录。
- [中选会计票门户](https://vote.cec.gov.tw/home/zh-TW/)的[全国逐所 XLS](https://vote.cec.gov.tw/home/assets/all.zip)「縣表3-2」适用工作表。原件 ZIP、XLS 成员指纹、候选头表和 Excel 精确行留档；对照此前分组候选人票记录了原 CSV 行和文件名。不同分发同来自计票系统，不称独立三源。
- 对账：3,126 条所×票种四项与旧逐所原表一致；逐所有效票、乡镇小计、各法定选区候选人总票与原表及主库一致。925 个已有组四项全同，仅复核。
- 入库候选 `new-original-report-unit-statistics.json.gz`：227组、908个字段，覆盖37有效票；3组合并范围保持原样，214组是原表明确零选民，不是补零。用日期、县市代码、contestId、乡镇、完整成员集合对接现有候选票，仅补四项。
- 差异 `scope-and-reporting-differences.json.gz` 不作为入库。11组既有全值与工作簿范围不同，保持既有值并单列两份口径；麻豆0423等特殊票范围不得套用一般辖邻。不按地址、邻近、一般票或现行地图推算票种辖区；原印报表标签只证统计单元，不宣称准确当届村界或邻别。
- 复现：Python + xlrd，`bash fetch-inputs.sh && python verify-county.py && python reconcile-cities.py`，与 `results-67000/`逐文件对照。无正式数据、公共审计、地图或网站修改。
