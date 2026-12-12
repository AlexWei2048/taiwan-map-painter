# 村里专项完整度审计

单独统计，不改变上级核心完整度。应有村里数与当届边界未核时，完整度为未知。参考匹配只用于定位。

| 数据集 | 原始单元 | 单村里 | 合并单元 | 票格 | 参考匹配 | 当届准确边界 |
|---|---:|---:|---:|---:|---:|---:|
| 2026-council-regional | 1773 | 1766 | 7 | 17080 | 1764 | 0 |
| 2026-mayor-regional | 2849 | 2842 | 7 | 9435 | 2837 | 0 |
| 2026-township-regional | 1773 | 1766 | 7 | 4399 | 1764 | 0 |
| 2024-legislative-mountain | 7814 | 7689 | 125 | 78140 | 7688 | 0 |
| 2024-legislative-party | 7738 | 7727 | 11 | 123808 | 7726 | 0 |
| 2024-legislative-plains | 7812 | 7690 | 122 | 70308 | 7689 | 0 |
| 2024-legislative-regional | 7738 | 7727 | 11 | 32610 | 7726 | 0 |
| 2024-president-regional | 7738 | 7727 | 11 | 23214 | 7726 | 0 |
| 2022-mayor-regional | 7735 | 7727 | 8 | 31216 | 7711 | 0 |
| 2020-president-regional | 7737 | 7710 | 27 | 23211 | 7665 | 0 |
| 2016-president-regional | 7825 | 7799 | 26 | 23475 | 7579 | 0 |

缺口逐县市→乡镇→村里见 `village-completeness.json`；村里级原始行保留 `boundaryStatus`、`verification`、`comparability`。乡镇认领任务见 `village-backfill-queue.json`。三源记录与差异裁定见 `sources/villages/`。

## 分项核验与范围发现

已收录 202 个县市票种批次。重新计算上级小计 36340 项，已存投开票所与统计单元对应 9399 条（按票种计）。原表合并单元 362 个。原表未列村里代码 6479 个。异常 0 项。

可按原表成员整组显示的合并单元 87 个。单独计数，不计入单村里参考匹配、当届准确边界或数据补齐。

定期乡镇及分票种复核任务 3357 项，另有 1088 项届次范围发现。补选按独立场次列出 175 项。目录尚未穷尽，三项均不是缺失村里数。

[分项评价](village-evaluation.json) · [定期任务](village-backfill-queue.json) · [补选任务](village-by-election-queue.json) · [口径与操作](../docs/village-elections.md)
