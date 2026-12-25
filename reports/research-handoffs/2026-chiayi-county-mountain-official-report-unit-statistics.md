# 2026-11-28 嘉义县山地议员第7区：148 个原报表村里统计单元

- 研究任务 `cec-2026-11-28-council-mountain-10010-reported-village-statistics`，关联村里队列 `village:2026-council-mountain:10010:`。只补 #772 未提交四项的原报表单元；155 个已有四项的单位仅重核，不重复计入。
- 来源：[中选会计票门户](https://vote.cec.gov.tw/home/zh-TW/)的[全国逐所 XLS](https://vote.cec.gov.tw/home/assets/all.zip)，嘉义县「縣表3-2」工作表第7区。记录原件及 ZIP SHA-256、原候选号次、工作表和原始行。540 所的四项和逐所候选票均与 #772 相符；各乡原印小计及选区主库票数闭合。用 #772 已存 TaiwanVotes 原列单元逐候选比对，同属中选会分发来源，不称独立三源核验。
- 可验收 `new-reporting-unit-statistics.json.gz`：148 组缺表四项、592 字段，10 组合并组原样保留；130 组为原表真实零选民；此次补齐组覆盖39有效票。用选举日期、县代码、contestId、乡镇与完整成员集合匹配，不向单村分票、不按地址或一般票名单补辖邻。原报表统计单位不等于当届准确村界。
- 待核 `held-original-and-prior-labels.json.gz`：只可参考。东石下楫／溪下、竹崎复金／缎繻、鹿草后寮／丰稠三组有登记选民但标签或范围不一致/不可比，两边原样留档，不以相邻或票数巧合裁定；其余包括仅工作簿的零选民组与2个旧表没有单独工作簿对应的组。无需重交 #772 逐所票；下一环节优先找到专用正式更正公告。
- 复现：`bash fetch-inputs.sh && python verify-county.py && python chiayi.py`（Python + xlrd），对比 `results-chiayi/`。不修改任何生产、审计或网站文件。
