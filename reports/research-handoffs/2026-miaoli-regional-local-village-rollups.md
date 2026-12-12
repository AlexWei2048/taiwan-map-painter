# 2026 苗栗区域议员及乡镇市长逐所转村里

依据[苗栗11月13日修正公告](https://web.cec.gov.tw/mlec/article/65763)一般选民里邻栏、[中选会11月30日报告](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026111949/06212101013007826003.pdf#page=4)印刷第1–2页（跨村调整为原住民议员票，其余公职票维持户籍地所），以及 #740 所号与村里核对。以 #731 四项统计、#734 和 #735 明细计算，不重交票表或映射原件。

- 18场乡镇市长：508所 → 277村里、613候选票格、1,108项统计；275,261有效票，39候选总票一致。
- 县议员区域1–6区：508所 → 277个选区×村里单元、2,668候选票格、1,108项统计；276,393有效票，52候选总票一致。
- 四项逐所闭合，各所候选票和对实际有效票；24个选区/乡镇选举的四项统计及全部91个候选总票对上正式历史档案。原件及现库关联证据不算三源独立核验。
- 复现：`python verify.py <#740 general-precinct-scope.json> <#731 station-voting-statistics.csv.gz> <#734 station-candidate-votes.csv.gz> <#735 station-candidate-votes.csv.gz> <main assets/history-2026.json>`。两类票的村里结果都是计算汇总，不是原印小计，不合并计数，不纳入平地/山地，不改正式库和地图。
