# 2008-05-11 原台北县瑞芳、乌来两场乡镇长补选

- 对照 `9758b20b1f8acecdc57933c5b4a7fd6d4277065b` 的正式资产、统一审计、任务库、补选队列、研究台账、主聊天工作记录及开放 PR。任务：`by:township:2008-05-11:台北县:烏來鄉#tickets`、`by:township:2008-05-11:台北县:瑞芳鎮#primary-source`、`by:township:2008-05-11:台北县:瑞芳鎮#turnout`。不改上述任务状态。
- **新增待验收：两项投票日现任字段。** [《乌来乡志》表3-2-1，PDF 21／书页160](https://www.wulai.ntpc.gov.tw/userfiles/3291100/files/4_%E7%AC%AC%E4%B8%89%E7%AF%87_%E5%9C%B0%E6%96%B9%E8%87%AA%E6%B2%BB%E8%88%87%E8%A1%8C%E6%94%BF(1).pdf#page=21)载鍾鼎昌 2008-02-18 起代理第15届乡长，張金榮 2008-05-20 补选就职；在 5 月 11 日投票当日，已知参选者張金榮与陳金明均非现任（原为空）。乡志的就职日期不替代投票日期。
- **补齐官方范围证据。** [正式设置公告，PDF 1–3／印刷84–86](https://web.cec.gov.tw/api/file/5a7acc19-9639-4b31-b348-778e61919a25.pdf)：瑞芳 46 所对应 34 里，乌来 5 所对应 5 村；分所的里、邻归属已逐行转录。原页眉三页均写「烏來鄉」，前两页的地点、里名及 46 所计数与[第283次会议纪要 PDF 2](https://web.cec.gov.tw/api/file/5a5a2412-46b1-44f1-a937-a123ca3c1f3b.pdf#page=2)一致，第三页 5 村亦与该纪要一致；按行政区实体修正归属，保留原件异文。这是法定地域证据和寻找计票表的索引，不是计票数据或新的必需审计层级。
- **未解决：** 乌来仍缺两名候选人身份、三名落选者票数及四项投票统计；仅凭跨届同名不补陳金明性别。瑞芳原有四人票表保持原样，官方只有已知当选人 7,040 票，尚未拿到其余候选人官方计票或投票四项；地方整理所称不足五成不转成具体数值。2008年县选委会纪要公开 PDF 没有所列结果附件，现行站台导览未列该专页。下一步按公告原页码查两场补选原公报及选务中心汇总表。
- 交付：`sources/history-expansion/research/2008-taipei-ruifang-wulai-by-election/`。核验：`python sources/history-expansion/research/2008-taipei-ruifang-wulai-by-election/verify.py assets/history-by-elections.json 原公告.pdf 乌来乡志.pdf`；验证编号、村里分组、邻号互斥连续、生产基线两字段为空与两个原件 SHA-256。未改正式数据或部署。
