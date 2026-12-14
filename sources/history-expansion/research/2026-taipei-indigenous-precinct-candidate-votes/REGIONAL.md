# 台北市 2026 年区域议员第 1–6 区逐所候选票
- 研究交接：2026-11-28、台北市（63000）、区域议员。补 #785 明确排除的候选人逐所得票，不重交已入库的统计或村里票表。不涉市长或平地/山地第 7、8 区。
- [中选会原始计票 ZIP](https://vote.cec.gov.tw/home/assets/all.zip) 中「縣表3-2-63000」，1,790 个实体所、92 名候选人，28,177 个逐所票格；CSV 保留原印姓名、村里标签及 XLS 工作表/行/列。号次和项目 ID 按选区对应，未更改基准姓名。
- 全数与同票种 7,160 项逐所统计一致；12 区小计、6 选区结果、92 人总票一致。以原印村里合计，456 组村里 7,193 个既有候选票格和 1,824 项统计一致。不把复算的既有村里值计作新增。
- 万华 1330–1333 所原表用造字（U+E02D），与当届同票种辖里「糖廍里」及主库对应。CSV 保存原印造字；对应关系附表逐所保留。不是历史几何认证，不涉及拆票或改投票范围。
- 本批逐所来源为中选会，纸本辖里与旧村里汇总用于对账，不声明三源独立核验。仅交研究数据、验证脚本和证据；不改生产数据、审计或发布。

## 复验
保存中选会 ZIP 为 `all.zip`；下载下列 main 固定输入并按顺序运行：
1. [区域议员逐所统计](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/sources/history-expansion/research/2026-taipei-regional-council-village-returns/station-statistics.json.gz) → `regstats.gz`。
2. [台北区域票村里统计](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/assets/village-elections/2026-council-regional/63000.json) → `regvill.json`。
3. [主库](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/assets/history-2026.json) → `baseline.json`。
4. `python verify-regional.py all.zip regstats.gz regvill.json baseline.json OUTDIR`（xlrd）。ZIP、工作簿和前两份参考资料检查 SHA-256，生成 CSV.GZ 与 JSON 对账。
