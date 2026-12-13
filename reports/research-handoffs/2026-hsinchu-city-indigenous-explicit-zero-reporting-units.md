# 2026-11-28 新竹市原住民议员：14组经原表核实的零选民单元

- 任务 `cec-2026-11-28-council-indigenous-10018-explicit-zero-reporting-units`；关联 `village:2026-council-{plains,mountain}:10018:`，补 #761 未收的四项，不重录共220个一致的现有组。
- [中选会全国逐所 XLS](https://vote.cec.gov.tw/home/assets/all.zip)新竹市「縣表3-2」第6、7区，与 [TaiwanVotes 下载](https://www.taiwanvotes.tw/download/)两票种候选及原报表单位一致。保存两类分发文件的 URL、SHA-256、Excel 和 CSV 精确行；同源，不作独立三源确认。
- 718 条所×票种逐所候选票与四项全对账。新增14个报表单村里单位、56字段，**全部是在工作簿明确印出零选举人数后才认定的零值，不是补造选票，也不计新候选人得票**。220 组既有四项一致仅重核。另有15零选民单位无法匹配两套分发范围，只作待核证据，不继续扩充零分母。
- 只取 `new-report-unit-statistics.json.gz` 作候选入库，按日期、票种、选区、乡镇和原报表单位匹配；不推断正式精确边界或跨年同一性。
- 复现（Python + xlrd）：`bash fetch-inputs.sh && python verify-county.py && python reconcile-north.py`，与 `results-10018/`比较。不修改生产数据、审计或网站。
