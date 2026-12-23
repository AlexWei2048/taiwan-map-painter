# 数据完整性审计

数据基准：`1dcb7a6a9502cc14b999ebbdaba18f74765e46b9`。行数为任务记录数，非缺失候选人总数。

## 状态

- conflict: 51
- unverified: 837
- partial: 239
- missing: 948
- not_applicable: 6

## 未裁定数据冲突

- 数据冲突：51

原始异文留档，已裁定项不应继续作为活跃冲突。三源无固定排序；一致默认采信，部分缺失或冲突按证据裁定，均无记录主动外查，证据不足保留待核。

## 字段

- incumbent_at_election: 648
- candidate_results: 246
- gender: 184
- party: 177
- source_verification: 146
- council_town_returns: 134
- ballots_cast: 91
- invalid_votes: 91
- independent_roster: 78
- town_returns: 75
- registered_voters: 70
- historical_boundary: 67
- elected: 54
- turnout: 49
- source_conflict: 41
- reserved_seats_original_notice: 36
- county_returns: 25
- direct_identity_review: 25
- council_town_statistics: 21
- ballot_number: 11
- town_turnout: 8
- reserved_seats: 5
- geographic_electorate_temporal_anomaly: 5
- minority_town_returns: 4
- minority_turnout: 4
- district_scope: 4
- votes: 2
- reserved_seats_mountain: 2
- reserved_seats_plains: 2
- reserved_seats_list_original: 2
- regional_town_printed_vote_verification: 2
- geographic_possible_row_swap: 2
- valid_votes: 1
- district_turnout: 1
- regional_town_candidate_transposition: 1
- local_turnout_residual: 1
- regional_town_returns: 1
- minority_incumbent: 1

## 年度覆盖

| 年份 | 类别 | 票种 | 选区 | 候选记录 | 地理统计组 |
|---|---|---|---:|---:|---|
| 1993 | mayor | regional | 23 | 77 | {} |
| 1994 | council | regional | 156 | 1937 | {} |
| 1994 | council | indigenous | 2 | 13 | {} |
| 1994 | mayor | regional | 2 | 9 | {} |
| 1994 | township | regional | 105 | 232 | {} |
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
| 1994 | township | provisional_roster | 105 | — | {"provisionalExpectedContests":319,"missingCompleteReturns":214} |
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

已确认 167 场，候选人票表 133 / 167，投票概况 119 / 167，已核验分乡镇明细 46 / 78 个适用场次。适用场次不含本级即乡镇的乡镇市区长补选。完整历史目录的应有总量仍未知，不据缺项认定未举行。

逐场核验与待补优先级见 [补选完整度报告](by-election-completeness.json)。

另列台湾省议员已发现补选 2 场，完整历史目录总量未知。专项待办见 [台湾省议员补选完整度](provincial-council-by-election-completeness.json)。
