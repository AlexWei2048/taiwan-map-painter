# 村里专项完整度审计

单独统计，不改变上级核心完整度。应有村里数与当届边界未核时，完整度为未知。参考匹配只用于定位。

| 数据集 | 原始单元 | 单村里 | 合并单元 | 票格 | 参考匹配 | 当届准确边界 |
|---|---:|---:|---:|---:|---:|---:|
| 2026-mayor-regional | 1076 | 1076 | 0 | 3376 | 1073 | 0 |
| 2024-legislative-mountain | 7814 | 7689 | 125 | 78140 | 7667 | 0 |
| 2024-legislative-party | 7738 | 7727 | 11 | 123808 | 7702 | 0 |
| 2024-legislative-plains | 7812 | 7690 | 122 | 70308 | 7668 | 0 |
| 2024-legislative-regional | 7738 | 7727 | 11 | 32610 | 7702 | 0 |
| 2024-president-regional | 7738 | 7727 | 11 | 23214 | 7702 | 0 |
| 2022-mayor-regional | 7735 | 7727 | 8 | 31216 | 7702 | 0 |
| 2020-president-regional | 7737 | 7710 | 27 | 23211 | 7656 | 0 |
| 2016-president-regional | 7825 | 7799 | 26 | 23475 | 7575 | 0 |

缺口逐县市→乡镇→村里见 `village-completeness.json`；村里级原始行保留 `boundaryStatus`、`verification`、`comparability`。乡镇认领任务见 `village-backfill-queue.json`。三源记录与差异裁定见 `sources/villages/`。
