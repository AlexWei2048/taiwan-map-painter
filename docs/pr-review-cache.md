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
