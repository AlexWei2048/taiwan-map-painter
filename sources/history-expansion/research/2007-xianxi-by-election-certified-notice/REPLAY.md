# #622：2007 線西鄉長補選吸收回執

只处理补选票表任务 `by:township:2007-04-15:彰化县:線西鄉#tickets`；不与2000、2003补选或2015重行选举相并。已上线两名候选人的名录、出缺补选性质、蔡麗娟4,520票／当选／正式推荐不重新提交。原签章公告的日期、文号、档案定位及旧文件指纹也已在 main 研究档案相同记载；两份材料是同一原件，不算独立来源。本轮未能重新下载签章原档，保留历史指纹，不伪造新的读取结果。未发现可靠落选人票数或全票表。

可复现：从回执指定 main 取得 assets/history-by-elections.json（production.json）、sources/history-expansion/research/changhua-xianxi-by-election-evidence/evidence.json（main-evidence.json）及 reports/by-election-backfill-queue.json；相同资产从 GitHub Pages 分别保存为 online.json；从回执 URL 下载 minutes243.html、minutes244.html。离线运行 python /path/to/replay-main-and-minutes.py > result.json，再与 existing-data-replay.json 逐字节比较。旧 verify.py 也可不带 PDF 重跑数值检查。两份官方会议原件已重新取得，与主库记录指纹相符。

接续索引：第243次记录提到预定3月30日10时抽签（不是已取得抽签结果）；第244次记录提到4月4日彰選四字第09612501991–3號函（跨三场的竞选办事处函，不是得票表），下一步只查档案目录中的当届抽签结果、候选人公告或票表附卷。第244次会议的57.46%不是四项原值，38/39所叙述均为多场合计。另在[监察院96年报告书PDF第126页](https://www.cy.gov.tw/AP_Home/Op_Upload/eDoc/%E5%87%BA%E7%89%88%E5%93%81/97/0970000221009701709b.pdf#page=126)公开索引见此补选，3次申请、2户获许均是政治献金账户，不是候选名额、票数或胜负；本轮仅查索引正文，未取得PDF字节。政大与TaiwanVotes没有获得同场可用于复验的新材料，不声明三源一致或确认不收录。
