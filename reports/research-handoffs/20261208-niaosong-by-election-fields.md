# 2007-11-10 原高雄县鸟松乡长补选：候选人字段

基线 `f0b53103ce627be688ca18329d70b8df38c4cf8f`。已查统一规范、正式资产、审计、补选队列、台账和开放 PR；`#428` 已合入的三场议员补选与本场不重叠。对应待办 `by:township:2007-11-10:高雄县:鳥松鄉#tickets`；本次不关闭。

- 陳金川性别建议补为男，等级为**跨届核验**而非当届公报。 [2007 年原名录](https://web.cec.gov.tw/api/file/0a7f7b9f-8566-4c9f-b523-e2d046dcc0e7.pdf#page=1)列鸟松乡第3号；[2002 年中选会原始候选人表存档](https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/2002%E9%84%89%E9%8E%AE%E5%B8%82%E9%95%B7%E9%81%B8%E8%89%89/elcand.csv)第632行列同县同乡同职第2号，性别码1（正式库解码为男），上一届同场亦有張美瑤；[TaiwanVotes](https://taiwanvotes.tw/%E5%80%99%E9%81%B8%E4%BA%BA/?n=%E9%99%B3%E9%87%91%E5%B7%9D)核对2002乡长参选身份。2007名录无性别或出生年，保留跨届证据限制；不移用2002的无党籍、号次或得票。嘉义市里长同名项不是这条跨届证据。
- [同期报道的索引](https://www.epochtimes.com/b5/news391_39146.htm)称王慧玲获民进党高雄县党部征召，现行分页打开没有原报道正文；征召也不等于办理推荐登记。保留线索，**不建议填正式推荐字段**。
- [第247次会议](https://web.cec.gov.tw/api/file/0950e718-6033-4c44-a75f-eed5b43ec8c9.pdf#page=2)公开文件未带票表附件；张美瑶 5,219 票已在正式库，不重复。两名落选者票数及全乡投票四项仍缺。监察院2008-03-07公告索引指向该场财务公开，可找进一步身份资料但不能代替票表。下一步按会议附件名称查结果清册及26所投开票原表，优先候选人选举公报。
- 验证：`python sources/history-expansion/research/2007-niaosong-by-election-fields/verify.py assets/history-by-elections.json elcand.csv 2007-10-30公告.pdf`。只提交研究文件及底稿校验，不改正式数据或审计。
