# PR 全生命周期自动化第一阶段（候选）

本改动不新增正式发布调度，不修改生产选举数据，不改变 stop_new 或 Main Release Protection Disabled。
现有唯一正式发布任务仍是唯一写入/合并入口。

## 新增只读扫描

`python scripts/pr_lifecycle_scan.py --previous reports/pr-backlog/20261215-post-978-lifecycle-inventory.json --out /tmp/pr-inventory.json`

完整 REST Link 分页获取 Open、Merged、Closed，固定扫描前后 main，重复编号或 main 漂移直接失败。输出保留每个 PR 的固定 head、base、branch、GitHub 状态及 merge SHA。滚动 REST 快照不是事务，缺失编号不推断为关闭。

- unchangedHead：仅可用于定位此前已验收的原件复放缓存，不代表此前已验收。
- needsSourceReview：新增或 head 变化，优先查阅原件及研究包。
- needsFormalRecheck：main 或 GitHub 状态变化时重新核验正式成果；第一阶段保守重查，不自动复用正式裁定。
- missingFromScan：异常待复核，不自动关闭。
- openRelease：核对唯一正式发布入口。
- safeForMutation 始终 false。

Actions 工作流在 main push 后自动扫描，在候选及正式 PR 中只运行专项测试；每次成功扫描生成 30 天保留的 inventory artifact，下次优先取上次成功 artifact。恢复失败才使用已提交的历史基线。没有仓库写权限、不执行研究包代码、不修改任务库、不关闭 PR、不触发合并或部署。保留现有全站正式检查。

## 下一阶段

将已独立验收的固定 head、原件证据、生产文件依赖及发布回执放入独立追加式台账；只有生产依赖和原件指纹仍相同且规则版本未变才复用验收；按逐键差集生成批量结案候选，严格区分研究归档和数据补齐。再经主 Chat 独立核验、试运行及权限验证后引入可写的结案执行器。当前不得把扫描数量作为已处理数量。

主 Chat 继续在 #901 认领、验收和串行发布；蛋卷保持 stop_new，复用原研究 PR。
