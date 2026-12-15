# PR 增量验收缓存与结案预检（第二阶段候选）

本阶段与 #980 的只读生命周期扫描衔接，不新增正式发布调度，不改变 stop_new、Main Release Protection Disabled 或现有四队列。只读 workflow 在 main 上的生命周期扫描成功后自动执行，非 PR 研究脚本不被执行；没有写权限。候选 PR 只执行专项测试，最终仍需进入唯一 release PR。

## 可信验收回执

唯一输入是正式 main 上 `reports/pr-backlog/review-cache-v1.json`，首批已迁入两条独立核验的部分范围回执，**不自动导入未经复核的旧台账或推断整项已验收**。由主 Chat 在独立原件复放、逐字段正式数据核对及范围裁定后填充，在唯一正式 release 合并。单条记录格式（下述值为说明，并非实际回执）：

```json
{
  "number": 123,
  "head": "<40位研究head>",
  "reviewActor": "main-chat",
  "reviewId": "<实际独立审核回执定位>",
  "scope": "data",
  "taskKeys": ["<队列:任务键:字段>"],
  "remaining": [],
  "disposition": "verified",
  "dependencies": [
    {"kind":"rule","path":"AGENTS.md","blob":"<40位Git blob SHA>"},
    {"kind":"evidence","path":"sources/...","blob":"<40位Git blob SHA>"},
    {"kind":"production","path":"assets/...","blob":"<40位Git blob SHA>"},
    {"kind":"runtime","path":"history-coverage.js","blob":"<40位Git blob SHA>"},
    {"kind":"audit","path":"reports/...","blob":"<40位Git blob SHA>"}
  ],
  "release": {"mergeSha":"<实际发布SHA>","releasePR":123,"verifyLiveRun":123}
}
```

示例省略其他必需 rule 文件。实际需包含程序 RULES 中全部规则文件及审核范围依赖的每一个证据、数据、加载器、审计文件；不使用占位值。使用 `git rev-parse <commit>:<path>` 获取实际 Git blob SHA。规则或任一相关文件改动即失效，main 改动但全部依赖不变时可复用既有审核，仍须检查来源与回执。审计文件应优先采用可独立保留的范围级真实回执；若共享审计文件变化则保守重查。可在 accepted 状态保留已核证据和 remaining，不得将 accepted 当作已上线。

`scope=research_archive` 专用于研究证据归档，不产生数据结案预检；重合、替代和遗留 PR 在真实证据未确认前由主 Chat 判定。若研究 head 或规则变更、文件缺失、范围不全、没有可信回执均进入 needsReview。

## 运行与解释

`python scripts/pr_review_cache.py --inventory /tmp/inventory.json --out /tmp/review-plan.json`

必须在与 inventory 基线完全一致的本地 main 执行。程序直接从该 commit 读取回执，检查全部依赖 Git blob，不读取 PR 提供的回执，不写仓库。跨 main 仅复用依赖指纹均相同的回执。缺失 PR 编号不视为关闭，存在缺失时不生成任何结案预检。输出的 closurePreflight 只是**下一步需要查证的候选**，不是关闭授权；后续执行器必须验证正式发布祖先、真实 release PR 与 CI、Pages/verify-live 的实际 head、最新 main、PR 当前 head、完整任务范围，并确认数据与证据仍在线。禁止凭回执字符串关闭 PR。当前自动关闭、自动合并和正式入库均未开启。

没有匹配回执的 PR 仍进入审核队列，不代表全部尚未研究或全部数据缺失。命中部分范围时输出 reusePartialReview 及可复用任务键，同时仍保留 needsReview 和 remaining，禁止整PR结案。后续批量迁移有独立验收及上线回执的成果，按真实范围填充依赖。旧台账保留，不覆盖历史记录。后续加入独立发布回执核验器、只读批量结案计划和受控写入执行器。

## 第三阶段：真实发布凭证核验

`python scripts/pr_release_proof.py --inventory /tmp/inventory.json --current-live-run <真实当前main线上核验run> --out /tmp/closure-proof.json --limit 50`。
在具备完整 Git 历史的正式 main 工作区执行。除既有依赖回执外，必须由主 Chat 明确记录 `closureApproved: true` 且全部范围已落实、remaining为空；release 附固定 releaseHead、mergeSha、releasePR、regressionRun、visualRun、pagesRun、verifyLiveRun。程序读取真实 GitHub PR 与工作流/任务状态，校验同仓 release 分支、合并祖先、精确 head、必要检查、Pages 部署和当前 main verify-live，重读 main 与研究 head，拒绝失效凭证。输出只是核验计划，不是写权限。GitHub关闭接口没有预期head条件，尚需落实研究分支互斥/冻结与并发验证后才启用写入。Pages run事件/命名及workflow identity需在真实正式环境验证，不能以测试fixture代替。未增加定时发布调度。

## 第四阶段：历史回执迁移第一批

固定发布 #979 / `a1045b2e2fdfc67e080d4f26afc8848acc300b04`，核实 #189 三姓名及 #337 雾峰统计来源一逻辑字段（两个正式镜像），合计五处存储值。保留独立验收与线上回执、研究head及候选head、证据/生产/加载器/规则/范围审计指纹。两条皆为部分落实，closureApproved=false，剩余范围仍待审，不关闭。历史原样快照 `reports/pr-backlog/20261216-review-cache-migration-batch1.json` 与可更新缓存分离，防止未来增加回执破坏历史回归；当前main依赖变化时缓存仍须重新审核。候选CI回放固定发布树及实际发布凭证。此次迁移没有新增正式选举数据。

## 第五阶段：受控结案执行器（默认只读）

`python scripts/pr_close_batch.py --inventory /tmp/inventory.json --current-live-run <当前main真实线上核验run> --journal /安全持久目录/closure.jsonl --limit 20`

仅从当前正式 main 读可信回执及 `config/pr-closure-policy.json`，重新生成结案预检并重查真实发布凭证；不信任外部计划或研究分支回执。默认 dry-run。只有正式 main 的 applyEnabled 为 true 且显式 --apply，才可调用 GitHub close API。目前 applyEnabled=false；任何 PR 测试、workflow_run 均不得写入。仅同仓 research/*、明确全部数据范围已落实、closureApproved=true 的 PR 可处理；部分成果、研究归档及替代关系不在该写入范围。逐个检查 GitHub 真实 branch lock、enforce_admins、禁强推/删除/分叉同步及精确 ref；协作评论或普通本地锁不能代替服务端冻结。锁配置由独立、唯一主 Chat 发布协调管理；执行器不自动创建、解除或覆盖既有分支规则，更不修改 main 保护。

关闭前再次核实 main、PR head、冻结，持久化 attempt_started 并 fsync；关闭后再次读取状态、head 和冻结。API 超时/失联/漂移停止该批、保存 uncertain；以同一 journal 重启时先重新核验未决项，已关闭且原意图匹配只记 reconciled_closed，不重复关闭；其他人关闭记 already_closed_unattributed。不自动重开、不删除分支、不宣称数据新增。main 或审核依赖变化后未决项须重新裁定，不能静默重放。单批最多50，默认20；文件 flock 仅保护同一主机上的 journal，跨主机必须由唯一主 Chat 调度/共享执行互斥保证，并持久保存 journal。现有正式发布调度不能与写入结案窗口并行。GitHub REST close 本身没有 expected-head CAS；即使锁生效，也需确认管理员不会并发改变保护/主库，故必须完成真实冻结及共享互斥演练后才打开写入开关。访问保护 API 需要具备相应权限，读取失败不绕过。测试通过不等于已在真实 PR 验证写入或冻结。任何运行均不计选举数据增量。

新增 `PR closure rehearsal` 仅在实际当前 main 的 `Verify published map labels` 成功后触发。工作流只读权限、固定线上核验SHA、优先复用同一SHA的生命周期扫描产物，无产物则重新完整扫描；默认不带 --apply，最多20个候选，保留30天只读 journal。浅克隆缺历史时用固定SHA的 GitHub compare 证明祖先关系。此事件工作流不是第二个正式发布调度；尚待正式 main 环境试跑，空 journal 仅表示无可演练的结案候选。
