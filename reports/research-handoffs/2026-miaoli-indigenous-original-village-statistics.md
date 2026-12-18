# 2026-11-28 苗栗县原住民议员第7–8区：490组原报表村里四项

- 研究任务：`cec-2026-11-28-council-indigenous-10005-original-village-statistics`；关联村里队列 `village:2026-council-{plains,mountain}:10005:`。#731 的逐所四项、#738 的逐所候选票、#752 的专用辖里证据各自保留，不重提，不分摊票。与 #746 已交的区域议员村里票种不同。
- [中选会全国逐所 XLS](https://vote.cec.gov.tw/home/assets/all.zip) 苗栗「縣表3-2」第7、8区；对照已交审的逐所四项与候选票以及 [TaiwanVotes 的对应县票种 CSV](https://www.taiwanvotes.tw/download/)。幕后同资料系统，不称三源独立佐证。保留 Excel 工作簿/CSV 定位、URL、两级文件摘要和原印标签。
- 1,016 条所×票种的四项及逐所候选票全部与 #731/#738 同值，乡镇小计和两个选区总票闭合。490 组同口径报表单位的候选票逐候选与 CSV 精确一致，新增1,960个统计字段，覆盖5,877有效票。32组合并统计保持原样；88组零选民为原表明列。未新增候选人得票。
- `new-report-unit-statistics.json.gz`：验收按日期＋县代码＋contestId＋乡镇＋完整成员集对接票表；地理仅限原报表统计单元。86 组缺同口径或票值冲突，其中18组原表有选民，记录于 `held-report-differences.json.gz`，不并入旧村里单元、不分票。没有据一般票地址、同名或现行图推定法定邻别或历史边界。
- Python + xlrd：`bash fetch-inputs.sh && python verify-county.py && python reconcile-miaoli.py`；对比 `results-miaoli/`。不修改生产、完整度审计或网站。
