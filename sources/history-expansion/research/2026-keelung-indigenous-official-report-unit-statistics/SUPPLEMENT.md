# 基隆第 8、9 区九个原印统计单元，候选待验
原研究固定 `8431e88a68bab8533ae165f8d32f0522a1a6231f`；当前 main `a1045b2e2fdfc67e080d4f26afc8848acc300b04`。九组证据从旧隔离清单转为独立候选，拟只添原印统计层。票格是控制值；旧 #762 的部分范围不是被更正为新值，不能在跨来源同村名时相加、覆盖或把差额视作新增选票。#873/#777 已由主 Chat 认领逐所层，九组不追加到该逐所发布批、不新建研究 PR。
 
同指纹官方全国 ZIP 基隆表 3-2，按第3行号次映射两区候选 ID。原表与 #918 当前正式控制层 576 所×票种逐物理行、票格与四项相同。9 组共39 所×票种，比对旧子集每所及旧统计、新增所见原组成员及原值；TaiwanVotes 同原印票格对齐不证明独立选务，政大不作未取得声明。现行两份报告层在 main/Pages 同字节，已上线121组所键不重。32组范围差异保持隔离。山地与平地砂子里的旧340/22票分别是小范围值，对应原表381/34票留作原印完整单元，不覆写旧小范围，不拆分。
 
复验：临时目录放 `all.zip`；`pr/` 放当前目录旧 `metrics-and-source.json`、`partial-unit-replacements.json.gz`、`held-scope-and-group-differences.json.gz`；`main/` 保存 `sources/villages/2026-council-reporting-control-917.json` 为 `control.json`，另两份 `assets/village-precincts/2026-council-reporting-10017-{plains,mountain}.json` 原名保留；`live/` 保存同两份实际 Pages。安装 xlrd 后 `python prepare-supplement.py <临时目录>` 即重生 `supplement.json`。尚非生产验收，不改正式数据、不分配村里 ID。
