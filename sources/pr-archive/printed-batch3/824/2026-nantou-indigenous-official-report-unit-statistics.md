# 2026-11-28 南投县原住民议员第6–8区：94组新增、2组补全原报表统计

- 研究任务 `cec-2026-11-28-council-indigenous-10008-reported-village-statistics`；关联村里队列 `village:2026-council-{plains,mountain}:10008:`，接 #768。只交补录/更正建议，不改生产和公共审计。
- [中选会计票门户](https://vote.cec.gov.tw/home/zh-TW/)的[全国逐所 XLS](https://vote.cec.gov.tw/home/assets/all.zip)「縣表3-2」第6、7、8区；各候选原印表头、逐所工作表与物理 Excel 行、原件 SHA-256、[TaiwanVotes CSV 下载页](https://www.taiwanvotes.tw/download/)两个县／票种的精确下载 URL 与 CSV 行保存。两套分发同系中选会，不当成三源独立确认。
- 992 个所×票种逐所候选票及四项与 #768 相符（原表零选民明确列出），全部乡镇小计及选区主库候选人总票闭合。369 个此前单位原值重核一致，其中357个亦同 TaiwanVotes，均不算新增。
- `new-report-unit-statistics.json.gz`：94 个新报表组（376 个字段、600 有效票；4 组合并、75 组明确零选民）。入库用日期、县代码、contestId、乡镇、完整报表成员集合；绝不把组合数据分配给各成员。
- `partial-unit-replacements.json.gz`：两组原有部分统计的**替换建议信息，不加到旧值上**。信义乡明德村第7区 417/312/303/9 → 440/334/324/10；鱼池乡鱼池村第8区 12/7/7/0 → 17/10/10/0，顺序为选举人数、投票人数、有效票、无效票。旧所清单均为新增原表范围的子集，补后逐候选与 TaiwanVotes 完全相符。
- `held-scope-and-group-differences.json.gz`只作参考。96 组缺少同口径证实，其中5组原表确有选民；保留原值和定位，不估算、不拆票。票表标签明确统计单位但不证明法定邻别或当届准确边界。
- 复现：`bash fetch-inputs.sh && python verify-county.py && python reconcile-nantou.py`（Python + xlrd），与 `results/`逐文件核对。
