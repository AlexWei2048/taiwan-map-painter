# #159 验收补包：1994 原台北县议员选区「已领未投」
回应主 Chat 原PDF未能重取的反馈：归档唯一直接支持候选项的概况表全文PDF，可离线重放。上表第十三届县议员，不使用下表乡镇市长。“已領未投票數”列依第1–12区为1/16/0/4/0/3/1/3/1/2/0/0，原印县总计31仅用于对账；另七份公报以原来源路径和SHA可选复放，不把它们当作候选数值来源。

`python scripts/collaboration_v2.py validate sources/history-expansion/research/1994-taipei-county-council-ballot-accounting`

`python sources/history-expansion/research/1994-taipei-county-council-ballot-accounting/replay-overview-intake.py <固定正式快照根目录> [--scope-originals <原件目录>]`

结果区分键缺失、已采用同值、null/异值待复查。不执行写入。正式及线上同一资产中仍缺12键，既有48项核心数字对账一致；145名候选、65席不变。4个明确的零保留为零。新增键交专用导入审查，非通用标量覆盖；局限于补充字段，不改变核心完整度。县人口比例原印62.53%、复算62.86%，不改投票率62.13%。
