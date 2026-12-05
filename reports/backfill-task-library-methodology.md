# 数据补全任务库

统一审核发布流程从同一次扫描生成 data-completeness、data-backfill-priority、backfill-task-library（JSON/CSV）。后两者分别兼容原任务行和按字段拆分的稳定ID任务。仅当扫描无读取错误、版本一致且专项验收通过才发布；主分支变化时拒绝旧版本提交。

P0：核心数据冲突、1994议员缺项、读取失败；P1：1994乡镇市区长；P2：乡镇明细及投票统计；P3：名录、边界、来源等核验；P4：候选人性别与当届现任。这些分类仅供筛选，不是固定执行顺序；按证据充分性、原件可得性、修复成本与实际增益由易到难动态选批。选举人男女分项排除。

sources/backfill-research-ledger.json 按 taskId 持久保存人工检索记录（checkedSources、locator、decision、acceptance 等），生成时保留；旧任务消失但有研究记录的保留在 inactiveLedger，不自动标为已解决。已有专项研究仍在原档，不声称已迁入每条任务。

本轮未改任何原始选举结果。完整度报告通过后仍须独立处理全站回归失败；审计任务数不是缺失候选人数。
2026-12-03 用户明确范围：已领未投票数（issued_not_cast）、发出票数（issued_ballots）、剩余选票数（unused_ballots）均不属于完整度任务，不主动查找、补录或计作成果。既有核实原始记录保留，上一批29条台北县票券数值不得再算作范围内修复量。选举人数、投票人数、有效票、无效票及候选人身份仍须核验，不放松既有质量标准。两个任务生成器按 sources/backfill-priority.json 排除此类字段，并用专项回归测试验证混合缺项仍保留必需字段。

## 定期选举与补选独立任务队列（2026-12-03）

- 定期选举：`reports/backfill-task-library.json` / `reports/backfill-task-library.csv`，旧任务ID与 `sources/backfill-research-ledger.json` 不变；只读取定期选举 issues 和矩阵 offices，补选摘要不进入计数。旧行级优先队列 `reports/data-backfill-priority.json` 同样仅用于定期选举。
- 补选：`reports/by-election-backfill-queue.json` / `reports/by-election-backfill-queue.csv`，由 `node scripts/build_by_election_backfill_queue.cjs` 直接读取补选资产，独立生成专项完整度和队列，按场次ID（含日期）+字段稳定去重，人工研究独立保存在 `sources/by-election-backfill-research-ledger.json`。缺完整票表的场次先排票表任务，后续字段待取得票表再重审；历史目录总量未知，不得算作100%。
- 两队列的任务粒度、分母及优先级独立，不相加、不互相抵扣、不自动关闭不在当前审计的研究记录。定期选举报告可保留补选独立摘要链接供兼容查看，不参与定期选举统计。任何一类读取失败不得记为另一类缺失。
- 补选独立刷新工作流 `by-election-backlog.yml` 仅提交补选三份报告；定期选举工作流不提交补选报告。专项隔离测试 `tests/election-queue-isolation.test.cjs` 覆盖任务ID、数量、研究记录、输入混用与不适用层级。


### 1990扩展档案任务补充
[1990专项任务](history-expansion-1990-task-supplement.json)记录本轮仍待取得的字段，与标准审计生成队列分开；不把名册、单乡统计或不适用格算作完整票表。后续扩展审计纳入时按实际投票日与字段去重。


## 统一选举数据规范（2026-12-05）
见 [统一规范](../docs/election-data-standard.md) 和 [机器规则](../config/election-data-requirements.json)。省长、省议员、代表六个定期届次复用网页专项覆盖接口进入矩阵和任务生成，未明确妇保适用制度列待核。任务统计为范围／字段，不代表人数；既有研究保留。补选扩展专项与1989增额民代仍需后续接入独立队列，不把目录未知视为缺档。

### 2026-12-05 原台中县、市及花莲早期档案续接
整合蛋卷 #56/#58/#61：原台中县三场县级四项统计12值，原县55名、原市43名届期议员名册分列；清水、龙井、大里、西螺、光复五地乡镇长当选线索，清水5名候选姓名与当选人20,218票。花莲1990既有12项统计补原图复核，新增10区33名正式当选人姓名及性别、17条明确推荐（非全体候选票表）。1989花莲增额民代合计证据保留，不重录旧票数。原台中乡镇长日期原印2月20日，依中选会及地方志采用1月20日；台中和西螺年报原图未取得。统一早期地方选举网页与自动审计加载器，修复审计漏载花莲、南投、云林、桃园及1989两市议员；新增字段任务，未开放未核地图。详见 `reports/history-expansion-central-1989-1990-integration.json`。
