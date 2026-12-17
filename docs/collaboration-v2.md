# 正式发布执行者 / 蛋卷协作协议 v2（候选，2026-12-14）

> **2026-12-17 发布职责交接（Alex 授权）**：蛋卷是岛屿调色盘唯一正式发布执行者，负责无人值守 PR 积压处理、独立验收、正式入库、唯一 `release/*` PR、合规自动合并及线上核验。主 Chat 可提供只读复核及候选，不另开或推进发布、不开并行发布调度。研究和候选分支仍无生产写入或发布权限。研究结案由现有 main 受控调度器按已验证回执执行，任何角色不得直接推 main 或绕过保护。维持 `stop_new`。本文如与历史分工冲突，以本次交接为准。

本协议补充 AGENTS.md、election-data-standard.md、release-process.md，不替代既有四类队列、研究台账或发布门槛。合并 main 后成为正式规则。研究 PR 不直接修改生产资产或主库公共清单；正式发布执行者 仅维护一个正式 release 分支。

## 任务与状态
沿用既有 taskId；以 queue（regular/by-election/village-regular/village-by-election）、taskId 和明确字段/原统计单元为工作键。保留投票日期、类别、票种、当届区划及版本。认领由共享 GitHub issue 的评论或已存在的研究 PR 记录（作者、时间、期限、scope、base SHA、branch）；先查询所有开放认领/PR，写入后重读，若重叠以最早有效认领为准，后者转为补证。认领默认 24 小时、超期不自动删除证据；续期必须说明进度。认领不是事务锁，正式发布执行者 负责竞争裁定。
状态：open → claimed → researching → ready → reviewing → accepted → staged → merged → deployed → verified → closed。另有 blocked / needs_revision / superseded；均保留原始 taskId、证据和剩余缺口。每次转换记 actor、at、head、reason；accepted 由正式发布执行者 独立复验后记录；关闭仅凭正式数据值、来源定位、发布 SHA、线上核验及剩余字段复查。研究结案（证据归档）不等于缺口结案。旧任务消失绝不自动关闭。

## 研究包与批量 PR
新包置于独立 research/* 分支的 sources/history-expansion/research/<batch>/ 或既有允许的村里研究目录，manifest 文件名 research-package.json。用 config/research-package-v2.example.json 复制填充，原件及表、候选数据、证据、对账、复现脚本、剩余缺口均列相对路径及 SHA-256。原件无法归档则记录 URL、定位、读取状态、原因，不伪造哈希；不得宣称 ready。三源状态 record/no_record/unavailable/unchecked 和原值分别记录，无固定优先级。复现代码只归档，不由带写权限的工作流自动执行；人工审阅后在无凭证、隔离环境重放。候选补丁使用 JSON pointer 指向现有字段，expected 为当前原值（null 与缺键不同）；新增结构、数组重排或大型分片使用项目专用导入器，不套用通用替换。每个候选值必须可追到 evidenceId。对账用独立上级原表和同票种、版本；不得按距离地址推票。
每个关联范围尽量一个研究 PR，多次 commit 更新；准备好完整包才标 ready；已有 legacy PR 继续有效，不要求重新搜集，只在原分支补 manifest/候选数据。正式发布执行者 固定 head SHA 复验，不根据 PR 标题或数字验收。

## 自动化工具（第一阶段）
`python scripts/collaboration_v2.py validate <包目录>` 校验文件、哈希、字段、主源状态、数值对账和候选引用。
`python scripts/collaboration_v2.py plan <包目录> --repo <最新仓库>` 只读预检 JSON 旧值、已吸收值及冲突；重复或旧值变化不自动覆盖。
`python scripts/collaboration_v2.py backlog <PR快照JSON>` 输入 [{number,head,kind,state,taskKeys,createdAt}]（完整分页后获取），统计重复认领及建议工作模式。阈值建议：待验收 research PR ≥20 或 ready ≥10 进入消积压模式；≥50 停止新建常规研究 PR，优先现有原件复放、候选生成、补包。紧急纠错经正式发布执行者 明确认领可例外。低于10且 ready<5 才恢复新研究；阈值可随实际吞吐调整。
`python scripts/collaboration_v2.py selftest` 专项测试。通用工具只做预检，不能代替来源裁定、数据加载器、正式导入或 GitHub CI。旧 PR 识别以固定 head、实际候选值、证据归档、剩余缺口和 release/线上记录交叉验证；仅值一致不证明证据已吸收。

## 发布与度量
正式发布执行者 独立复验并使用现有正式导入器，审计/任务/台账只在唯一 release 分支合并刷新。正式 PR 仍需 release-ready、compare-visuals、最新 main 基线，Pages 与真实线上文件及浏览器核验；Main Release Protection 未验证则暂停合并，不开启 auto-merge，不降低门槛。CI 执行记录按 head/检查类型/attempt 去重；缓存和取消旧运行，不跳过必要检查。
每次发布记录新增必需字段、候选票格、统计格、映射、准确边界各自去重计数；修正值、重复核验、证据归档独立列。采纳率=已验收任务键/已进入验收任务键，注明期间与分母；验收耗时从 ready 至 accepted；积压按状态及年龄；重复 CI 按同一 head 同一检查重复执行计。未线上验证的增量不计线上成果。不可合并四队列分母。

## 第二阶段工具与真实积压基线
- `stage <包目录> --repo <仓库> --approval <正式验收回执JSON> --out <仓库外的新目录>` 生成隔离的候选文件（不写生产库）。回执包含 manifestSha256、reviewHead、reviewer=main-chat（既有工具兼容标识；真实执行者另记 actor=蛋卷）、reason、approvedTargets[{file,pointer}]。必须另行核实回执来源、固定研究head及正式数据最新基线；本工具不提供身份认证，不替代项目专用加载器、正式审计和发布。
- `replay <包目录> --independent <独立取得原件的目录>` 比较原件字节SHA-256，缺件/异文保留。仅校验字节，不能证明独立取证、来源可信或表格抽取准确；正式发布执行者审阅后在无凭证隔离环境复放抽取。
- `branch-check --repo <仓库> --base <最新main SHA> --head <候选SHA>` 用 git merge-tree 预检文本冲突和并行改动路径；无冲突仍须逐键审阅语义。
- `evidence-presence <研究文件路径数组JSON> --repo <仓库> --base <发布SHA> --head <研究SHA>` 对照精确Git blob，不因证据已出现而自动关闭任务。
- `ledger <状态事件数组JSON>` 验证状态转换、角色、验收与发布回执存在性。仅校验结构，实际回执和线上值须由正式发布执行者验证。现阶段以既有四队列/台账为正式来源，事件日志待逐批迁移。
- `backlog reports/collaboration-backlog-20261214.json` 读取真实开放PR快照；标题分类不等于审核，未知任务键不计重复或无重复。2026-12-14新加坡时间，本快照444个开放PR，423个标题标识研究，模式stop_new。须每轮重新获取完整分页，不用历史快照作现行数量。
- 当前允许路径以 scripts/check_research_handoff.py 为准；村里研究亦使用 sources/history-expansion/research/ 独立包及 reports/research-handoffs/，不擅自修改共享生产路径。

共享认领控制台为 [#901](https://github.com/AlexWei2048/taiwan-map-painter/issues/901)。`metrics <事件数组JSON>` 按任务键、字段ID和CI运行/尝试去重；采纳率、验收耗时及实际线上增量必须来自有凭证的事件，未知分母不报告100%。现有旧台账仍需逐批迁移，不自动把报告数字解释为新增数据。
现有 research-handoff CI 读取基线上的可信检查脚本，校验研究路径和 ready manifest；研究中或受阻包只做轻量范围检查，不执行研究分支脚本，旧包暂保留兼容性。


## PR积压管理（候选增补，2026-12-14）
每轮在唯一正式发布检查后获取全部开放 PR；使用 `scripts/pr_backlog_audit.py` 完整 REST 分页，或连接器按非重叠日期分段至每桶不足上限。将时间戳、main、head、任务键、状态、证据与剩余字段记录于 `reports/pr-backlog/`；历史快照不可覆盖。状态仅由固定head、当前main、逐字段正式数据及独立发布回执确认；部分吸收保留原PR及剩余任务，旧快照不能自动结案。未分类、访问失败或证据不明不得推断完成。正式数据增量与PR结案、证据归档分开计量。优先消化已有研究，研究≥50维持stop_new；详见 `reports/pr-backlog/README.md`。审计为只读辅助，不替代四队列、正式研究台账或唯一release门槛；不另设发布调度。
