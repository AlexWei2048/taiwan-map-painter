# 台北市 2026 年议员第 7、8 区逐所候选人票补录
- 任务：`village:2026-council-plains:63000`、`village:2026-council-mountain:63000`。投票日 2026-11-28。研究交接，待主 Chat 验收。
- 新增字段仅为候选人逐所得票：1,790 实体所、3,580 个所×票种、8,950 个候选票格（7,078 个为原表明示零，1,872 个非零）。第 7 区 1,563／3,382，第 8 区 759／913／2,083。表内 24 个行政区×票种小计，以及主库 5 个候选总票和两区四项均闭合。
- 与 #786 的 3,580 个所×票种四项统计逐笔一致；交叉复算 885 个有明确所号对应的既有村里统计单元，逐候选一致。#786 明确不含逐所候选票；#831 是村里四项补齐与差异记录，本档不重复提交这两种统计。不以同一中选会原表的不同发行渠道作为独立印证。
- 保留原印村里标签（含 19 组有选民的合报行），不是为每个村里独立分配得票。逐所=原始统计范围；不拆票、不推断投票者归属，不改变边界。#831 保留的原表村里粒度差异不由本批裁定。政大未用于逐所字段核验；#786 的 TaiwanVotes 村里票是复算对照，不是逐所原件。
- `candidate-votes.csv.gz` 每行含区号、票种、历史行政区、所号、原印里名、候选号次与项目 ID、逐所票数、原表工作表/行/列；`verification.json` 含逐区结果、保留的合报及对账。仅审阅研究目录，不修改生产数据、审计、网页或发布流程。

## 复验
  1. [中选会计票表 ZIP](https://vote.cec.gov.tw/home/assets/all.zip) 保存为 `all.zip`。档内「縣表3-2-63000」，第7、8選舉區。ZIP SHA-256 `29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d`；XLS SHA-256 `d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612`。
  2. 下载 [#786 逐所统计](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/5abf8d40f1c930caaddbe0190bfefe4bb7407aed/sources/history-expansion/research/2026-taipei-special-council-village-returns/station-ballot-statistics.json.gz) 为 `prior-station-ballot-statistics.json.gz`、[#786 村里统计单元](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/5abf8d40f1c930caaddbe0190bfefe4bb7407aed/sources/history-expansion/research/2026-taipei-special-council-village-returns/original-village-units.json.gz) 为 `prior-units.gz`；脚本检查指纹。
  3. 下载 [main 固定基线](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3daacf625656d39e0281b376e146282f3d6da8e6/assets/history-2026.json) 为 `baseline.json`。安装 xlrd 后运行 `python verify.py all.zip prior-station-ballot-statistics.json.gz prior-units.gz baseline.json OUTDIR`。
