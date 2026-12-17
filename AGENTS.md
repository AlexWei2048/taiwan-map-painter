# 岛屿调色盘 AI 工作指令（2026-12-11）

> **2026-12-17 发布职责交接（Alex 授权）**：蛋卷是岛屿调色盘唯一正式发布执行者，负责无人值守 PR 积压处理、独立验收、正式入库、唯一 `release/*` PR、合规自动合并及线上核验。主 Chat 可提供只读复核及候选，不另开或推进发布、不开并行发布调度。研究和候选分支仍无生产写入或发布权限。研究结案由现有 main 受控调度器按已验证回执执行，任何角色不得直接推 main 或绕过保护。维持 `stop_new`。本文如与历史分工冲突，以本次交接为准。

本文件适用于 Chat 模式与蛋卷。先读 [统一选举数据规范](docs/election-data-standard.md)、[机器规则](config/election-data-requirements.json)、[任务库方法](reports/backfill-task-library-methodology.md) 及 [工作进度](WORK_PROGRESS.md)，以最新 main 为准；保留其他有效项目规范。

## 数据核验

政大选举资料库、TaiwanVotes、台湾中选会为三个主要来源，无固定优先级。逐场次、票种、历史行政区划、统计口径及字段对齐后，三源均有对应记录且一致，默认正确；部分缺失或不一致，由 AI 综合原始性、可信度、独立性、口径、历史区划、内部逻辑及交叉证据逐字段裁定，必要时寻找外部资料。三源均确认无记录，主动从地方选委会、政府档案、选举公报、历史文献及可信数据库补齐。未查询、访问失败与确认无记录分别记录。证据不足保留待核实；未解决的真实来源矛盾继续标记数据冲突，绝不按来源顺序、多数票或缺值补零裁定。原始值、出处、页码或定位、日期、方法、差异、采信及不采信理由全部保留。

## 执行与协同

蛋卷负责独立研究及正式发布两类工作，但分支权限仍分离：研究只在 research/* 提交证据；独立验收后仅经 release/* PR 更新正式数据及部署。每轮先读取最新 main、线上状态、完整度审计、任务库、认领记录、研究台账、待合并 PR 和交接记录，按近期、由易到难、证据充分、可批量、实际有效增益动态选批。完成即核验、提交及更新记录；遇阻记录原因转其他任务。不使用旧版本覆盖新版本；只使用免费工具及现有额度，不购买或自动充值。

定期选举与补选分别使用 `reports/backfill-task-library.json`、`reports/by-election-backfill-queue.json` 和各自台账 `sources/backfill-research-ledger.json`、`sources/by-election-backfill-research-ledger.json`。认领时记录场次/字段/任务ID/分支/负责人/时间；交接注明原件、范围、证据、差异、裁定、验证结果、仍待事项与 PR；正式验收由 Chat 执行。历史记录不因规范更新删除。不得把审计任务消失当作验收、把目录未知当作完整或以补录非必需字段充数。

## Skill 使用

按任务主动使用已安装且可调用的 Skill：搜集用岛屿选举数据搜集、Firecrawl、firecrawl-deep-research；核验用岛屿选举数据核验、analyze-data-quality、validate-data；历史地图用岛屿历史选区与地图及 GIS；开发修复用 Superpowers、岛屿开发与验收流程；界面用 Frontend Design、UI/UX Pro Max、Product Design、Figma；测试验收用 Webapp Testing、systematic-debugging、verification-before-completion。按需选择，不要求全部调用；不可用时用其他现有工具继续，不主动要求切换 Work 模式，不将未调用 Skill 写为已执行。

## 验收

先验证来源和粒度，再对账、执行适用测试、生成审计及队列；读实际结果后再报告通过。合并/发布前检查最新 main、冲突及 CI 状态，禁止覆盖并行更新；未完成测试、未部署或受阻须明确记录。

## 村里专项（2026-12-12）

村里为地理统计层级，不新增村里长选举。历史行政区划、选区及投开票所对应关系均以当届证据为准。优先明确村里原始小计；严格保留单村里、多村里合并统计、投开票所，禁止按地址、相似名称、距离或未经验证的比例分票。历史边界未核时保留真实票表并明确待核，现行参考图不算当届准确边界，不认定跨年同一性。

原有核心、村里票表、村里边界、投开票所映射、历史区划、冲突及跨年可比性分别审计；定期与补选分别追踪。村里缺失不降低已完整的上级核心，上级完整不代表村里完整。真实新入库数据才计补齐，重复核验和增加研究档案不计新增。村里专项入口为docs/village-elections.md、reports/village-completeness.json、reports/village-backfill-queue.json、sources/villages/research-ledger.json。尚未穷尽的村里补选目录不得使用定期目录替代。

## 统一发布机制（2026-12-13）

正式发布仅允许正式发布执行者 认领一个 `release/*` 分支，由最新 main 创建；详见 [发布流程](docs/release-process.md)。蛋卷只在 `research/*` 做来源研究并提交证据 PR，不直接发布；正式发布执行者 在 `chat/*` 做局部核验、修复及专项测试，合格候选整合到当前 `release/*`，逐文件/分片合并共享清单、台账、地图关联和生成报告，禁止旧审计覆盖新成果。正式发布 PR 才运行全量 `release-ready`（计算、审计、Chromium、Firefox/WebKit、性能）及 `compare-visuals`，两个检查都须成功且基线最新；研究轻量检查不是正式验收。所有直接 main 写入的旧自动化逐步改为发布分支人工触发，未迁移不得执行，不得直接推 main。规则集 Disabled 或保护未验证时不得合并；Active 后仅对审查通过的同仓 release PR 启用原生 auto-merge。Pages 部署和实际线上字节校验、地图浏览器核验是独立状态；仅在全部完成后宣布上线。不得把 GitHub Actions 队列状态当成成功。


## 协作协议 v2（2026-12-14）
在正式合并本候选后，所有正式发布执行者 与蛋卷每轮先读 [协作协议 v2](docs/collaboration-v2.md)、任务库、开放 PR 与认领；新研究按标准包交付，优先完善积压并复用同一 PR。候选导入先运行只读预检，独立复验后才使用正式导入器。现有 release 门槛及四队列独立审计不变。

共享认领与积压入口：[协作控制台 #901](https://github.com/AlexWei2048/taiwan-map-painter/issues/901)。每轮先读全部开放认领及最新main，采用当前积压模式；研究成果未验收前不直接写生产资产。
