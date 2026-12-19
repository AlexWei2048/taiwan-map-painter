# 岛屿调色盘｜积压清理与数据补齐切换检查

这是[协作协议 v2](collaboration-v2.md)阈值和现有值守任务的只读复核入口，不改变发布、数据验收、研究保护或排程权限。

每轮先完成仍在途的唯一发布和核验，完整分页清点 GitHub 开放 PR，复取 main。将实际开放的研究 PR（含已经核验但仍未关闭者）、实际 ready 计数、上一轮模式及本轮独立检查输入：

```sh
python3 scripts/collaboration_v2.py phase <本轮快照JSON>
```

JSON 字段：`main`、分页后复取的 `observedMain`、`paginationComplete`、`openResearch`、`ready`、`previousMode`（`stop_new` / `replenish` / `drain`）与 `resumeChecks`。后者四项仅在实际复核通过时填 true：`readyIntakeClear`（无待交的可入库成果）、`feedbackClear`（已处理验收反馈）、`residualsTracked`（余项均已追踪）、`policyAllows`（现行规则允许）。未知 ready 写 null，不将看板快照或推荐草稿当实际计数。

- 停止新增后，只有研究开放少于 10 件、ready 少于 5 件、全量清点并确认上述四项，才恢复按原件已就绪、易获取、能批量处理的顺序补数据。每轮继续检查并批量验收已经存在及新到的 PR；不等待清零。
- 恢复后达到 20 件研究 PR 或 10 件 ready，优先消化积压；达到 50 件研究 PR 立即停止新增常规研究。数据增量凭上线核验计数；不把归档或结案当作数据补齐。
- main 不一致、分页不全、计数不明、恢复有待核项时不开放常规研究。把本轮判定、原因和执行断点记入 #901。不改变定时频率，不新设并行任务。判定始终 `safeForMutation: false`，不会调用 GitHub 写接口或批准发布。
