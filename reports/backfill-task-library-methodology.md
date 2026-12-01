# 数据补全任务库

统一审核发布流程从同一次扫描生成 data-completeness、data-backfill-priority、backfill-task-library（JSON/CSV）。后两者分别兼容原任务行和按字段拆分的稳定ID任务。仅当扫描无读取错误、版本一致且专项验收通过才发布；主分支变化时拒绝旧版本提交。

P0：核心数据冲突、1994议员缺项、读取失败；P1：1994乡镇市区长；P2：乡镇明细及投票统计；P3：名录、边界、来源等核验；P4：候选人性别与当届现任。来源冲突优先于普通缺项，身份字段最后处理。选举人男女分项排除。

sources/backfill-research-ledger.json 按 taskId 持久保存人工检索记录（checkedSources、locator、decision、acceptance 等），生成时保留；旧任务消失但有研究记录的保留在 inactiveLedger，不自动标为已解决。已有专项研究仍在原档，不声称已迁入每条任务。

本轮未改任何原始选举结果。完整度报告通过后仍须独立处理全站回归失败；审计任务数不是缺失候选人数。