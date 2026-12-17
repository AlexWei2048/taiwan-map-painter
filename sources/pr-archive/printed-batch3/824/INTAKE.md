# 南投县原印明确零统计候选交接

基线 `0d95edd83047a4998d5fd401f8c6cf4339037c4e`。第6区平地50组，第7–8区山地23组，跨票种共73组292项，95所×票种，20个任务键。所有四项和候选控制票均为原印明确零；不补造数据、不填地图、不替换原有统计。最新版正式两票种分片已有397个原单元，逐所检查 stationIds 及 stationEvidence（含 unresolved），同乡镇的原表名称与合报标签一并检查。原94个报表组中只有73个无上述重叠；其余21个主库命中见 current-main-overlaps.json，保留主库所号、标签交集、原值及候选源行，不从合报中拆出。原96项范围差和原2组部分值替换仍隔离。明德村、鱼池村的24张差票已在独立待核所存在，不重报；0349、0425原地名补证非新增，0353另保持隔离。不重提369组同值。

CEC归档XLS指纹记录于清单。TaiwanVotes仅候选票与标签，既不能独立证实四项，也不能证明法定辖区；政大同口径未核。取证后在隔离目录运行 `python verify-county.py && python reconcile-nantou.py`，并用同一main的 `reports/village-backfill-queue.json`、`assets/village-precincts/2026-council-reporting-intake.json` 和 `assets/village-elections/2026-council-{plains,mountain}/10008.json`（后两票种保存为 plains.json、mountain.json）作独立基线。运行 `python prepare-intake.py <main SHA> <基线目录> <候选输出目录>`。复放992所×票种，旧四份结果逐字节一致；两次候选生成一致，v2结构校验通过。不表示正式验收。
