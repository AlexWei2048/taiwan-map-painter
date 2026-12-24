# 2026 年 12 月 24 日历史地图与票表复核

基于 #1341 实测，#1342 的补选公告未计入本批增量。请蛋卷在统一发布分支重建审计、任务库和看板，核验 Pages 后登记上线。

## 地图实际覆盖

97 组已接入定期选举村里数据共 1,615 个县市视图，528,692 个原始统计单元。38 个原无图形的视图已能显示部分或全部历史参考图形，另改善 12 个。新图层含 3,779 个关联，替换旧关联 20 个，净增 3,759 个。尚未关联图形的统计单元从 57,794 降至 54,035，含零值占位等，不能等同于独立村里数。

全部新增图层只作历史参考。嘉义市 2008 年平地和山地票保留东、西区整组，未把票数分给里，建国里、大业里缺图部分留空。原台南市安南区按当届名录回并分里前范围。图源、组别和校验值见 [构建脚本](../../scripts/build-village-reference-extension.py) 与各县市图层。1992、1995、1998、2001、2004 年区域民代选区数及乡镇归属审计未发现遗漏，轮廓仍用现代参考线，不能确认为投票日法定边界。

|县市|年份、选举、票种、地区代码|图层关联|本视图仍未关联|
|---|---|---:|---:|
| 金门县 | 1993-mayor-regional-09020 | 21 | 1 |
| 桃园县 | 1993-mayor-regional-10003 | 63 | 293 |
| 桃园县 | 2002-council-regional-10003 | 41 | 275 |
| 桃园县 | 2004-president-regional-10003 | 73 | 388 |
| 基隆市 | 1997-mayor-regional-10017 | 24 | 0 |
| 基隆市 | 2001-mayor-regional-10017 | 25 | 0 |
| 基隆市 | 2002-council-plains-10017 | 149 | 0 |
| 基隆市 | 2002-council-regional-10017 | 149 | 0 |
| 新竹市 | 1993-mayor-regional-10018 | 63 | 47 |
| 新竹市 | 2002-council-regional-10018 | 24 | 0 |
| 新竹市 | 2004-president-regional-10018 | 68 | 50 |
| 台中市 | 1993-mayor-regional-10019 | 192 | 4 |
| 台中市 | 1997-mayor-regional-10019 | 86 | 0 |
| 台中市 | 2001-mayor-regional-10019 | 16 | 0 |
| 台中市 | 2002-council-plains-10019 | 192 | 3 |
| 台中市 | 2002-council-regional-10019 | 161 | 3 |
| 嘉义市 | 1992-legislative-regional-10020 | 100 | 9 |
| 嘉义市 | 1993-mayor-regional-10020 | 100 | 10 |
| 嘉义市 | 1994-governor-regional-10020 | 100 | 10 |
| 嘉义市 | 1994-provincial-council-regional-10020 | 100 | 10 |
| 嘉义市 | 1995-legislative-regional-10020 | 97 | 12 |
| 嘉义市 | 1996-national-assembly-regional-10020 | 100 | 10 |
| 嘉义市 | 1996-president-regional-10020 | 100 | 10 |
| 嘉义市 | 1997-mayor-regional-10020 | 100 | 10 |
| 嘉义市 | 1998-council-regional-10020 | 100 | 10 |
| 嘉义市 | 1998-legislative-regional-10020 | 100 | 10 |
| 嘉义市 | 2000-president-regional-10020 | 98 | 10 |
| 嘉义市 | 2001-legislative-regional-10020 | 100 | 8 |
| 嘉义市 | 2001-mayor-regional-10020 | 100 | 8 |
| 嘉义市 | 2002-council-regional-10020 | 51 | 2 |
| 嘉义市 | 2004-legislative-regional-10020 | 100 | 8 |
| 嘉义市 | 2005-council-regional-10020 | 100 | 8 |
| 嘉义市 | 2005-mayor-regional-10020 | 100 | 8 |
| 嘉义市 | 2005-national-assembly-party-10020 | 100 | 8 |
| 嘉义市 | 2008-legislative-mountain-10020 | 2 | 108 |
| 嘉义市 | 2008-legislative-plains-10020 | 2 | 108 |
| 台南市 | 1992-legislative-regional-10021 | 48 | 201 |
| 台南市 | 1993-mayor-regional-10021 | 48 | 200 |
| 台南市 | 1994-governor-regional-10021 | 48 | 204 |
| 台南市 | 1994-provincial-council-regional-10021 | 48 | 204 |
| 台南市 | 1995-legislative-regional-10021 | 48 | 203 |
| 台南市 | 1996-national-assembly-regional-10021 | 48 | 204 |
| 台南市 | 1996-president-regional-10021 | 48 | 204 |
| 台南市 | 1997-mayor-regional-10021 | 48 | 204 |
| 台南市 | 1998-council-regional-10021 | 48 | 204 |
| 台南市 | 1998-legislative-regional-10021 | 50 | 212 |
| 台南市 | 2000-president-regional-10021 | 50 | 212 |
| 台南市 | 2001-legislative-regional-10021 | 50 | 210 |
| 台南市 | 2001-mayor-regional-10021 | 50 | 170 |
| 台南市 | 2002-council-regional-10021 | 50 | 210 |

## 乡镇票表纠错

[政大具名原表链接和摘要](20261223-1997-2001-town-label-adjudication/proof.json) 中的 heldCycles 仍不用于补村里。重新下载 22 张表并逐一核对摘要、乡镇名、号次、得票、选举人数、投票数、有效票及无效票。仅纠正县内整组错位，保留头份镇当届地名。103 条乡镇市区记录涉及 367 项候选人得票，其中 366 项数值改变，412 项统计改变。县市合计不变。1997 年有 18 条、2001 年有 10 条的领先者改变。1997 年归在 1998 周期的 7 条异常消除。可用 node scripts/check-named-mayor-returns.cjs /tmp/mayor-originals 复查。

|年份与县市|已纠正的乡镇市区|
|---|---|
| 1997 苗栗县 | 头份镇、三义乡、三湾乡、狮潭乡、卓兰镇、通霄镇、头屋乡、公馆乡、后龙镇、西湖乡、南庄乡、竹南镇、铜锣乡、造桥乡、大湖乡、苑里镇 |
| 1997 彰化县 | 鹿港镇、花坛乡、线西乡、二林镇、溪州乡、竹塘乡、大城乡、芳苑乡、和美镇、芬园乡、伸港乡、福兴乡、秀水乡 |
| 1997 嘉义县 | 六脚乡、梅山乡、竹崎乡、中埔乡、义竹乡、溪口乡、大林镇、民雄乡、新港乡、东石乡、朴子市、鹿草乡 |
| 1997 花莲县 | 凤林镇、新城乡、吉安乡、寿丰乡 |
| 1997 基隆市 | 仁爱区、中山区、安乐区、暖暖区、七堵区、信义区 |
| 1997 台中市 | 西区、东区、北区、南区 |
| 2001 苗栗县 | 头份镇、三义乡、三湾乡、狮潭乡、卓兰镇、通霄镇、头屋乡、公馆乡、后龙镇、西湖乡、南庄乡、竹南镇、铜锣乡、造桥乡、大湖乡、苑里镇 |
| 2001 彰化县 | 二林镇、溪州乡、竹塘乡、大城乡、芳苑乡、和美镇、芬园乡、伸港乡、福兴乡、秀水乡 |
| 2001 嘉义县 | 六脚乡、梅山乡、竹崎乡、中埔乡、义竹乡、溪口乡、大林镇、民雄乡、新港乡、东石乡、朴子市、鹿草乡 |
| 2001 基隆市 | 仁爱区、中山区、安乐区、暖暖区、七堵区、信义区 |
| 2001 台中市 | 北区、南区、西区、东区 |

## 已接入票表核验与剩余问题

[2005 年国大代表中选会原件核对](../../scripts/check-assembly-2005-returns.py) 共 104 份文件。全台、25 县市、368 乡镇市区、7,785 村里共 8,179 个统计单元，98,148 项名单票和 32,716 项投票统计相符。消除 25 条待核实，票数无增量，未改变历史边界状态。复核命令为 python scripts/check-assembly-2005-returns.py /tmp/assembly-originals --fetch。

两批合计使核心待核实从 837 降至 805，冲突仍有 51 条。以下按审计周期与字段列出剩余待核实，分县明细由统一发布时重建的 data-completeness.csv 提供。补选队列单列。

|周期|类别|待核实字段|记录数|
|---|---|---|---:|
| 1989|legislative|county_returns | 25 |
| 1989|legislative|elected | 49 |
| 1989|legislative|gender | 24 |
| 1989|legislative|incumbent_at_election | 25 |
| 1989|legislative|independent_roster | 50 |
| 1989|legislative|party | 25 |
| 1989|legislative|town_returns | 25 |
| 1989|legislative|turnout | 25 |
| 1989|mayor|gender | 1 |
| 1989|mayor|incumbent_at_election | 1 |
| 1989|mayor|party | 1 |
| 1989|mayor|town_returns | 2 |
| 1989|mayor|town_turnout | 2 |
| 1989|provincial-council|gender | 17 |
| 1989|provincial-council|historical_boundary | 1 |
| 1989|provincial-council|incumbent_at_election | 21 |
| 1989|provincial-council|minority_town_returns | 1 |
| 1989|provincial-council|minority_turnout | 1 |
| 1989|provincial-council|party | 20 |
| 1989|provincial-council|reserved_seats_mountain | 1 |
| 1989|provincial-council|reserved_seats_original_notice | 12 |
| 1989|provincial-council|reserved_seats_plains | 1 |
| 1989|provincial-council|source_verification | 22 |
| 1989|provincial-council|town_returns | 20 |
| 1990|council|ballot_number | 3 |
| 1990|council|ballots_cast | 1 |
| 1990|council|candidate_results | 3 |
| 1990|council|district_scope | 4 |
| 1990|council|district_turnout | 1 |
| 1990|council|elected | 2 |
| 1990|council|gender | 3 |
| 1990|council|historical_boundary | 1 |
| 1990|council|incumbent_at_election | 5 |
| 1990|council|independent_roster | 2 |
| 1990|council|invalid_votes | 1 |
| 1990|council|party | 5 |
| 1990|council|registered_voters | 1 |
| 1990|council|reserved_seats | 4 |
| 1990|council|town_returns | 4 |
| 1990|council|valid_votes | 1 |
| 1990|township|candidate_results | 4 |
| 1990|township|elected | 1 |
| 1990|township|gender | 3 |
| 1990|township|historical_boundary | 3 |
| 1990|township|incumbent_at_election | 4 |
| 1990|township|independent_roster | 4 |
| 1990|township|party | 4 |
| 1990|township|source_verification | 2 |
| 1990|township|town_turnout | 6 |
| 1991|national-assembly|ballot_number | 4 |
| 1991|national-assembly|candidate_results | 22 |
| 1991|national-assembly|direct_identity_review | 25 |
| 1991|national-assembly|historical_boundary | 26 |
| 1991|national-assembly|incumbent_at_election | 2 |
| 1991|national-assembly|independent_roster | 22 |
| 1991|national-assembly|minority_town_returns | 1 |
| 1991|national-assembly|minority_turnout | 1 |
| 1991|national-assembly|party | 20 |
| 1991|national-assembly|reserved_seats_list_original | 1 |
| 1991|national-assembly|source_verification | 26 |
| 1991|national-assembly|town_returns | 23 |
| 1991|national-assembly|turnout | 21 |
| 1992|legislative|historical_boundary | 1 |
| 1992|legislative|regional_town_candidate_transposition | 1 |
| 1994|council|historical_boundary | 4 |
| 1994|governor|historical_boundary | 1 |
| 1994|governor|source_verification | 22 |
| 1994|provincial-council|historical_boundary | 1 |
| 1994|provincial-council|incumbent_at_election | 6 |
| 1994|provincial-council|minority_town_returns | 1 |
| 1994|provincial-council|minority_turnout | 1 |
| 1994|provincial-council|reserved_seats_mountain | 1 |
| 1994|provincial-council|reserved_seats_original_notice | 22 |
| 1994|provincial-council|reserved_seats_plains | 1 |
| 1994|provincial-council|source_verification | 22 |
| 1996|national-assembly|ballot_number | 1 |
| 1996|national-assembly|gender | 1 |
| 1996|national-assembly|historical_boundary | 26 |
| 1996|national-assembly|incumbent_at_election | 13 |
| 1996|national-assembly|minority_town_returns | 1 |
| 1996|national-assembly|minority_turnout | 1 |
| 1996|national-assembly|party | 4 |
| 1996|national-assembly|regional_town_printed_vote_verification | 2 |
| 1996|national-assembly|reserved_seats_list_original | 1 |
| 1996|national-assembly|reserved_seats_original_notice | 1 |
| 1996|national-assembly|source_verification | 26 |
| 1996|national-assembly|town_returns | 1 |
| 1996|president|historical_boundary | 1 |
| 1998|council|reserved_seats | 1 |
| 2000|president|historical_boundary | 1 |
| 2005|national-assembly|historical_boundary | 1 |
| 2005|national-assembly|source_verification | 1 |
