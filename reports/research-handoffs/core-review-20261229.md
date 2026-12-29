# 岛屿调色盘核心完整度复核 · 2026-12-29

基线 [eb463a63](https://github.com/AlexWei2048/taiwan-map-painter/tree/eb463a63013edd7a89c3169b88bc26a5f8c21165)。线上 reports/data-completeness.matrix.json 的 Git blob 为 b29636c52cb3b83675e84365f05531b766308664，与主线相同。报告内部 revision 为 494c3a57dc9f2ef685d684962cec31bb38ff2148。八类定期选举读取错误为零。仅作候选交接，未改变线上状态。

| 范围 | 适用或已知 | 核心完整 | 待核实 | 部分已核实 | 冲突 | 部分缺失 | 缺档 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 定期县市格 | 1224 | 1059 | 8 | 80 | 31 | 46 | 0 |
| 补选逐场 | 175 | 103 | 0 | 4 | 1 | 66 | 1 |

定期使用 offices 下各 rows 的 years，排除 355 格不适用及全台汇总。补选用 activeManifest 截至收录范围内，按每场独立调用 completeness 与 byElectionMatrix，167 场中 64 场未达标。另补国大代表 6 场和省议员 2 场，后者含跨县市选区。已知场次目录仍不穷尽。两种计量单位分开，以下 237 行不能当作选举场数。关联字段依相同年、类别、县市或补选 ID 映射，含独立地理任务，不能全部视作核心缺项。村里专项不纳入。

## 原件核对及新增差异

- 1989-12-02 南投县长。[县府110年统计要览](https://www.nantou.gov.tw/upload/143746_f1.rar) 的 03行政組織/3-8.xls 第22行实读 F至M列，343186 名选举人，3 名候选人，男2女1，投票275278，有效269317，无效5961，当选林源朗。工作表 SHA256 为 8af16cf549ff11fe9d5e8edef5431be1114d88230a27a905ce22e28cd193a621。何金铭表1印119页按号次列陳啓吉（库名陳啟吉）131444、林源朗135743、楊國平2130，三人均标男。逐人合计与有效票一致，票数与当选无新冲突。性别汇总相差1人，须取得原始名册或当届公报，不能据汇总指定某个人为女性。保留原值，提交附属字段冲突供正式审计。
- 1989-12-02 桃园县长。表1印118页2号曾榮振8333票，库名曾宗振。四人21836、8333、237026、307003合计574198，与已入库县年报一致。原表与二手姓名不一致，不能用票数一致自动改名。原档已记录异文，本次不计新增。
- [省选委会1989-12-09公告印411页](https://web.cec.gov.tw/api/file/6eec22c6-99c4-482b-94b5-7ee51e52cd41.pdf) 核对林源朗135743、劉邦友307003。原件 SHA256 为 992d741ed229789225bd34a0a953533d88f28658e05b1317810725e03432fca8。何金铭[研究原文地址及页码](./20261223-mayor1989-nccu-candidate-fields.json)已复阅，PDF SHA256 为 26bc6d222bbae1dd24dfc02af53affc63d4e116c353ef895d171df2b73048b4f。此研究为学术论文，未作为政大选举数据库原始记录。三库未取得可裁定上述异文的逐人登记表，未认定无记录。
- 补选逐场核对。2020南庄乡三人票合计4339，领票4380不能直接证明实际投票和无效票。2011集集镇三人合计5512，县府统计可核总数，仍需正式清册确认两位落选人各1397、2036票。两场保留来源待核。

## 逐项清单

| 性质 | 届次或日期 | 选举 | 当届地区 | 线上状态 | 核查线索或场次 ID | 关联任务字段 |
|---|---|---|---|---|---|---|
| 定期 | 1990 | 县市议员 | 原台南县 | 待核实 | 县市档案为空，需原始选区、完整名册、得票与当选公告 | source_verification、geography_verification、boundary_verification、independent_roster |
| 定期 | 1990 | 县市议员 | 新竹县 | 待核实 | 县市档案为空，需原始选区、完整名册、得票与当选公告 | source_verification、independent_roster、boundary_verification、geography_verification |
| 定期 | 1990 | 县市议员 | 嘉义县 | 待核实 | 县市档案为空，需原始选区、完整名册、得票与当选公告 | independent_roster、boundary_verification、source_verification、geography_verification |
| 定期 | 1990 | 县市议员 | 屏东县 | 待核实 | 县市档案为空，需原始选区、完整名册、得票与当选公告 | independent_roster、boundary_verification、geography_verification、source_verification |
| 定期 | 1990 | 乡镇市区长 | 原台南县 | 待核实 | 县市档案为空，需原始选区、完整名册、得票与当选公告 | source_verification、geography_verification、independent_roster、boundary_verification |
| 定期 | 1990 | 乡镇市区长 | 新竹县 | 待核实 | 县市档案为空，需原始选区、完整名册、得票与当选公告 | source_verification、independent_roster、geography_verification、boundary_verification |
| 定期 | 1990 | 乡镇市区长 | 嘉义县 | 待核实 | 县市档案为空，需原始选区、完整名册、得票与当选公告 | boundary_verification、geography_verification、source_verification、independent_roster |
| 定期 | 1990 | 乡镇市区长 | 屏东县 | 待核实 | 县市档案为空，需原始选区、完整名册、得票与当选公告 | boundary_verification、geography_verification、source_verification、independent_roster |
| 补选 | 2020-03-21 | 乡镇市区长 | 苗栗县 南庄鄉 | 部分已核实 | by:township:2020-03-21:苗栗县:南庄鄉 | primary-source |
| 补选 | 2011-09-17 | 乡镇市区长 | 南投县 集集鎮 | 部分已核实 | by:township:2011-09-17:南投县:集集鎮 | primary-source |
| 补选 | 1998-01-24 | 省议员 | 宜蘭縣 宜蘭縣選舉區 | 部分已核实 | 1998-01-24／宜蘭縣／宜蘭縣選舉區 | 专项档案 |
| 补选 | 1996-05-12 | 省议员 | 台湾省 平地少数民族南区 | 部分已核实 | by:provincial-council:1996-05-12:plains-south | 专项档案 |
| 定期 | 1990 | 县市议员 | 新北市／台北县 | 部分已核实 | 分乡镇候选人得票 0/87、结果册原印党籍（不等于推荐） 141/152、公报明示推荐 68/152 | source_verification、boundary_verification、geography_verification、independent_roster |
| 定期 | 1990 | 县市议员 | 桃园市／桃园县 | 部分已核实 | 详见当届完整度证据 | independent_roster、geography_verification、source_verification、boundary_verification |
| 定期 | 1990 | 县市议员 | 原台中市 | 部分已核实 | 原台中市43名届期姓名单列，独立当选数及票表待核。 | ballots_cast、town_returns、valid_votes、invalid_votes、registered_voters、independent_roster、party、district_scope、elected、candidate_results、geography_verification、ballot_number、reserved_seats、boundary_verification、source_verification、gender、incumbent_at_election |
| 定期 | 1990 | 县市议员 | 原台中县 | 部分已核实 | 详见当届完整度证据 | town_returns、source_verification、reserved_seats、candidate_results、elected、party、geography_verification、district_scope、independent_roster、ballot_number、boundary_verification、gender、incumbent_at_election |
| 定期 | 1990 | 县市议员 | 原台南市 | 部分已核实 | 详见当届完整度证据 | boundary_verification、geography_verification、independent_roster、source_verification |
| 定期 | 1990 | 县市议员 | 苗栗县 | 部分已核实 | 苗栗县当届议员原印性别 34/38、苗栗县当届议员原印党籍（不是推荐） 34/38、苗栗县议员县级投票统计 2/4 | geography_verification、boundary_verification、independent_roster、source_verification |
| 定期 | 1990 | 县市议员 | 彰化县 | 部分已核实 | 彰化县议员县级投票统计（两项） 2/4 | geography_verification、boundary_verification、independent_roster、source_verification |
| 定期 | 1990 | 县市议员 | 云林县 | 部分已核实 | 云林县1990年议事录座位表及会议人数43人，含正副议长，不另加席。座位号不是候选人号次；逐人得票、性别、正式推荐和选区待核。 | source_verification、boundary_verification、geography_verification、independent_roster |
| 定期 | 1990 | 县市议员 | 宜兰县 | 部分已核实 | 推荐政党（含原表明确“无”） 56/60、现任身份 0/60、已有选举人数和投票人数的选区 1/9、四项独立投票统计 0/9 | independent_roster、boundary_verification、source_verification、geography_verification |
| 定期 | 1990 | 县市议员 | 花莲县 | 部分已核实 | 花莲县原印明确正式推荐 17/33 | district_turnout、town_returns、independent_roster、reserved_seats、district_scope、boundary_verification、geography_verification、ballot_number、party、source_verification、candidate_results、gender、incumbent_at_election |
| 定期 | 1990 | 县市议员 | 台东县 | 部分已核实 | 详见当届完整度证据 | independent_roster、source_verification、geography_verification、boundary_verification |
| 定期 | 1990 | 县市议员 | 澎湖县 | 部分已核实 | 澎湖已核正式推荐政党（明确推荐原文） 8/29、澎湖投票日现任身份 0/29 | town_returns、source_verification、boundary_verification、independent_roster、geography_verification、district_scope、reserved_seats、party、incumbent_at_election |
| 定期 | 1990 | 县市议员 | 基隆市 | 部分已核实 | 详见当届完整度证据 | source_verification、geography_verification、independent_roster、boundary_verification |
| 定期 | 1990 | 县市议员 | 新竹市 | 部分已核实 | 新竹市明确推荐政党 23/49、新竹市投票日现任 17/49 | geography_verification、boundary_verification、independent_roster、source_verification、historical_boundary、party、incumbent_at_election |
| 定期 | 1990 | 县市议员 | 嘉义市 | 部分已核实 | 详见当届完整度证据 | independent_roster、source_verification、boundary_verification、geography_verification |
| 定期 | 1990 | 乡镇市区长 | 新北市／台北县 | 部分已核实 | 可读姓名 74/78、原表党籍（含明确“无”，不等于推荐） 74/78、正式推荐政党 0/78、现任身份 0/78 | geography_verification、boundary_verification、source_verification、independent_roster |
| 定期 | 1990 | 乡镇市区长 | 桃园市／桃园县 | 部分已核实 | 芦竹乡投票统计（仅选举人数已核） 1/4 | source_verification、geography_verification、boundary_verification、independent_roster |
| 定期 | 1990 | 乡镇市区长 | 原台中县 | 部分已核实 | 清水镇志明确第10届许赐雄任期1986-03-01至1990-02-28、吴金生第11届1990-03-01就职；本场乡志列名五人均非选举日现任。完整官方候选名册、号次、正式推荐、逐人得票和身份任务仍待核，未将乡志姓名计入正式名册。 | town_turnout、candidate_results、independent_roster、source_verification、geography_verification、party、boundary_verification、incumbent_at_election、gender |
| 定期 | 1990 | 乡镇市区长 | 原高雄县 | 部分已核实 | 原高雄县可辨姓名 55/57、原高雄县乡镇市四项统计 0/27 | boundary_verification、source_verification、geography_verification、independent_roster |
| 定期 | 1990 | 乡镇市区长 | 苗栗县 | 部分已核实 | 苗栗乡镇市长县级投票统计 2/4 | boundary_verification、source_verification、independent_roster、geography_verification |
| 定期 | 1990 | 乡镇市区长 | 彰化县 | 部分已核实 | 彰化乡镇市长县级投票统计（两项） 2/4 | geography_verification、boundary_verification、source_verification、independent_roster |
| 定期 | 1990 | 乡镇市区长 | 云林县 | 部分已核实 | 云林县口湖乡1990年乡长：选举人数22,761、实投14,715、有效14,409、无效306、投票率64.65%，当选杨保雄；3名男性候选人为总数，非逐人性别。官方年报文本复核，原图待核。仅口湖乡，不计为全县统计或完整候选票表。 | town_turnout、independent_roster、candidate_results、boundary_verification、geography_verification、source_verification、party、gender、incumbent_at_election |
| 定期 | 1990 | 乡镇市区长 | 宜兰县 | 部分已核实 | 性别 32/33、明示推荐政党 12/33、现任身份 10/33、已获选举人数、投票人数的乡镇市选区 1/12、四项独立投票统计 0/12 | boundary_verification、independent_roster、source_verification、geography_verification |
| 定期 | 1990 | 乡镇市区长 | 花莲县 | 部分已核实 | 详见当届完整度证据 | town_turnout、boundary_verification、geography_verification、independent_roster、party、candidate_results、source_verification、gender、incumbent_at_election |
| 定期 | 1990 | 乡镇市区长 | 澎湖县 | 部分已核实 | 四项独立投票统计 0/6、澎湖已核正式推荐政党（明确推荐原文） 2/13、澎湖投票日现任身份 10/13、澎湖乡市长选举人数（县及6乡市） 4/7 | town_turnout、source_verification、party、independent_roster、geography_verification、boundary_verification、incumbent_at_election |
| 定期 | 1990 | 乡镇市区长 | 金门县 | 部分已核实 | 金门已录候选人得票（非完整票表） 5/9、金门候选号次 0/9、金门正式推荐政党 0/9、金门现任身份 4/9、金门县级四项投票统计 2/4 | source_conflict、turnout、boundary_verification、source_verification、geography_verification、independent_roster、candidate_results、historical_boundary、ballot_number、party、incumbent_at_election |
| 定期 | 1990 | 乡镇市区长 | 连江县 | 部分已核实 | 连江候选号次 0/5、连江正式推荐政党 0/5、连江选举人数 3/4、连江投票人数 1/4、连江无效票 1/4 | invalid_votes、registered_voters、ballots_cast、independent_roster、geography_verification、source_verification、boundary_verification、ballot_number、historical_boundary、party |
| 定期 | 1989 | 县市长 | 桃园市／桃园县 | 部分已核实 | 2号姓名异文，见上文 | boundary_verification、source_verification、geography_verification、independent_roster |
| 定期 | 1989 | 县市长 | 原台中市 | 部分已核实 | 县市完整投票统计 0/1 | independent_roster、geography_verification、source_verification、boundary_verification |
| 定期 | 1989 | 县市长 | 原台南县 | 部分已核实 | 县市完整投票统计 0/1 | independent_roster、boundary_verification、source_verification、geography_verification |
| 定期 | 1989 | 县市长 | 新竹县 | 部分已核实 | 县市完整投票统计 0/1 | source_verification、independent_roster、boundary_verification、geography_verification |
| 定期 | 1989 | 县市长 | 彰化县 | 部分已核实 | 县市完整投票统计 0/1、彰化县长县级投票统计（两项） 2/4 | boundary_verification、independent_roster、geography_verification、source_verification |
| 定期 | 1989 | 县市长 | 南投县 | 部分已核实 | 三人得票与当选已对账，性别合计有异，见上文 | source_verification、independent_roster、geography_verification、boundary_verification |
| 定期 | 1989 | 县市长 | 云林县 | 部分已核实 | 性别 3/4、现任身份 3/4、县市完整投票统计 0/1 | boundary_verification、geography_verification、source_verification、independent_roster |
| 定期 | 1989 | 县市长 | 嘉义县 | 部分已核实 | 县市完整投票统计 0/1 | boundary_verification、geography_verification、source_verification、independent_roster |
| 定期 | 1989 | 县市长 | 宜兰县 | 部分已核实 | 县市完整投票统计 0/1、罗东镇原件佐证四项投票统计 2/4 | independent_roster、source_verification、geography_verification、boundary_verification |
| 定期 | 1989 | 县市长 | 花莲县 | 部分已核实 | 推荐政党 0/2 | town_turnout、town_returns、geography_verification、independent_roster、boundary_verification、source_verification |
| 定期 | 1989 | 县市长 | 台东县 | 部分已核实 | 县市完整投票统计 0/1 | source_verification、geography_verification、independent_roster、boundary_verification |
| 定期 | 1989 | 县市议员 | 原高雄市 | 部分已核实 | 原高雄市投票日现任身份 31/94、原高雄市市级四项独立统计 2/4、原高雄市妇保：初次公告原印数复核 5/6 | geography_verification、source_verification、boundary_verification、independent_roster |
| 定期 | 1989 | 立法机构民代 | 台北市 | 部分已核实 | 正式推荐政党 0/37、候选人性别 12/37、当届现任身份 0/37、正式当选标记独立核实 12/37、原计票清册候选与当选标记核对 0/37 | turnout、town_returns、independent_roster、elected、party、boundary_verification、county_returns、geography_verification、source_verification、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 新北市／台北县 | 部分已核实 | 正式推荐政党 0/29、候选人性别 11/29、当届现任身份 0/29、正式当选标记独立核实 11/29、原计票清册候选与当选标记核对 0/29 | turnout、town_returns、county_returns、geography_verification、elected、independent_roster、source_verification、party、boundary_verification、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 桃园市／桃园县 | 部分已核实 | 正式推荐政党 0/8、候选人性别 5/8、当届现任身份 0/8、正式当选标记独立核实 5/8、原计票清册候选与当选标记核对 0/8 | turnout、town_returns、boundary_verification、elected、independent_roster、party、source_verification、geography_verification、county_returns、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 原台中市 | 部分已核实 | 正式推荐政党 0/12、候选人性别 3/12、当届现任身份 0/12、正式当选标记独立核实 3/12、原计票清册候选与当选标记核对 0/12 | town_returns、turnout、county_returns、elected、geography_verification、independent_roster、source_verification、party、boundary_verification、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 原台中县 | 部分已核实 | 正式推荐政党 0/12、候选人性别 4/12、当届现任身份 1/12、正式当选标记独立核实 4/12、原计票清册候选与当选标记核对 0/12 | turnout、town_returns、source_verification、geography_verification、elected、boundary_verification、independent_roster、party、county_returns、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 原台南市 | 部分已核实 | 正式推荐政党 0/9、候选人性别 2/9、当届现任身份 0/9、正式当选标记独立核实 2/9、原计票清册候选与当选标记核对 0/9 | town_returns、turnout、elected、independent_roster、geography_verification、source_verification、party、boundary_verification、county_returns、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 原台南县 | 部分已核实 | 正式推荐政党 0/10、候选人性别 4/10、当届现任身份 0/10、正式当选标记独立核实 4/10、原计票清册候选与当选标记核对 0/10 | turnout、town_returns、elected、county_returns、independent_roster、boundary_verification、party、geography_verification、source_verification、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 原高雄市 | 部分已核实 | 正式推荐政党 0/24、候选人性别 8/24、当届现任身份 0/24、正式当选标记独立核实 8/24 | town_returns、turnout、elected、boundary_verification、county_returns、geography_verification、independent_roster、party、source_verification、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 原高雄县 | 部分已核实 | 正式推荐政党 0/8、候选人性别 4/8、当届现任身份 0/8、正式当选标记独立核实 4/8、原计票清册候选与当选标记核对 0/8 | town_returns、turnout、elected、county_returns、independent_roster、source_verification、geography_verification、boundary_verification、party、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 新竹县 | 部分已核实 | 正式推荐政党 0/3、候选人性别 1/3、当届现任身份 0/3、正式当选标记独立核实 1/3、原计票清册候选与当选标记核对 0/3 | turnout、town_returns、geography_verification、county_returns、boundary_verification、independent_roster、party、elected、source_verification、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 苗栗县 | 部分已核实 | 正式推荐政党 0/4、候选人性别 2/4、当届现任身份 0/4、正式当选标记独立核实 2/4、原计票清册候选与当选标记核对 0/4 | turnout、town_returns、county_returns、elected、independent_roster、source_verification、geography_verification、boundary_verification、party、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 彰化县 | 部分已核实 | 正式推荐政党 0/13、候选人性别 4/13、当届现任身份 0/13、正式当选标记独立核实 4/13、原计票清册候选与当选标记核对 0/13 | turnout、town_returns、boundary_verification、party、elected、geography_verification、independent_roster、county_returns、source_verification、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 南投县 | 部分已核实 | 正式推荐政党 0/7、候选人性别 2/7、当届现任身份 0/7、正式当选标记独立核实 2/7、原计票清册候选与当选标记核对 0/7 | town_returns、turnout、elected、boundary_verification、independent_roster、party、county_returns、geography_verification、source_verification、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 云林县 | 部分已核实 | 正式推荐政党 0/7、候选人性别 3/7、当届现任身份 0/7、正式当选标记独立核实 3/7、原计票清册候选与当选标记核对 0/7 | turnout、town_returns、source_verification、boundary_verification、independent_roster、county_returns、geography_verification、elected、party、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 嘉义县 | 部分已核实 | 正式推荐政党 0/6、候选人性别 2/6、当届现任身份 0/6、正式当选标记独立核实 2/6、原计票清册候选与当选标记核对 0/6 | turnout、town_returns、elected、independent_roster、source_verification、county_returns、boundary_verification、party、geography_verification、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 屏东县 | 部分已核实 | 正式推荐政党 0/6、候选人性别 3/6、当届现任身份 0/6、正式当选标记独立核实 3/6、原计票清册候选与当选标记核对 0/6 | town_returns、turnout、geography_verification、elected、county_returns、source_verification、boundary_verification、party、independent_roster、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 宜兰县 | 部分已核实 | 正式推荐政党 0/4、候选人性别 2/4、当届现任身份 0/4、正式当选标记独立核实 2/4、原计票清册候选与当选标记核对 0/4 | turnout、town_returns、geography_verification、independent_roster、elected、county_returns、party、boundary_verification、source_verification、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 花莲县 | 部分已核实 | 正式推荐政党 0/4、候选人性别 1/4、当届现任身份 0/4、正式当选标记独立核实 1/4、原计票清册候选与当选标记核对 0/4 | town_returns、turnout、source_verification、independent_roster、elected、geography_verification、county_returns、boundary_verification、party、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 台东县 | 部分已核实 | 正式推荐政党 0/6、候选人性别 1/6、当届现任身份 0/6、正式当选标记独立核实 1/6、原计票清册候选与当选标记核对 0/6 | town_returns、turnout、independent_roster、geography_verification、county_returns、elected、boundary_verification、source_verification、party、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 澎湖县 | 部分已核实 | 正式推荐政党 0/2、候选人性别 1/2、当届现任身份 0/2、正式当选标记独立核实 1/2、原计票清册候选与当选标记核对 0/2 | town_returns、turnout、county_returns、elected、independent_roster、party、boundary_verification、source_verification、geography_verification、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 基隆市 | 部分已核实 | 正式推荐政党 0/2、候选人性别 1/2、当届现任身份 0/2、正式当选标记独立核实 1/2、原计票清册候选与当选标记核对 0/2 | town_returns、turnout、source_verification、elected、independent_roster、party、county_returns、boundary_verification、geography_verification、incumbent_at_election、gender |
| 定期 | 1989 | 立法机构民代 | 新竹市 | 部分已核实 | 正式推荐政党 2/6、当届现任身份 0/6、正式当选标记独立核实 1/6、原计票清册候选与当选标记核对 0/6 | town_returns、turnout、source_verification、independent_roster、geography_verification、boundary_verification、party、county_returns、elected、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 嘉义市 | 部分已核实 | 正式推荐政党 0/3、候选人性别 1/3、当届现任身份 0/3、正式当选标记独立核实 1/3、原计票清册候选与当选标记核对 0/3 | town_returns、turnout、party、geography_verification、independent_roster、elected、county_returns、boundary_verification、source_verification、gender、incumbent_at_election |
| 定期 | 1989 | 立法机构民代 | 金门县、连江县 | 部分已核实 | 正式推荐政党 0/4、候选人性别 1/4、当届现任身份 1/4、正式当选标记独立核实 1/4、原计票清册候选与当选标记核对 0/4 | town_returns、turnout、elected、boundary_verification、county_returns、independent_roster、source_verification、geography_verification、party、gender、incumbent_at_election |
| 定期 | 1989 | 省议员 | 原台中市 | 部分已核实 | 明确标注推荐 8/11、候选人性别 4/11、当届现任身份 0/11 | town_returns、source_verification、geography_verification、independent_roster、party、boundary_verification、incumbent_at_election、gender |
| 定期 | 1989 | 省议员 | 原台中县 | 部分已核实 | 明确标注推荐 7/13、候选人性别 6/13、当届现任身份 0/13 | town_returns、independent_roster、boundary_verification、geography_verification、party、source_verification、gender、incumbent_at_election |
| 定期 | 1989 | 省议员 | 原台南市 | 部分已核实 | 表列政党（不等同正式推荐） 5/6、明确标注推荐 4/6、候选人性别 3/6、当届现任身份 0/6、区域妇保：初次公告原印数复核 0/1 | town_returns、reserved_seats_original_notice、source_verification、party、independent_roster、boundary_verification、geography_verification、gender、incumbent_at_election |
| 定期 | 1989 | 省议员 | 原台南县 | 部分已核实 | 表列政党（不等同正式推荐） 7/8、明确标注推荐 4/8、候选人性别 5/8、当届现任身份 0/8 | town_returns、independent_roster、boundary_verification、party、source_verification、geography_verification、gender、incumbent_at_election |
| 定期 | 1989 | 省议员 | 原高雄县 | 部分已核实 | 明确标注推荐 5/7、当届现任身份 0/7 | town_returns、independent_roster、geography_verification、source_verification、boundary_verification、party、incumbent_at_election |
| 定期 | 1989 | 省议员 | 新竹县 | 部分已核实 | 明确标注推荐 2/5、候选人性别 2/5、当届现任身份 0/5、区域妇保：初次公告原印数复核 0/1 | town_returns、reserved_seats_original_notice、source_verification、independent_roster、party、boundary_verification、geography_verification、incumbent_at_election、gender |
| 定期 | 1989 | 省议员 | 彰化县 | 部分已核实 | 表列政党（不等同正式推荐） 14/16、明确标注推荐 8/16、候选人性别 6/16、当届现任身份 0/16 | town_returns、party、source_verification、boundary_verification、geography_verification、independent_roster、incumbent_at_election、gender |
| 定期 | 1989 | 省议员 | 南投县 | 部分已核实 | 明确标注推荐 1/5、候选人性别 3/5、当届现任身份 0/5、区域妇保：初次公告原印数复核 0/1 | town_returns、independent_roster、geography_verification、party、boundary_verification、reserved_seats_original_notice、source_verification、gender、incumbent_at_election |
| 定期 | 1989 | 省议员 | 云林县 | 部分已核实 | 明确标注推荐 5/7、候选人性别 4/7、当届现任身份 0/7 | town_returns、independent_roster、geography_verification、boundary_verification、source_verification、party、incumbent_at_election、gender |
| 定期 | 1989 | 省议员 | 嘉义县 | 部分已核实 | 明确标注推荐 5/6、候选人性别 3/6、当届现任身份 0/6、区域妇保：初次公告原印数复核 0/1 | town_returns、independent_roster、boundary_verification、party、source_verification、reserved_seats_original_notice、geography_verification、incumbent_at_election、gender |
| 定期 | 1989 | 省议员 | 屏东县 | 部分已核实 | 明确标注推荐 6/8、候选人性别 4/8、当届现任身份 0/8 | town_returns、independent_roster、party、boundary_verification、geography_verification、source_verification、incumbent_at_election、gender |
| 定期 | 1989 | 省议员 | 宜兰县 | 部分已核实 | 明确标注推荐 2/6、当届现任身份 0/6、区域妇保：初次公告原印数复核 0/1 | source_verification、independent_roster、boundary_verification、party、reserved_seats_original_notice、geography_verification、incumbent_at_election |
| 定期 | 1989 | 省议员 | 花莲县 | 部分已核实 | 明确标注推荐 1/2、候选人性别 1/2、当届现任身份 0/2、区域妇保：初次公告原印数复核 0/1 | town_returns、boundary_verification、party、source_verification、geography_verification、independent_roster、reserved_seats_original_notice、incumbent_at_election、gender |
| 定期 | 1989 | 省议员 | 台东县 | 部分已核实 | 候选人性别 1/2、当届现任身份 0/2、区域妇保：初次公告原印数复核 0/1 | town_returns、boundary_verification、geography_verification、reserved_seats_original_notice、source_verification、independent_roster、incumbent_at_election、gender |
| 定期 | 1989 | 省议员 | 基隆市 | 部分已核实 | 明确标注推荐 2/3、候选人性别 2/3、当届现任身份 0/3、区域妇保：初次公告原印数复核 0/1 | town_returns、reserved_seats_original_notice、boundary_verification、independent_roster、geography_verification、source_verification、party、incumbent_at_election、gender |
| 定期 | 1989 | 省议员 | 新竹市 | 部分已核实 | 明确标注推荐 1/3、当届现任身份 0/3、区域妇保：初次公告原印数复核 0/1 | town_returns、boundary_verification、independent_roster、party、reserved_seats_original_notice、geography_verification、source_verification、incumbent_at_election |
| 定期 | 1989 | 省议员 | 嘉义市 | 部分已核实 | 表列政党（不等同正式推荐） 2/3、明确标注推荐 2/3、候选人性别 1/3、当届现任身份 0/3、区域妇保：初次公告原印数复核 0/1 | town_returns、boundary_verification、party、independent_roster、reserved_seats_original_notice、source_verification、geography_verification、incumbent_at_election、gender |
| 定期 | 1998 | 县市议员 | 新竹县 | 数据冲突 | 分乡镇市区投票统计 10/11 | source_conflict、council_town_statistics、boundary_verification、source_verification、geography_verification |
| 定期 | 1998 | 乡镇市区长 | 新竹县 | 数据冲突 | 当选人数与席次 12/13、候选人票数与有效票对账 12/13、有效票 12/13、无效票 12/13、完整投票概况 12/13、当选标记 33/35 | external_evidence、source_conflict、invalid_votes、valid_votes、elected、source_verification、geography_verification、boundary_verification |
| 定期 | 1996 | 国大代表 | 台北市 | 数据冲突 | 当届原始选区边界 0/3、台北市现任身份差异逐人核验 4/9、区域候选人现任（含逐人证据裁定） 45/50 | source_conflict、source_verification、boundary_verification、geography_verification、historical_boundary、incumbent_at_election |
| 定期 | 1996 | 国大代表 | 新北市／台北县 | 数据冲突 | 当届原始选区边界 0/7、原台北县当选人明确正式推荐 31/33、区域候选人现任（含逐人证据裁定） 18/59 | source_conflict、historical_boundary、geography_verification、source_verification、boundary_verification、party、incumbent_at_election |
| 定期 | 1996 | 国大代表 | 原台南市 | 数据冲突 | 当届原始选区边界 0/2、本批当届公报名录姓名号次相符 14/15、本批公报登记性别原值相符 14/15、本批公报推荐与结果及政大一致 10/15、区域候选人现任（含逐人证据裁定） 2/15 | source_conflict、historical_boundary、party、ballot_number、geography_verification、boundary_verification、source_verification、incumbent_at_election、gender |
| 定期 | 1996 | 国大代表 | 原台南县 | 数据冲突 | 当届原始选区边界 0/2、本批公报推荐与结果及政大一致 15/18、区域候选人现任（含逐人证据裁定） 3/18 | source_conflict、historical_boundary、geography_verification、boundary_verification、source_verification、party、incumbent_at_election |
| 定期 | 1996 | 国大代表 | 彰化县 | 数据冲突 | 当届原始选区边界 0/4、本批公报推荐与结果及政大一致 23/25、区域候选人现任（含逐人证据裁定） 3/25 | source_conflict、boundary_verification、party、source_verification、geography_verification、historical_boundary、incumbent_at_election |
| 定期 | 1994 | 县市议员 | 云林县 | 数据冲突 | 选举人数 0/6、投票人数 0/6、无效票 0/6、完整投票概况 0/6、候选人性别 59/77、当届现任身份 38/77、分乡镇市区候选人得票明细 0/6、分乡镇市区投票统计 0/6 | invalid_votes、council_town_returns、registered_voters、independent_roster、ballots_cast、boundary_verification、source_verification、geography_verification、source_conflict、incumbent_at_election、gender |
| 定期 | 1994 | 县市议员 | 花莲县 | 数据冲突 | 当届现任身份 29/84、分乡镇市区候选人得票明细 1/10、分乡镇市区投票统计 1/10 | council_town_returns、boundary_verification、independent_roster、source_verification、source_conflict、geography_verification、incumbent_at_election |
| 定期 | 1994 | 省议员 | 新北市／台北县 | 数据冲突 | 候选人现任 21/22、原印姓名精确相符 20/22、区域妇保原公告独立核验 0/1 | source_conflict、reserved_seats_original_notice、boundary_verification、geography_verification、source_verification、incumbent_at_election |
| 定期 | 1994 | 省议员 | 原台中市 | 数据冲突 | 候选人现任 9/10、区域妇保原公告独立核验 0/1 | source_conflict、reserved_seats_original_notice、geography_verification、source_verification、boundary_verification、incumbent_at_election |
| 定期 | 1994 | 省议员 | 原台南县 | 数据冲突 | 候选人现任 8/10、区域妇保原公告独立核验 0/1 | source_conflict、source_verification、boundary_verification、reserved_seats_original_notice、geography_verification、incumbent_at_election |
| 定期 | 1994 | 省议员 | 屏东县 | 数据冲突 | 候选人现任 8/9、区域妇保原公告独立核验 0/1 | source_conflict、source_verification、reserved_seats_original_notice、geography_verification、boundary_verification、incumbent_at_election |
| 补选 | 1993-02-27 | 县市长 | 澎湖县 澎湖县 | 数据冲突 | by:mayor:1993-02-27:澎湖县:all | primary-source、turnout、town |
| 定期 | 1992 | 立法机构民代 | 连江县 | 数据冲突 | 乡镇分票种投票统计 0/8 | source_conflict、registered_voters、regional_town_candidate_transposition、geography_verification、source_verification、boundary_verification |
| 定期 | 1991 | 国大代表 | 桃园市／桃园县 | 数据冲突 | 区域候选人完整票表 0/5、区域选区投票统计 0/5、当届原始选区边界 0/5、公报原印明确无 0/26、区域选区独立原件（非二手暂存） 0/5 | source_conflict、turnout、town_returns、candidate_results、historical_boundary、geography_verification、direct_identity_review、source_verification、boundary_verification、independent_roster |
| 定期 | 1991 | 国大代表 | 原台中县 | 数据冲突 | 区域候选人完整票表 0/4、区域选区投票统计 0/4、当届原始选区边界 0/4、公报明确登记推荐 26/28、公报原印明确无 0/28、区域选区独立原件（非二手暂存） 0/4 | source_conflict、turnout、town_returns、direct_identity_review、geography_verification、party、candidate_results、source_verification、boundary_verification、independent_roster、historical_boundary |
| 定期 | 1991 | 国大代表 | 原台南市 | 数据冲突 | 区域候选人完整票表 0/2、区域选区投票统计 0/2、当届原始选区边界 0/2、公报登记姓名号次一致 16/17、公报明确登记推荐 16/17、区域选区独立原件（非二手暂存） 0/2 | source_conflict、town_returns、turnout、historical_boundary、geography_verification、independent_roster、direct_identity_review、boundary_verification、source_verification、candidate_results、ballot_number、party |
| 定期 | 1991 | 国大代表 | 原台南县 | 数据冲突 | 区域候选人完整票表 0/2、区域选区投票统计 0/2、当届原始选区边界 0/2、公报登记姓名号次一致 18/20、公报明确登记推荐 18/20、区域选区独立原件（非二手暂存） 0/2 | source_conflict、turnout、town_returns、independent_roster、candidate_results、boundary_verification、ballot_number、historical_boundary、geography_verification、source_verification、party、direct_identity_review |
| 定期 | 1991 | 国大代表 | 南投县 | 数据冲突 | 区域候选人完整票表 0/2、区域选区投票统计 0/2、当届原始选区边界 0/2、新增公报登记姓名及号次一致 14/15、新增公报明确登记推荐 13/15、区域选区独立原件（非二手暂存） 0/2 | source_conflict、town_returns、turnout、boundary_verification、ballot_number、source_verification、independent_roster、direct_identity_review、candidate_results、geography_verification、party、historical_boundary |
| 定期 | 1991 | 国大代表 | 宜兰县 | 数据冲突 | 区域选区投票统计 0/2、当届原始选区边界 0/2、宜兰官方乡镇票与选区总票一致 1/2 | source_conflict、turnout、boundary_verification、historical_boundary、direct_identity_review、geography_verification、source_verification、independent_roster |
| 定期 | 1991 | 国大代表 | 花莲县 | 数据冲突 | 区域候选人完整票表 0/1、区域选区投票统计 0/1、当届原始选区边界 0/1、公报登记时明确推荐 9/11、公报明确原印无／无党无派 2/11、区域选区独立原件（非二手暂存） 0/1 | source_conflict、town_returns、turnout、geography_verification、party、direct_identity_review、candidate_results、source_verification、historical_boundary、independent_roster、boundary_verification |
| 定期 | 1991 | 国大代表 | 台东县 | 数据冲突 | 区域候选人完整票表 0/1、区域选区投票统计 0/1、当届原始选区边界 0/1、公报明确原印无／无党无派 0/5、区域选区独立原件（非二手暂存） 0/1 | source_conflict、town_returns、turnout、historical_boundary、geography_verification、independent_roster、candidate_results、direct_identity_review、source_verification、boundary_verification |
| 定期 | 1990 | 县市议员 | 原高雄县 | 数据冲突 | 能释读的原印政党栏（不等于推荐） 102/116、明示推荐政党 31/116、无冲突的逐人当选状态 114/116、选区四项独立统计 0/10 | elected、source_verification、independent_roster、boundary_verification、geography_verification |
| 定期 | 1990 | 县市议员 | 南投县 | 数据冲突 | 南投县1990年第12届县议员：县政府统计要览3-9第19行，县级四项完整，候选71及当选37为汇总；当选性别年表28男9女、议事录29男8女仍冲突。未取得逐人票表，不分摊七区。 | source_conflict、boundary_verification、independent_roster、geography_verification、source_verification |
| 定期 | 1990 | 乡镇市区长 | 南投县 | 数据冲突 | 南投县完整逐人票表 0/13、南投县投票人数 12/13、南投县有效票 12/13、南投县无效票 12/13、南投县四项闭合投票统计 12/13 | turnout、source_conflict、independent_roster、geography_verification、source_verification、elected、historical_boundary、ballot_number、boundary_verification、party、candidate_results、incumbent_at_election、gender |
| 定期 | 1990 | 乡镇市区长 | 台东县 | 数据冲突 | 台东县史所列无异文乡镇市长当选人姓名 14/16、六乡当选姓名双来源一致 5/6 | source_conflict、town_turnout、independent_roster、candidate_results、boundary_verification、geography_verification、source_verification |
| 定期 | 1989 | 县市长 | 嘉义市 | 数据冲突 | 推荐政党 6/7、县市完整投票统计 0/1 | boundary_verification、geography_verification、source_verification、independent_roster |
| 定期 | 1989 | 省议员 | 新北市／台北县 | 数据冲突 | 表列政党（不等同正式推荐） 18/19、明确标注推荐 15/19、当届现任身份 0/19 | source_conflict、source_verification、independent_roster、party、geography_verification、boundary_verification、incumbent_at_election |
| 定期 | 1989 | 省议员 | 桃园市／桃园县 | 数据冲突 | 表列政党（不等同正式推荐） 10/11、明确标注推荐 8/11、候选人性别 6/11、当届现任身份 0/11 | source_conflict、town_returns、geography_verification、independent_roster、source_verification、boundary_verification、party、gender、incumbent_at_election |
| 定期 | 1989 | 省议员 | 苗栗县 | 数据冲突 | 表列政党（不等同正式推荐） 4/5、明确标注推荐 3/5、候选人性别 3/5、当届现任身份 0/5、区域妇保：初次公告原印数复核 0/1 | source_conflict、town_returns、independent_roster、source_verification、boundary_verification、party、reserved_seats_original_notice、geography_verification、gender、incumbent_at_election |
| 定期 | 1989 | 省议员 | 澎湖县 | 数据冲突 | 表列政党（不等同正式推荐） 1/2、明确标注推荐 0/2、候选人性别 1/2、当届现任身份 0/2、澎湖已存分乡候选票（报载，待正式原件） 10/12、区域妇保：初次公告原印数复核 0/1 | source_conflict、town_returns、boundary_verification、reserved_seats_original_notice、source_verification、geography_verification、independent_roster、party、gender、incumbent_at_election |
| 补选 | 2020-05-16 | 乡镇市区长 | 苗栗县 銅鑼鄉 | 部分缺失 | by:township:2020-05-16:苗栗县:銅鑼鄉 | primary-source、gender |
| 补选 | 2019-10-26 | 县市议员 | 花莲县 第8选区 | 部分缺失 | by:council:2019-10-26:花莲县:8 | town |
| 补选 | 2016-06-25 | 县市议员 | 屏东县 第9选区 | 部分缺失 | by:council:2016-06-25:屏东县:9 | town |
| 补选 | 2011-10-08 | 县市议员 | 屏东县 第15选区 | 部分缺失 | by:council:2011-10-08:屏东县:15 | town |
| 补选 | 2011-03-05 | 乡镇市区长 | 澎湖县 望安鄉 | 部分缺失 | by:township:2011-03-05:澎湖县:望安鄉 | party |
| 补选 | 2008-05-11 | 乡镇市区长 | 台北县 烏來鄉 | 部分缺失 | by:township:2008-05-11:台北县:烏來鄉 | tickets |
| 补选 | 2008-05-11 | 乡镇市区长 | 台北县 瑞芳鎮 | 部分缺失 | by:township:2008-05-11:台北县:瑞芳鎮 | primary-source、turnout、party、gender |
| 补选 | 2008-04-19 | 县市议员 | 屏东县 第14选区 | 部分缺失 | by:council:2008-04-19:屏东县:14 | town |
| 补选 | 2008-04-12 | 县市议员 | 澎湖县 第3选区 | 部分缺失 | by:council:2008-04-12:澎湖县:3 | party、gender |
| 补选 | 2008-01-26 | 乡镇市区长 | 云林县 斗六市 | 部分缺失 | by:township:2008-01-26:云林县:斗六市 | tickets |
| 补选 | 2008-01-19 | 乡镇市区长 | 彰化县 溪州鄉 | 部分缺失 | by:township:2008-01-19:彰化县:溪州鄉 | tickets |
| 补选 | 2007-12-01 | 乡镇市区长 | 台南县 柳營鄉 | 部分缺失 | by:township:2007-12-01:台南县:柳營鄉 | tickets |
| 补选 | 2007-11-10 | 乡镇市区长 | 高雄县 鳥松鄉 | 部分缺失 | by:township:2007-11-10:高雄县:鳥松鄉 | tickets |
| 补选 | 2007-10-20 | 乡镇市区长 | 台中县 清水鎮 | 部分缺失 | by:township:2007-10-20:台中县:清水鎮 | primary-source、party |
| 补选 | 2007-07-22 | 乡镇市区长 | 台北县 林口鄉 | 部分缺失 | by:township:2007-07-22:台北县:林口鄉 | tickets |
| 补选 | 2007-07-08 | 乡镇市区长 | 台北县 鶯歌鎮 | 部分缺失 | by:township:2007-07-08:台北县:鶯歌鎮 | tickets |
| 补选 | 2007-04-21 | 乡镇市区长 | 桃園县 蘆竹鄉 | 部分缺失 | by:township:2007-04-21:桃園县:蘆竹鄉 | turnout、party |
| 补选 | 2007-04-21 | 乡镇市区长 | 苗栗县 頭份鎮 | 部分缺失 | by:township:2007-04-21:苗栗县:頭份鎮 | turnout、party |
| 补选 | 2007-04-15 | 县市议员 | 彰化县 第9选区 | 部分缺失 | by:council:2007-04-15:彰化县:9 | tickets |
| 补选 | 2007-04-15 | 乡镇市区长 | 彰化县 線西鄉 | 部分缺失 | by:township:2007-04-15:彰化县:線西鄉 | tickets |
| 补选 | 2007-03-31 | 乡镇市区长 | 屏东县 滿州鄉 | 部分缺失 | by:township:2007-03-31:屏东县:滿州鄉 | party |
| 补选 | 2007-03-31 | 乡镇市区长 | 苗栗县 苑裡鎮 | 部分缺失 | by:township:2007-03-31:苗栗县:苑裡鎮 | turnout、party |
| 补选 | 2007-03-17 | 乡镇市区长 | 台中县 霧峰鄉 | 部分缺失 | by:township:2007-03-17:台中县:霧峰鄉 | party |
| 补选 | 2007-02-10 | 乡镇市区长 | 桃園县 觀音鄉 | 部分缺失 | by:township:2007-02-10:桃園县:觀音鄉 | turnout、party、gender |
| 补选 | 2007-01-27 | 县市议员 | 澎湖县 第3选区 | 部分缺失 | by:council:2007-01-27:澎湖县:3 | turnout、town、party、gender |
| 补选 | 2006-11-04 | 乡镇市区长 | 花莲县 壽豐鄉 | 部分缺失 | by:township:2006-11-04:花莲县:壽豐鄉 | party |
| 补选 | 2004-07-17 | 县市议员 | 高雄市 第2选区 | 部分缺失 | by:council:2004-07-17:高雄市:2 | tickets |
| 补选 | 2004-07-17 | 县市议员 | 高雄市 第3选区 | 部分缺失 | by:council:2004-07-17:高雄市:3 | tickets |
| 补选 | 2004-07-17 | 县市议员 | 高雄市 第4选区 | 部分缺失 | by:council:2004-07-17:高雄市:4 | tickets |
| 补选 | 2004-07-17 | 县市议员 | 高雄市 第5选区 | 部分缺失 | by:council:2004-07-17:高雄市:5 | tickets |
| 补选 | 2004-07-17 | 县市议员 | 高雄市 少数民族（合设） | 部分缺失 | by:council:2004-07-17:高雄市:indigenous | tickets |
| 补选 | 2004-02-21 | 县市议员 | 宜兰县 第2选区 | 部分缺失 | by:council:2004-02-21:宜兰县:2 | turnout、town、party |
| 补选 | 2003-12-27 | 县市议员 | 台中市 第7选区 | 部分缺失 | by:council:2003-12-27:台中市:7 | primary-source、town、gender |
| 补选 | 2003-06-28 | 乡镇市区长 | 金门县 金湖鎮 | 部分缺失 | by:township:2003-06-28:金门县:金湖鎮 | primary-source、turnout、party |
| 补选 | 2000-11-19 | 县市议员 | 高雄市 少数民族（合设） | 部分缺失 | by:council:2000-11-19:高雄市:indigenous | primary-source、turnout、town、number、party |
| 补选 | 2000-04-08 | 县市议员 | 台东县 第10选区 | 部分缺失 | by:council:2000-04-08:台东县:10 | tickets |
| 补选 | 2000-03-18 | 乡镇市区长 | 彰化县 線西鄉 | 部分缺失 | by:township:2000-03-18:彰化县:線西鄉 | tickets |
| 补选 | 1999-11-06 | 县市长 | 云林县 云林县 | 部分缺失 | by:mayor:1999-11-06:云林县:all | town |
| 补选 | 1999-09-26 | 县市议员 | 屏东县 第5选区 | 部分缺失 | by:council:1999-09-26:屏东县:5 | tickets |
| 补选 | 1999-09-26 | 县市议员 | 屏东县 第7选区 | 部分缺失 | by:council:1999-09-26:屏东县:7 | tickets |
| 补选 | 1999-09-26 | 县市议员 | 屏东县 第8选区 | 部分缺失 | by:council:1999-09-26:屏东县:8 | tickets |
| 补选 | 1999-09-26 | 县市议员 | 屏东县 第9选区 | 部分缺失 | by:council:1999-09-26:屏东县:9 | tickets |
| 补选 | 1999-06-26 | 县市议员 | 台东县 第2选区 | 部分缺失 | by:council:1999-06-26:台东县:2 | tickets |
| 补选 | 1999-04-17 | 县市议员 | 台南县 第8选区 | 部分缺失 | by:council:1999-04-17:台南县:8 | tickets |
| 补选 | 1999-03-27 | 国大代表 | 宜蘭縣 第一選舉區 | 部分缺失 | 1999-03-27／宜蘭縣／第一選舉區 | 专项档案 |
| 补选 | 1999-03-27 | 国大代表 | 臺南市 第一選舉區 | 部分缺失 | 1999-03-27／臺南市／第一選舉區 | 专项档案 |
| 补选 | 1999-03-27 | 国大代表 | 金門縣 金門縣選舉區 | 部分缺失 | 1999-03-27／金門縣／金門縣選舉區 | 专项档案 |
| 补选 | 1998-01-24 | 立法机构民代 | 基隆市 基隆市 | 部分缺失 | by:legislative:1998-01-24:基隆市:all | turnout、town、number、party |
| 补选 | 1998-01-24 | 立法机构民代 | 新竹县 新竹县 | 部分缺失 | by:legislative:1998-01-24:新竹县:all | turnout、town、number |
| 补选 | 1998-04-25 | 国大代表 | 新竹市 新竹市選舉區 | 部分缺失 | 1998-04-25／新竹市／新竹市選舉區 | 专项档案 |
| 补选 | 1997-11-29 | 立法机构民代 | 嘉义市 嘉义市 | 部分缺失 | by:legislative:1997-11-29:嘉义市:all | turnout、town |
| 补选 | 1997-01-25 | 乡镇市区长 | 嘉义县 竹崎鄉 | 部分缺失 | by:township:1997-01-25:嘉义县:竹崎鄉 | tickets |
| 补选 | 1997-01-19 | 县市议员 | 屏东县 第16选区 | 部分缺失 | by:council:1997-01-19:屏东县:16 | tickets |
| 补选 | 1996-09-22 | 乡镇市区长 | 嘉义县 水上鄉 | 部分缺失 | by:township:1996-09-22:嘉义县:水上鄉 | tickets |
| 补选 | 1996-09-22 | 乡镇市区长 | 嘉义县 溪口鄉 | 部分缺失 | by:township:1996-09-22:嘉义县:溪口鄉 | tickets |
| 补选 | 1996-04-21 | 乡镇市区长 | 宜兰县 宜蘭市 | 部分缺失 | by:township:1996-04-21:宜兰县:宜蘭市 | primary-source、turnout、number、party |
| 补选 | 1995-09-23 | 县市议员 | 台东县 第13选区 | 部分缺失 | by:council:1995-09-23:台东县:13 | tickets |
| 补选 | 1995-03-12 | 立法机构民代 | 花莲县 花莲县 | 部分缺失 | by:legislative:1995-03-12:花莲县:all | primary-source、town、gender |
| 定期 | 1994 | 县市议员 | 桃园市／桃园县 | 部分缺失 | 当届现任身份 43/137、分乡镇市区候选人得票明细 7/12、分乡镇市区投票统计 7/12 | geography_verification、boundary_verification、source_verification、independent_roster |
| 定期 | 1994 | 县市议员 | 原台中市 | 部分缺失 | 当届现任身份 88/89、分乡镇市区候选人得票明细 2/5、分乡镇市区投票统计 2/5 | geography_verification、source_verification、boundary_verification、independent_roster |
| 定期 | 1994 | 县市议员 | 原台中县 | 部分缺失 | 选区划分范围 7/9、当届现任身份 109/112、分乡镇市区候选人得票明细 0/9、分乡镇市区投票统计 0/9 | geography_verification、source_verification、boundary_verification、independent_roster |
| 定期 | 1994 | 县市议员 | 原台南市 | 部分缺失 | 选举人数 0/6、投票人数 0/6、无效票 0/6、完整投票概况 0/6、推荐政党 15/82、候选人性别 66/82、当届现任身份 42/82、分乡镇市区候选人得票明细 5/6、分乡镇市区投票统计 0/6 | source_verification、independent_roster、boundary_verification、geography_verification |
| 定期 | 1994 | 县市议员 | 原台南县 | 部分缺失 | 当届现任身份 34/97、分乡镇市区候选人得票明细 0/10、分乡镇市区投票统计 0/10 | source_verification、boundary_verification、independent_roster、geography_verification |
| 定期 | 1994 | 县市议员 | 苗栗县 | 部分缺失 | 投票人数 0/8、无效票 0/8、完整投票概况 0/8、选区划分范围 7/8、候选人性别 70/84、分乡镇市区候选人得票明细 1/8、分乡镇市区投票统计 0/8 | invalid_votes、ballots_cast、council_town_returns、independent_roster、geography_verification、boundary_verification、council_town_statistics、source_verification、gender |
| 定期 | 1994 | 县市议员 | 彰化县 | 部分缺失 | 候选人性别 96/109、分乡镇市区候选人得票明细 0/8、分乡镇市区投票统计 0/8 | geography_verification、council_town_returns、boundary_verification、source_verification、independent_roster、gender |
| 定期 | 1994 | 县市议员 | 南投县 | 部分缺失 | 分乡镇市区候选人得票明细 0/7、分乡镇市区投票统计 0/7 | council_town_returns、geography_verification、source_verification、independent_roster、boundary_verification |
| 定期 | 1994 | 县市议员 | 嘉义县 | 部分缺失 | 选举人数 0/7、投票人数 0/7、无效票 0/7、完整投票概况 0/7、选区划分范围 6/7、候选人性别 48/65、当届现任身份 63/65、分乡镇市区候选人得票明细 0/7、分乡镇市区投票统计 0/7 | council_town_returns、registered_voters、ballots_cast、source_verification、boundary_verification、invalid_votes、geography_verification、independent_roster、gender、incumbent_at_election |
| 定期 | 1994 | 县市议员 | 屏东县 | 部分缺失 | 选区划分范围 15/16、当届现任身份 13/116、分乡镇市区候选人得票明细 3/16、分乡镇市区投票统计 3/16 | council_town_returns、source_verification、independent_roster、geography_verification、boundary_verification、incumbent_at_election |
| 定期 | 1994 | 县市议员 | 台东县 | 部分缺失 | 当届现任身份 7/69、分乡镇市区候选人得票明细 1/14、分乡镇市区投票统计 1/14 | independent_roster、council_town_returns、boundary_verification、geography_verification、source_verification、incumbent_at_election |
| 定期 | 1994 | 县市议员 | 基隆市 | 部分缺失 | 选举人数 0/8、投票人数 0/8、无效票 0/8、完整投票概况 0/8、选区划分范围 7/8、候选人性别 52/71、当届现任身份 30/71、分乡镇市区候选人得票明细 7/8、分乡镇市区投票统计 0/8 | boundary_verification、registered_voters、invalid_votes、council_town_returns、council_town_statistics、source_verification、ballots_cast、independent_roster、geography_verification、gender、incumbent_at_election |
| 定期 | 1994 | 县市议员 | 新竹市 | 部分缺失 | 分乡镇市区候选人得票明细 1/5、分乡镇市区投票统计 1/5 | council_town_returns、historical_boundary、source_verification、boundary_verification、geography_verification、independent_roster |
| 定期 | 1994 | 县市议员 | 嘉义市 | 部分缺失 | 选举人数 0/2、投票人数 0/2、无效票 0/2、完整投票概况 0/2、分乡镇市区投票统计 0/2 | registered_voters、invalid_votes、boundary_verification、ballots_cast、independent_roster、geography_verification、council_town_statistics、source_verification |
| 定期 | 1994 | 县市议员 | 金门县 | 部分缺失 | 选区覆盖 0/5、候选人／政党记录覆盖 0/62 | boundary_verification、source_verification、geography_verification、independent_roster |
| 定期 | 1994 | 乡镇市区长 | 桃园市／桃园县 | 部分缺失 | 选区覆盖 0/13 | geography_verification、source_verification、boundary_verification、independent_roster |
| 定期 | 1994 | 乡镇市区长 | 原台中县 | 部分缺失 | 选区覆盖 0/21 | geography_verification、source_verification、boundary_verification、independent_roster |
| 定期 | 1994 | 乡镇市区长 | 原台南县 | 部分缺失 | 选区覆盖 0/31 | boundary_verification、geography_verification、independent_roster、source_verification |
| 定期 | 1994 | 乡镇市区长 | 苗栗县 | 部分缺失 | 选区覆盖 0/18 | boundary_verification、geography_verification、source_verification、independent_roster |
| 定期 | 1994 | 乡镇市区长 | 彰化县 | 部分缺失 | 选区覆盖 6/26、推荐政党 0/6 | party、geography_verification、source_verification、independent_roster、boundary_verification |
| 定期 | 1994 | 乡镇市区长 | 南投县 | 部分缺失 | 选区覆盖 2/13、候选人性别 1/2 | boundary_verification、geography_verification、independent_roster、source_verification、gender |
| 定期 | 1994 | 乡镇市区长 | 云林县 | 部分缺失 | 选区覆盖 2/20、推荐政党 0/2 | independent_roster、party、geography_verification、boundary_verification、source_verification |
| 定期 | 1994 | 乡镇市区长 | 嘉义县 | 部分缺失 | 选区覆盖 0/18 | boundary_verification、independent_roster、source_verification、geography_verification |
| 定期 | 1994 | 乡镇市区长 | 屏东县 | 部分缺失 | 选区覆盖 0/33 | source_verification、geography_verification、boundary_verification、independent_roster |
| 定期 | 1994 | 乡镇市区长 | 花莲县 | 部分缺失 | 选区覆盖 1/13、推荐政党 0/1 | boundary_verification、source_verification、geography_verification、independent_roster、party |
| 定期 | 1994 | 乡镇市区长 | 台东县 | 部分缺失 | 选区覆盖 3/16、推荐政党 0/4 | party、source_verification、boundary_verification、geography_verification、independent_roster |
| 定期 | 1994 | 乡镇市区长 | 澎湖县 | 部分缺失 | 推荐政党 0/14 | boundary_verification、party、source_verification、geography_verification、independent_roster |
| 定期 | 1994 | 乡镇市区长 | 金门县 | 部分缺失 | 选区覆盖 0/6 | independent_roster、geography_verification、boundary_verification、source_verification |
| 定期 | 1994 | 乡镇市区长 | 连江县 | 部分缺失 | 投票人数 2/4、无效票 2/4、完整投票概况 2/4、推荐政党 3/4 | party、source_verification、ballots_cast、geography_verification、invalid_votes、boundary_verification |
| 补选 | 1993-03-13 | 乡镇市区长 | 台北县 新店市 | 部分缺失 | by:township:1993-03-13:台北县:新店市 | tickets |
| 补选 | 1993-02-20 | 乡镇市区长 | 嘉义县 六腳鄉 | 部分缺失 | by:township:1993-02-20:嘉义县:六腳鄉 | tickets |
| 补选 | 1993-10-02 | 国大代表 | 臺中縣 第三選舉區 | 部分缺失 | 1993-10-02／臺中縣／第三選舉區 | 专项档案 |
| 定期 | 1992 | 立法机构民代 | 金门县 | 部分缺失 | 分乡镇市区候选人得票明细 0/1、分乡镇市区投票统计 0/1 | regional_town_returns、geography_verification、boundary_verification、source_verification |
| 补选 | 1992-10-03 | 乡镇市区长 | 南投县 鹿谷鄉 | 部分缺失 | by:township:1992-10-03:南投县:鹿谷鄉 | tickets |
| 补选 | 1992-03-28 | 乡镇市区长 | 金门县 金城鎮 | 部分缺失 | by:township:1992-03-28:金门县:金城鎮 | tickets |
| 定期 | 1991 | 国大代表 | 台北市 | 部分缺失 | 区域候选人完整票表 0/3、当届原始选区边界 0/3、台北市第1、3区公报姓名号次一致 49/50、台北市第1、3区公报明确推荐 41/50、区域选区独立原件（非二手暂存） 0/3 | town_returns、direct_identity_review、party、boundary_verification、candidate_results、independent_roster、geography_verification、historical_boundary、source_verification、ballot_number |
| 定期 | 1991 | 国大代表 | 原台中市 | 部分缺失 | 区域候选人完整票表 0/2、区域选区投票统计 0/2、当届原始选区边界 0/2、公报明确登记推荐 16/17、公报原印明确无 0/17、区域选区独立原件（非二手暂存） 0/2 | turnout、town_returns、party、direct_identity_review、independent_roster、boundary_verification、source_verification、candidate_results、geography_verification、historical_boundary |
| 定期 | 1991 | 国大代表 | 原高雄市 | 部分缺失 | 区域候选人完整票表 0/2、当届原始选区边界 0/2、公报明确登记推荐 26/30、区域选区独立原件（非二手暂存） 0/2 | town_returns、independent_roster、boundary_verification、geography_verification、historical_boundary、source_verification、candidate_results、party、direct_identity_review |
| 定期 | 1991 | 国大代表 | 新竹县 | 部分缺失 | 区域候选人完整票表 0/1、区域选区投票统计 0/1、当届原始选区边界 0/1、公报登记时明确推荐 7/9、公报明确原印无／无党无派 0/9、区域选区独立原件（非二手暂存） 0/1 | turnout、town_returns、direct_identity_review、party、boundary_verification、source_verification、historical_boundary、geography_verification、independent_roster、candidate_results |
| 定期 | 1991 | 国大代表 | 苗栗县 | 部分缺失 | 区域候选人完整票表 0/2、区域选区投票统计 0/2、当届原始选区边界 0/2、新增公报明确登记推荐 13/14、区域选区独立原件（非二手暂存） 0/2 | town_returns、turnout、direct_identity_review、historical_boundary、geography_verification、independent_roster、candidate_results、boundary_verification、source_verification、party |
| 定期 | 1991 | 国大代表 | 彰化县 | 部分缺失 | 区域候选人完整票表 0/4、区域选区投票统计 0/4、当届原始选区边界 0/4、公报明确登记推荐 24/28、公报原印明确无 2/28、区域选区独立原件（非二手暂存） 0/4 | turnout、town_returns、party、boundary_verification、source_verification、geography_verification、independent_roster、candidate_results、direct_identity_review、historical_boundary |
| 定期 | 1991 | 国大代表 | 云林县 | 部分缺失 | 区域候选人完整票表 0/2、区域选区投票统计 0/2、当届原始选区边界 0/2、新增公报明确登记推荐 13/14、区域选区独立原件（非二手暂存） 0/2 | turnout、town_returns、direct_identity_review、geography_verification、independent_roster、source_verification、boundary_verification、candidate_results、historical_boundary、party |
| 定期 | 1991 | 国大代表 | 嘉义县 | 部分缺失 | 区域候选人完整票表 0/2、区域选区投票统计 0/2、当届原始选区边界 0/2、公报登记时明确推荐 10/12、公报明确原印无／无党无派 1/12、区域选区独立原件（非二手暂存） 0/2 | town_returns、turnout、boundary_verification、party、historical_boundary、candidate_results、direct_identity_review、independent_roster、source_verification、geography_verification |
| 定期 | 1991 | 国大代表 | 屏东县 | 部分缺失 | 区域候选人完整票表 0/2、区域选区投票统计 0/2、当届原始选区边界 0/2、公报明确登记推荐 16/20、区域选区独立原件（非二手暂存） 0/2 | turnout、town_returns、historical_boundary、boundary_verification、candidate_results、source_verification、geography_verification、direct_identity_review、party、independent_roster |
| 定期 | 1991 | 国大代表 | 澎湖县 | 部分缺失 | 区域候选人完整票表 0/1、区域选区投票统计 0/1、当届原始选区边界 0/1、公报登记时明确推荐 4/5、公报明确原印无／无党无派 1/5、澎湖分乡镇候选票（同期原印部分列） 12/30、区域选区独立原件（非二手暂存） 0/1 | town_returns、turnout、historical_boundary、independent_roster、party、candidate_results、boundary_verification、direct_identity_review、source_verification、geography_verification |
| 定期 | 1991 | 国大代表 | 基隆市 | 部分缺失 | 区域候选人完整票表 0/1、区域选区投票统计 0/1、当届原始选区边界 0/1、公报登记时明确推荐 7/9、公报明确原印无／无党无派 1/9、区域选区独立原件（非二手暂存） 0/1 | turnout、town_returns、party、geography_verification、candidate_results、source_verification、boundary_verification、historical_boundary、direct_identity_review、independent_roster |
| 定期 | 1991 | 国大代表 | 新竹市 | 部分缺失 | 区域候选人完整票表 0/1、区域选区投票统计 0/1、当届原始选区边界 0/1、公报明确原印无／无党无派 0/6、新竹市地方统计（市志转录待原表） 19/20、区域选区独立原件（非二手暂存） 0/1 | town_returns、turnout、geography_verification、independent_roster、source_verification、boundary_verification、direct_identity_review、historical_boundary、candidate_results |
| 定期 | 1991 | 国大代表 | 嘉义市 | 部分缺失 | 区域候选人完整票表 0/1、区域选区投票统计 0/1、当届原始选区边界 0/1、公报登记时明确推荐 3/4、公报明确原印无／无党无派 1/4、区域选区独立原件（非二手暂存） 0/1 | town_returns、turnout、historical_boundary、candidate_results、direct_identity_review、independent_roster、source_verification、geography_verification、party、boundary_verification |
| 定期 | 1991 | 国大代表 | 金门县 | 部分缺失 | 区域候选人完整票表 0/1、区域选区投票统计 0/1、当届原始选区边界 0/1、公报明确原印无／无党无派 0/4、区域选区独立原件（非二手暂存） 0/1 | town_returns、turnout、independent_roster、geography_verification、direct_identity_review、source_verification、boundary_verification、historical_boundary、candidate_results |
| 定期 | 1991 | 国大代表 | 连江县 | 部分缺失 | 区域候选人完整票表 0/1、区域选区投票统计 0/1、当届原始选区边界 0/1、公报登记时明确推荐 2/3、公报明确原印无／无党无派 1/3、连江分乡实投及无效票 0/8、区域选区独立原件（非二手暂存） 0/1 | town_returns、turnout、direct_identity_review、independent_roster、historical_boundary、boundary_verification、geography_verification、candidate_results、party、source_verification |
| 补选 | 1990-08-18 | 立法机构民代 | 嘉义市 嘉义市 | 部分缺失 | by:legislative:1990-08-18:嘉义市:all | tickets |
| 定期 | 1989 | 县市议员 | 台北市 | 部分缺失 | 台北市投票日现任身份 14/100、台北市候选人性别（实际任职补证） 52/100、台北市逐人票表原件核验（已存二手100行） 0/100 | independent_roster、source_verification、boundary_verification、geography_verification |
| 补选 | 1988-08-06 | 县市议员 | 屏东县 第13选区 | 部分缺失 | by:council:1988-08-06:屏东县:13 | tickets |
| 补选 | 1987-08-15 | 县市议员 | 屏东县 第5选区 | 部分缺失 | by:council:1987-08-15:屏东县:5 | tickets |
| 补选 | 1990-06-16 | 国大代表 | 新竹縣 新竹縣選舉區 | 缺档 | 1990-06-16／新竹縣／新竹縣選舉區 | 专项档案 |
