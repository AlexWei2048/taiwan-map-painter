# 数据完整性审计

数据基准：`9393081b4c89dede22fbb45cdcaa34c544e8ae1f`。行数为任务记录数，非缺失候选人总数。

## 状态

- unverified: 801
- conflict: 76
- missing: 1063
- partial: 239
- not_applicable: 6

## 字段

- incumbent_at_election: 766
- candidate_results: 247
- gender: 186
- party: 176
- source_verification: 146
- council_town_returns: 134
- ballots_cast: 93
- invalid_votes: 93
- independent_roster: 78
- town_returns: 74
- registered_voters: 70
- historical_boundary: 63
- source_conflict: 58
- elected: 53
- turnout: 49
- reserved_seats_original_notice: 45
- direct_identity_review: 25
- council_town_statistics: 21
- ballot_number: 12
- town_turnout: 8
- district_scope: 8
- reserved_seats: 5
- minority_town_returns: 4
- minority_turnout: 4
- reserved_seats_mountain: 2
- reserved_seats_plains: 2
- regional_town_printed_vote_verification: 2
- valid_votes: 1
- district_turnout: 1
- reserved_seats_list: 1
- regional_town_candidate_transposition: 1
- local_turnout_residual: 1
- regional_town_returns: 1
- minority_incumbent: 1
- reserved_seats_list_original: 1

## 年度覆盖

| 年份 | 类别 | 票种 | 选区 | 候选记录 | 地理统计组 |
|---|---|---|---:|---:|---|
| 1993 | mayor | regional | 23 | 77 | {} |
| 1994 | council | regional | 156 | 1937 | {} |
| 1994 | council | indigenous | 2 | 13 | {} |
| 1994 | mayor | regional | 2 | 9 | {} |
| 1994 | township | regional | 104 | 231 | {} |
| 1994 | council | plains | 13 | 66 | {} |
| 1994 | council | mountain | 26 | 65 | {} |
| 1997 | mayor | regional | 23 | 80 | {} |
| 1998 | council | regional | 161 | 2008 | {} |
| 1998 | council | indigenous | 2 | 10 | {} |
| 1998 | mayor | regional | 2 | 7 | {} |
| 1998 | council | mountain | 30 | 80 | {} |
| 1998 | council | plains | 14 | 69 | {} |
| 1998 | township | regional | 319 | 827 | {} |
| 2001 | mayor | regional | 23 | 88 | {} |
| 2002 | council | regional | 160 | 2123 | {} |
| 2002 | council | indigenous | 2 | 12 | {} |
| 2002 | mayor | regional | 2 | 7 | {} |
| 2002 | council | mountain | 30 | 85 | {} |
| 2002 | council | plains | 16 | 67 | {} |
| 2002 | township | regional | 319 | 881 | {} |
| 2005 | council | regional | 149 | 1558 | {} |
| 2005 | council | mountain | 30 | 66 | {} |
| 2005 | council | plains | 17 | 65 | {} |
| 2005 | mayor | regional | 23 | 76 | {} |
| 2005 | township | regional | 319 | 788 | {} |
| 2006 | council | regional | 11 | 174 | {} |
| 2006 | council | indigenous | 2 | 6 | {} |
| 2006 | mayor | regional | 2 | 11 | {} |
| 2009 | council | regional | 105 | 838 | {} |
| 2009 | council | mountain | 25 | 54 | {} |
| 2009 | council | plains | 14 | 43 | {} |
| 2009 | mayor | regional | 17 | 54 | {} |
| 2009 | township | regional | 211 | 470 | {} |
| 2010 | council | regional | 57 | 595 | {} |
| 2010 | council | mountain | 7 | 25 | {} |
| 2010 | mayor | regional | 5 | 14 | {} |
| 2010 | council | plains | 5 | 26 | {} |
| 2014 | council | regional | 164 | 1444 | {} |
| 2014 | township | mountain | 6 | 20 | {} |
| 2014 | council | mountain | 32 | 79 | {} |
| 2014 | mayor | regional | 22 | 84 | {} |
| 2014 | council | plains | 21 | 77 | {} |
| 2014 | township | regional | 198 | 470 | {} |
| 2018 | council | regional | 159 | 1569 | {} |
| 2018 | township | mountain | 6 | 19 | {} |
| 2018 | council | mountain | 33 | 98 | {} |
| 2018 | mayor | regional | 22 | 93 | {} |
| 2018 | council | plains | 22 | 84 | {} |
| 2018 | township | regional | 198 | 523 | {} |
| 2022 | mayor | regional | 22 | 94 | {} |
| 2022 | township | regional | 198 | 489 | {} |
| 2022 | council | regional | 160 | 1524 | {} |
| 2022 | township | mountain | 6 | 20 | {} |
| 2022 | council | plains | 22 | 73 | {} |
| 2022 | council | mountain | 33 | 80 | {} |
| 1994 | council | town_breakdown | 63 | 1033 | {"expectedContests":197,"missingContests":134} |
| 1994 | council | town_statistics | 43 | — | {"expectedTownProfiles":74,"completeTownProfiles":54,"incompleteTownProfiles":20,"partialTownProfiles":20,"knownTownFieldCounts":{"registered_voters":59,"ballots_cast":54,"valid_votes":74,"invalid_votes":54}} |
| 1998 | council | town_breakdown | 207 | 6235 | {"expectedContests":207,"missingContests":0} |
| 1998 | council | town_statistics | 206 | — | {"expectedTownProfiles":797,"completeTownProfiles":796,"incompleteTownProfiles":1,"partialTownProfiles":1,"knownTownFieldCounts":{"registered_voters":796,"ballots_cast":797,"valid_votes":797,"invalid_votes":797}} |
| 2002 | council | town_breakdown | 208 | 6738 | {"expectedContests":208,"missingContests":0} |
| 2002 | council | town_statistics | 208 | — | {"expectedTownProfiles":831,"completeTownProfiles":831,"incompleteTownProfiles":0,"partialTownProfiles":0,"knownTownFieldCounts":{"registered_voters":831,"ballots_cast":831,"valid_votes":831,"invalid_votes":831}} |
| 2005 | council | town_breakdown | 196 | 5043 | {"expectedContests":196,"missingContests":0} |
| 2005 | council | town_statistics | 196 | — | {"expectedTownProfiles":797,"completeTownProfiles":797,"incompleteTownProfiles":0,"partialTownProfiles":0,"knownTownFieldCounts":{"registered_voters":797,"ballots_cast":797,"valid_votes":797,"invalid_votes":797}} |
| 2006 | council | town_breakdown | 13 | 422 | {"expectedContests":13,"missingContests":0} |
| 2006 | council | town_statistics | 13 | — | {"expectedTownProfiles":46,"completeTownProfiles":46,"incompleteTownProfiles":0,"partialTownProfiles":0,"knownTownFieldCounts":{"registered_voters":46,"ballots_cast":46,"valid_votes":46,"invalid_votes":46}} |
| 2009 | council | town_breakdown | 144 | 2720 | {"expectedContests":144,"missingContests":0} |
| 2009 | council | town_statistics | 144 | — | {"expectedTownProfiles":525,"completeTownProfiles":525,"incompleteTownProfiles":0,"partialTownProfiles":0,"knownTownFieldCounts":{"registered_voters":525,"ballots_cast":525,"valid_votes":525,"invalid_votes":525}} |
| 2010 | council | town_breakdown | 69 | 2722 | {"expectedContests":69,"missingContests":0} |
| 2010 | council | town_statistics | 69 | — | {"expectedTownProfiles":435,"completeTownProfiles":435,"incompleteTownProfiles":0,"partialTownProfiles":0,"knownTownFieldCounts":{"registered_voters":435,"ballots_cast":435,"valid_votes":435,"invalid_votes":435}} |
| 2014 | council | town_breakdown | 217 | 5077 | {"expectedContests":217,"missingContests":0} |
| 2014 | council | town_statistics | 217 | — | {"expectedTownProfiles":976,"completeTownProfiles":976,"incompleteTownProfiles":0,"partialTownProfiles":0,"knownTownFieldCounts":{"registered_voters":976,"ballots_cast":976,"valid_votes":976,"invalid_votes":976}} |
| 2018 | council | town_breakdown | 214 | 5605 | {"expectedContests":214,"missingContests":0} |
| 2018 | council | town_statistics | 214 | — | {"expectedTownProfiles":976,"completeTownProfiles":976,"incompleteTownProfiles":0,"partialTownProfiles":0,"knownTownFieldCounts":{"registered_voters":976,"ballots_cast":976,"valid_votes":976,"invalid_votes":976}} |
| 2022 | council | town_breakdown | 215 | 5349 | {"expectedContests":215,"missingContests":0} |
| 2022 | council | town_statistics | 215 | — | {"expectedTownProfiles":976,"completeTownProfiles":976,"incompleteTownProfiles":0,"partialTownProfiles":0,"knownTownFieldCounts":{"registered_voters":976,"ballots_cast":976,"valid_votes":976,"invalid_votes":976}} |
| 1996 | president | regional | 25 | 100 | {} |
| 2000 | president | regional | 25 | 125 | {} |
| 2004 | president | regional | 25 | 50 | {} |
| 2008 | president | regional | 25 | 50 | {} |
| 2012 | president | regional | 22 | 66 | {} |
| 2016 | president | regional | 22 | 66 | {} |
| 2020 | president | regional | 22 | 66 | {} |
| 2024 | president | regional | 22 | 66 | {} |
| 1992 | legislative | mountain | 1 | 9 | {} |
| 1992 | legislative | plains | 1 | 9 | {} |
| 1992 | legislative | regional | 27 | 330 | {} |
| 1992 | legislative | party | 1 | 15 | {} |
| 1992 | legislative | regional | — | — | {"national":1,"county":25,"district":27,"town":363} |
| 1992 | legislative | plains | — | — | {"national":1,"county":23,"district":1,"town":359} |
| 1992 | legislative | mountain | — | — | {"national":1,"county":24,"district":1,"town":363} |
| 1992 | legislative | party_list_nominee | — | 46 | {} |
| 1992 | legislative | overseas_nominee | — | 9 | {} |
| 1995 | legislative | mountain | 1 | 9 | {} |
| 1995 | legislative | plains | 1 | 9 | {} |
| 1995 | legislative | regional | 27 | 314 | {} |
| 1995 | legislative | party | 1 | 7 | {} |
| 1995 | legislative | regional | — | — | {"national":1,"county":25,"district":27,"town":369} |
| 1995 | legislative | plains | — | — | {"national":1,"county":25,"district":1,"town":369} |
| 1995 | legislative | mountain | — | — | {"national":1,"county":25,"district":1,"town":369} |
| 1995 | legislative | party_list_nominee | — | 55 | {} |
| 1995 | legislative | overseas_nominee | — | 11 | {} |
| 1998 | legislative | mountain | 1 | 9 | {} |
| 1998 | legislative | plains | 1 | 6 | {} |
| 1998 | legislative | regional | 29 | 382 | {} |
| 1998 | legislative | party | 1 | 12 | {} |
| 1998 | legislative | regional | — | — | {"national":1,"county":25,"district":29,"town":369} |
| 1998 | legislative | plains | — | — | {"national":1,"county":25,"district":1,"town":369} |
| 1998 | legislative | mountain | — | — | {"national":1,"county":25,"district":1,"town":369} |
| 1998 | legislative | party_list_nominee | — | 87 | {} |
| 1998 | legislative | overseas_nominee | — | 14 | {} |
| 2001 | legislative | mountain | 1 | 12 | {} |
| 2001 | legislative | plains | 1 | 9 | {} |
| 2001 | legislative | regional | 29 | 434 | {} |
| 2001 | legislative | party | 1 | 13 | {} |
| 2001 | legislative | regional | — | — | {"national":1,"county":25,"district":29,"town":369} |
| 2001 | legislative | plains | — | — | {"national":1,"county":25,"district":1,"town":369} |
| 2001 | legislative | mountain | — | — | {"national":1,"county":25,"district":1,"town":369} |
| 2001 | legislative | party_list_nominee | — | 108 | {} |
| 2001 | legislative | overseas_nominee | — | 21 | {} |
| 2004 | legislative | mountain | 1 | 9 | {} |
| 2004 | legislative | plains | 1 | 9 | {} |
| 2004 | legislative | regional | 29 | 368 | {} |
| 2004 | legislative | party | 1 | 10 | {} |
| 2004 | legislative | regional | — | — | {"national":1,"county":25,"district":29,"town":368} |
| 2004 | legislative | plains | — | — | {"national":1,"county":25,"district":1,"town":368} |
| 2004 | legislative | mountain | — | — | {"national":1,"county":25,"district":1,"town":368} |
| 2004 | legislative | party_list_nominee | — | 88 | {} |
| 2004 | legislative | overseas_nominee | — | 20 | {} |
| 2008 | legislative | mountain | 1 | 7 | {} |
| 2008 | legislative | plains | 1 | 5 | {} |
| 2008 | legislative | regional | 73 | 283 | {} |
| 2008 | legislative | party | 1 | 12 | {} |
| 2008 | legislative | regional | — | — | {"national":1,"county":25,"district":73,"town":368} |
| 2008 | legislative | plains | — | — | {"national":1,"county":25,"district":1,"town":368} |
| 2008 | legislative | mountain | — | — | {"national":1,"county":25,"district":1,"town":368} |
| 2008 | legislative | party | — | — | {"national":1,"county":25,"town":368} |
| 2008 | legislative | party_list_nominee | — | 128 | {} |
| 2012 | legislative | mountain | 1 | 6 | {} |
| 2012 | legislative | plains | 1 | 10 | {} |
| 2012 | legislative | regional | 73 | 267 | {} |
| 2012 | legislative | party | 1 | 11 | {} |
| 2012 | legislative | regional | — | — | {"national":1,"county":22,"district":73,"town":368} |
| 2012 | legislative | plains | — | — | {"national":1,"county":22,"district":1,"town":368} |
| 2012 | legislative | mountain | — | — | {"national":1,"county":22,"district":1,"town":368} |
| 2012 | legislative | party | — | — | {"national":1,"county":22,"town":368} |
| 2012 | legislative | party_list_nominee | — | 127 | {} |
| 2016 | legislative | mountain | 1 | 10 | {} |
| 2016 | legislative | plains | 1 | 13 | {} |
| 2016 | legislative | regional | 73 | 354 | {} |
| 2016 | legislative | party | 1 | 18 | {} |
| 2016 | legislative | regional | — | — | {"national":1,"county":22,"district":73,"town":368} |
| 2016 | legislative | plains | — | — | {"national":1,"county":22,"district":1,"town":368} |
| 2016 | legislative | mountain | — | — | {"national":1,"county":22,"district":1,"town":368} |
| 2016 | legislative | party | — | — | {"national":1,"county":22,"town":368} |
| 2016 | legislative | party_list_nominee | — | 179 | {} |
| 2020 | legislative | mountain | 1 | 11 | {} |
| 2020 | legislative | plains | 1 | 10 | {} |
| 2020 | legislative | regional | 73 | 410 | {} |
| 2020 | legislative | party | 1 | 19 | {} |
| 2020 | legislative | regional | — | — | {"national":1,"county":22,"district":73,"town":368} |
| 2020 | legislative | plains | — | — | {"national":1,"county":22,"district":1,"town":368} |
| 2020 | legislative | mountain | — | — | {"national":1,"county":22,"district":1,"town":368} |
| 2020 | legislative | party | — | — | {"national":1,"county":22,"town":368} |
| 2020 | legislative | party_list_nominee | — | 216 | {} |
| 2024 | legislative | mountain | 1 | 10 | {} |
| 2024 | legislative | plains | 1 | 9 | {} |
| 2024 | legislative | regional | 73 | 309 | {} |
| 2024 | legislative | party | 1 | 16 | {} |
| 2024 | legislative | regional | — | — | {"national":1,"county":22,"district":73,"town":368} |
| 2024 | legislative | plains | — | — | {"national":1,"county":22,"district":1,"town":368} |
| 2024 | legislative | mountain | — | — | {"national":1,"county":22,"district":1,"town":368} |
| 2024 | legislative | party | — | — | {"national":1,"county":22,"town":368} |
| 2024 | legislative | party_list_nominee | — | 177 | {} |
| 2026 | mayor | regional | 22 | 81 | {} |
| 2026 | council | regional | 161 | 1315 | {} |
| 2026 | council | plains | 23 | 66 | {} |
| 2026 | council | mountain | 37 | 112 | {} |
| 2026 | township | regional | 204 | 475 | {} |
| 2026 | council | town_statistics | 221 | — | {"expectedTownProfiles":1053,"completeTownProfiles":1053,"incompleteTownProfiles":0,"partialTownProfiles":0,"knownTownFieldCounts":{"registered_voters":1053,"ballots_cast":1053,"valid_votes":1053,"invalid_votes":1053}} |
| 1994 | township | provisional_roster | 104 | — | {"provisionalExpectedContests":319,"missingCompleteReturns":215} |
| 1989 | legislative | secondary_staging | 34 | 302 | {} |
| 1994 | governor | specialized_coverage | — | — | {"countyEntries":21,"scope":"see matrix; mixed list and direct records are not a common denominator"} |
| 1989 | provincial-council | specialized_coverage | — | — | {"countyEntries":21,"scope":"see matrix; mixed list and direct records are not a common denominator"} |
| 1994 | provincial-council | specialized_coverage | — | — | {"countyEntries":21,"scope":"see matrix; mixed list and direct records are not a common denominator"} |
| 1991 | national-assembly | specialized_coverage | — | — | {"countyEntries":25,"scope":"see matrix; mixed list and direct records are not a common denominator"} |
| 1996 | national-assembly | specialized_coverage | — | — | {"countyEntries":25,"scope":"see matrix; mixed list and direct records are not a common denominator"} |
| 2005 | national-assembly | specialized_coverage | — | — | {"countyEntries":25,"scope":"see matrix; mixed list and direct records are not a common denominator"} |

## 扫描错误
无。

## 限制
- 选举人男女分项不属于产品必需数据；仅审计候选人（含副职、不分区、侨选）的逐人性别，后台已核实选举人性别资料保留但不计缺口。
- 扫描现有记录，不等于外部原始名册全量核对。
- 地图边界仅列已知问题及范围缺项，未运行所有浏览器地图。
- 2026已发布的暂定计票结果照常检查；未发布的正式确认及旧制独立政党票不计为缺失。
- 候选记录按选区计数，重复参选组合不等于独立自然人数。
- 未重新查阅所有官方原件；未扫描错误独立记录。
- 议员乡镇候选人得票及乡镇投票统计分开扫描，均不等同选区级候选人票表缺档；金门部分票表仍另列。
- 1994乡镇市区长逐乡镇待补清单详见 reports/1994-township-backfill-queue.json；319区为相邻届次参照名录，仍待当届公告核定。

## 复现
`python scripts/audit_data_completeness.py`（需 Node.js；不修改原始数据）。

## 补选完整度（独立评价）

已确认 167 场，候选人票表 133 / 167，投票概况 119 / 167，已核验分乡镇明细 45 / 78 个适用场次。适用场次不含本级即乡镇的乡镇市区长补选。完整历史目录的应有总量仍未知，不据缺项认定未举行。

逐场核验与待补优先级见 [补选完整度报告](by-election-completeness.json)。

另列台湾省议员已发现补选 2 场，完整历史目录总量未知。专项待办见 [台湾省议员补选完整度](provincial-council-by-election-completeness.json)。



## 1998年共享妇保补录与2020/2024乡镇统计审计校正（2026-11-25）

- 依据2009、2014、2018年当届选举公告，校正24组、90个少数民族议员选区的共享妇女保障名额，消除86条待核实项，修正4条此前单区记录。正数共享名额不重复算入各个选区，零席共享组明确标记0。公告原始链接随数据存储。
- 1998年花莲县平地、台东县平地及山地3组共享妇女保障名额，依据当届适用法制及历史结果注释交叉核对，新增12个选区成员记录。该年合计24个共享组成员选区及14个有来源的单区零席记录，共38条；正数共享名额仅在组层级计算，不重复分配至各成员选区。 1998年三组的总应选席次分别为7、8、5席，按1998年旧制（1–4席0名、5–14席1名、15–24席2名）各设1个共享妇女保障名额；共享名额仅记录在组层级，不分摊至每个成员选区。
- 2008、2012、2016年各补12个跨选区乡镇投票统计，按原始投票所与选区乡镇小计双向汇总、独立候选人得票和县市四字段总数核对。
- 中选会原始elbase/elprof镜像另恢复2004年11条及2008年3条乡镇统计，均有原始行政代码、候选人票数与县市合计验证。共新增50条乡镇统计。
- 2020、2024年区域民代各368个乡镇市区投票概况已存于对应turnout JSON，按中选会原始elbase/elprof、乡镇候选人有效票与县市四字段总数逐项对账；本轮重新生成完整性报告，避免把已存在的乡镇统计继续列为缺失。

## 优先冲突及待核事项修正（2026-11-25）
- 2018年台北市长12区共60条重计后候选人得票取自中选会原始CSV的GitHub镜像，并与1563个投开票所逐候选人加总、四项分区统计、VoteTW重计票表及法院核定全市总票一致。原投票日记录保留在源档，55条票数修正，地图、表格、导出和审计统一采用重计版本。
- 2004年无党团结联盟5人不分区提名排序依据中选会第339次会议及当年报道核实，未改变当选或票数。

## 2026-12-09 补选增量验收（次级票表，正式统计仍待核）
- 瑞芳镇长（2008）、高雄市少数民族（合设）议员（2000）、宜兰市长（1996）补存候选票合计计算值14,115、2,067、29,315；非原始有效票清册。补选部分统计场次13→15（宜兰原有部分统计），已确认场次167、完整票表133、投票概况119及103项待办不变。1999屏东三个候选人任职旁证接入，不提升正式当选状态。
- 任务增量及来源见 [验收交接](research-handoffs/20261209-byelection-partial-totals-main-review.md) 和 [任务记录](research-handoffs/20261209-byelection-partial-totals-task-delta.json)。桃园县证据重放改为原位更新；趋势源指纹在上次自动重生成后已与实际资产一致。完整重跑结果以新提交的 GitHub Actions 为准。
