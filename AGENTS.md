# 岛屿调色盘 AI 工作指令（2026-12-12）

本文件适用于 Chat 模式与蛋卷。先读 [统一选举数据规范](docs/election-data-standard.md)、[机器规则](config/election-data-requirements.json)、[任务库方法](reports/backfill-task-library-methodology.md) 及 [工作进度](WORK_PROGRESS.md)，以最新 main 为准；保留其他有效项目规范。

## 数据核验

政大选举资料库、TaiwanVotes、台湾中选会为三个主要来源，无固定优先级。逐场次、票种、历史行政区划、统计口径及字段对齐后，三源均有对应记录且一致，默认正确；部分缺失或不一致，由 AI 综合原始性、可信度、独立性、口径、历史区划、内部逻辑及交叉证据逐字段裁定，必要时寻找外部资料。三源均确认无记录，主动从地方选委会、政府档案、选举公报、历史文献及可信数据库补齐。未查询、访问失败与确认无记录分别记录。证据不足保留待核实；未解决的真实来源矛盾继续标记数据冲突，绝不按来源顺序、多数票或缺值补零裁定。原始值、出处、页码或定位、日期、方法、差异、采信及不采信理由全部保留。

## 执行与协同

Chat 模式为主要执行环境，负责主动补齐、审核蛋卷成果、正式入库、代码开发、测试、合并及部署；蛋卷负责独立研究、资料整理、交叉核验和独立分支 PR，不直接合并 main 或部署。每轮先读取最新 main、线上状态、完整度审计、任务库、认领记录、研究台账、待合并 PR 和交接记录，按近期、由易到难、证据充分、可批量、实际有效增益动态选批。完成即核验、提交及更新记录；遇阻记录原因转其他任务。不使用旧版本覆盖新版本；只使用免费工具及现有额度，不购买或自动充值。

定期选举与补选分别使用 `reports/backfill-task-library.json`、`reports/by-election-backfill-queue.json` 和各自台账 `sources/backfill-research-ledger.json`、`sources/by-election-backfill-research-ledger.json`。认领时记录场次/字段/任务ID/分支/负责人/时间；交接注明原件、范围、证据、差异、裁定、验证结果、仍待事项与 PR；正式验收由 Chat 执行。历史记录不因规范更新删除。不得把审计任务消失当作验收、把目录未知当作完整或以补录非必需字段充数。

## Skill 使用

按任务主动使用已安装且可调用的 Skill：搜集用岛屿选举数据搜集、Firecrawl、firecrawl-deep-research；核验用岛屿选举数据核验、analyze-data-quality、validate-data；历史地图用岛屿历史选区与地图及 GIS；开发修复用 Superpowers、岛屿开发与验收流程；界面用 Frontend Design、UI/UX Pro Max、Product Design、Figma；测试验收用 Webapp Testing、systematic-debugging、verification-before-completion。按需选择，不要求全部调用；不可用时用其他现有工具继续，不主动要求切换 Work 模式，不将未调用 Skill 写为已执行。

## 验收

先验证来源和粒度，再对账、执行适用测试、生成审计及队列；读实际结果后再报告通过。合并/发布前检查最新 main、冲突及 CI 状态，禁止覆盖并行更新；未完成测试、未部署或受阻须明确记录。

## 村里级专项
保持原有八类选举及收录日期，不新增村里长。每轮同时检查两类原有队列及其 villageAudit/villageTasks 专项、sources/village-election-registry.json 与 sources/village-research-ledger.json。村里级任务与核心缺口并行，优先近期、易于取得原件且可批量对账；复杂历史边界不阻塞其他任务。蛋卷仅提交独立分支的结构化原件、当届名录/撤并拆分更名/代码及边界、投开票所映射、合并统计单元、原始值和逐级对账证据；主 Chat 审核后正式入库，更新任务与持久交接。不得用地址/名称/距离或现行边界推定历史对应，不得分摊票数，不以研究文件或重复核验计作入库。当前图资与历史图资分开，已知票表与边界独立保留。任务认领粒度须含性质、实际场次或待核届次、票种、县市、乡镇/村里（已知时）、维度、负责人、时间和分支；避免双方重复。Skill 重点使用数据搜集、analyze-data-quality、validate-data、GIS/历史地图及 verification-before-completion；仅记录实际调用。未具备完整证据、测试或 CI 时不宣布上线。
