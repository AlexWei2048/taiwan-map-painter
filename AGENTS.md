# 岛屿调色盘 AI 工作指令（2026-12-11）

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

## 村里专项（2026-12-12）

村里为地理统计层级，不新增村里长选举。历史行政区划、选区及投开票所对应关系均以当届证据为准。优先明确村里原始小计；严格保留单村里、多村里合并统计、投开票所，禁止按地址、相似名称、距离或未经验证的比例分票。历史边界未核时保留真实票表并明确待核，现行参考图不算当届准确边界，不认定跨年同一性。

原有核心、村里票表、村里边界、投开票所映射、历史区划、冲突及跨年可比性分别审计；定期与补选分别追踪。村里缺失不降低已完整的上级核心，上级完整不代表村里完整。真实新入库数据才计补齐，重复核验和增加研究档案不计新增。村里专项入口为docs/village-elections.md、reports/village-completeness.json、reports/village-backfill-queue.json、sources/villages/research-ledger.json。尚未穷尽的村里补选目录不得使用定期目录替代。
