# 2026-12-07 补选研究交接：2006–2008 地方补选目录缺口

研究数据及脚本：`sources/history-expansion/research/2006-2008-local-by-election-catalog-gaps/`。以下是有限期间的目录排查，不是全库完整度分母；中央统计按补选人数，仓库场次按实际投票日期和选区，不视两种单位普遍等价。以乡／镇后缀筛选，不把县辖市或重行选举自动并入。议员数量缺口是待对齐线索，不能按差额推断确切场次。

| 期间 | 中选会备查汇总 | 现库可按类别配对 | 继续查找 |
|---|---|---|---|
| 2006上半年 | [第358次，PDF 2](https://web.cec.gov.tw/api/file/56fe8f4b-b3f4-4a1f-91a6-f96dcaaf1172.pdf#page=2)：乡／镇长2人、县长1人 | 乡／镇长0、县长1 | 优先成功镇；另一席仍未定位 |
| 2007上半年 | [第367次，PDF 2](https://web.cec.gov.tw/api/file/8fe2962d-c338-4d08-ba43-d1f0447edc34.pdf#page=2)：乡／镇长9人、县议员2人、市长1人 | 乡／镇长8场、县议员1场、市长1场 | 查名单或原统计附表；不要用错误标年补足 |
| 2007下半年 | [第375次，PDF 2](https://web.cec.gov.tw/api/file/9db403a2-8f94-4ae6-8c39-3d2c3439485d.pdf#page=2)：乡／镇长5人、市议员1人 | 乡／镇长4场、市议员1场 | 优先柳营乡 |
| 2008上半年 | [第379次，PDF 2](https://web.cec.gov.tw/api/file/4d20120a-6eb4-4324-b439-303c2a0cde3a.pdf#page=2)：乡／镇长3人、县议员2人 | 乡／镇长3场、县议员1场；斗六为县辖市，单列 | 查另一个县议员条目及中央汇总的分类边界 |

## 两处未收录线索

- **台东县成功镇第15届镇长**：[监察院实录 PDF 252](https://www.cy.gov.tw/AP_Home/Op_Upload/eDoc/%E5%87%BA%E7%89%88%E5%93%81/97/0970000141009701309b.pdf#page=252)载2006年12月已有本次补选的会计报告，另有[同期官方公报 PDF 43](https://www-ws.cy.gov.tw/Download.ashx?icon=..pdf&n=MDk2MDAwMDA0MjU3NCjlhagpLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvQ3lPbGRGaWxlL09wX1VwbG9hZC9lRG9jL%2BWFrOWgsS85Ni8wOTYwMDAwMDQyNTc0KOWFqCkucGRm#page=43)索引复核，[中央社回顾](https://n.yam.com/Article/20120318311267)确认侯武成再参选并当选。网上常见2007-04-22与2006年已刊的档案冲突，不采用；也不把月日平移到2006年。当前挂无日期研究键，下一步查台东县选委会公告或县府2006年公报的实际投开票日和正式结果。
- **台南县柳营乡第15届乡长**：[当届选务日程](https://web.cec.gov.tw/tnec/article/13439)定2007-12-01为预定投票日，预定11-20公告候选人、11-27公告选民总数、12-08公告当选人；[2008年在任报道](https://kmfinance.kinmen.gov.tw/News.aspx?Create=1&PageSize=20&n=55FDE4EAE7CDA1E6&page=20823&sms=4FEFD09995C4BB81&sn=0EBE226EBDDC35EB)与下半年汇总差额仅作旁证，待实际结果或当选公告，不将预定日期、任职或统计差额认作正式结果。

## 现库证据复核

- **2007清水镇长补选**（`by:township:2007-10-20:台中县:清水鎮#primary-source`）：直接目验[官方结果清册 PDF 1](https://web.cec.gov.tw/api/file/c18c374c-dfba-43ce-9d9b-fd0e3f3d16cd.pdf#page=1)，三名候选人的号次、姓名、性别、票数和当选状态均吻合；OCR中的廖秋月、楊世霖不采。3人和25,468张有效票不重复作为增量。审核可把得票、当选的旧来源标签由待原件调整为已见正式原件，而非宣称独立票表齐全。[清水镇志表4-1-9](https://www.taichung.gov.tw/media/270401/551110255171.pdf#page=307)是代表政党交叉佐证，仍保留选委会清册中的两个正式推荐空栏。
- **2007芦竹**：第232次会议的29,411在重新验票语境，等于现库初次候选人票之和且与公布的34.27%不相容于同一分母；不填为实际投票人数。原记录处理恰当，不重复提交。

从仓库根运行 `python3 sources/history-expansion/research/2006-2008-local-by-election-catalog-gaps/verify.py`。生产档案、网页、正式完整度与部署均不改。
