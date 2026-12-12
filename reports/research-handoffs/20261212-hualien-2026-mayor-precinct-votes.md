# 2026 花莲县长：344所逐所候选票

任务 `village-scope:mayor:2026:花莲县`。只补2026-11-28县长候选人逐所得票，不重录 #722 统计或 #693 一般辖区。

- 13乡镇市、344实体所、4人，共1,376项候选票（75项为原表真实零值）；保留中选会344张TC逐所表、13张乡级小计、13个所号索引及1张县级票表，计371份。原文候选人姓名、性别、推荐标签、原票率、真零和原件指纹留存。
- 344所候选票和与 #722 SC 逐所有效票一致；逐所相加与官方乡级小计及主库52项乡级、4项县级候选得票一致。全县有效票167,302。与[县级计票表](https://vote.cec.gov.tw/2026-local/zh-TW/TC/10015000000000000.html)的当选标记一致，只作同一计票来源复核，不作第二套独立当选证明或更改。
- 逐所票表未印票种对应的村里及邻别。#693 的一般公告不用于分票；玉里泰昌里14邻0304/0305两处仍不裁定。本批不改正式数据、地图、审计或部署，不称整县村里票收齐。
- 计票网页页眉「已送」0/1或0/344为原表所见；以实际候选表和上级闭合核实票数。政大和TaiwanVotes逐所字段未查。

复跑：下载 [#722 固定版本投票统计](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/b35373cfc4186709828292b59ad291899849bfe8/sources/history-expansion/research/2026-hualien-precinct-turnout/station-voting-statistics.csv.gz)，运行 `python verify.py history-2026.json station-voting-statistics.csv.gz`。
