# 主 Chat 验收交接：新竹市两票种 14 组原印明确零

基线 `5959ce39ca53ea94c473b98d9382da913179f27e`；PR #826 原头 b10a80b。2026-11-28 第6区平地8组、第7区山地6组，各1所，共56个四项统计字段。只报原印统计单元；不是法定辖里、边界、投票所映射或新增候选票。#761 的220组既有四项逐组复验一致不重提；#868 票种辖里不属于本包；15组原报范围未对应继续隔离。该基线未列本市两票种村里分片及独立原印统计分片；验收前重新检查现行主库与在途发布。

中选会原件在包内 gzip，解压 SHA-256 与 manifest 的 memberSha256 一致。TaiwanVotes CSV 在 reference-inputs.tsv 及 metrics-and-source.json 中有固定访问路径和哈希，候选有物理行；它只核对候选票和标签，不是四项或辖区独立证据。政大未查到/确认无记录的结论均未下，状态 unchecked。

复现：在包目录下运行原 `bash fetch-inputs.sh && python verify-county.py && python reconcile-north.py`（Python + xlrd）；用最新底本的 `reports/village-backfill-queue.json` 与 `assets/village-precincts/2026-council-reporting-intake.json` 放到单独基线目录，后者文件名 `intake.json`。运行 `python prepare-intake.py <底本SHA> <基线目录> <候选输出目录>`，比对两票种候选、原件、对账与 manifest；最新主库若已有同县分片则脚本拒绝，交主 Chat 逐键复查。仅适用原印统计专用导入器。已重放718所×票种，旧四份输出字节一致，两次生成一致，v2 validate通过；不表示正式验收。
