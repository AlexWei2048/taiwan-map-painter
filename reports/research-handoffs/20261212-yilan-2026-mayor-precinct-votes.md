# 2026 宜兰县长：逐所候选人票表

对应任务 `village-scope:mayor:2026:宜兰县`；补原始逐所得票，不重复 #713 的四项投票统计、#695 的选前人数或 #696 的辖邻公告。现有主线县乡票仅对账，不重录。

- 2026-11-28，12乡镇市，436个投开票所，每所都有5名候选人记录，2,180项候选人得票。原件为中选会 TC 候选人得票数：436张逐所表、12张乡镇小计和12个所号索引，逐件网址和SHA256见清单。票率按有效票复算；照录128项真实零值。
- 每所五名候选人票和等于 #713 中选会 SC 对应有效票，逐所汇总与12份官方乡镇票表、主线60项乡级候选票和5项县级票一致，县级有效票245,288。两种计票页面同属中选会，不当独立交叉验证，政大和TaiwanVotes精确逐所尚未查。
- 逐所候选票表未印村里范围；不依据投票所名称或地址归村、不分摊、不改地图。下一轮可核对票种专属、投票日有效的明确辖区，再提村里汇总。
- 已送投票所页眉可显示0/1；保留原件，实际候选票以逐所表及逐级对账核验。不把该页眉当作缺票。只提交研究PR，不改正式数据、任务分母或部署。

复跑：从 [#713 钉住版本](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/2cbdc35ec57b1a3784cdfc62454568089c75dc30/sources/history-expansion/research/2026-yilan-precinct-turnout/station-voting-statistics.csv.gz)取得统计，再运行 `python verify.py history-2026.json station-voting-statistics.csv.gz`（历史文件用核验时的 main）。保存的CSV解压后为UTF-8。
