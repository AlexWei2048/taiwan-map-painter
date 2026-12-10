# 1990 金门县金宁乡长：投票日在任证据

任务 `5bdaca37a9b53c33f73a988c`，衔接 #453、#557；不重复三镇已有的在任裁定。

- 1990-01-20 金寧鄉，第5届乡长定期选举，原库许加发的在任字段为 null。建议改 true；既有3,266票及当选状态不动，未取得号次。
- [《金寧鄉志》印刷第408页、PDF第10页](<https://ws.kinmen.gov.tw/Download.ashx?u=LzAwMS9VcGxvYWQvMzAyL3JlbGZpbGUvMTAwMTAvMzMwNDAzLzM5OS00MjIucGRm&n=Mzk5LTQyMi5wZGY%3d&icon=..pdf#page=10>)历任表第8、9行原图：第四届 75.2.1～79.1.31，第五届 79.2.1～83.2.28，同为許加發。[同书第372页](<https://ws.kinmen.gov.tw/Download.ashx?u=LzAwMS9VcGxvYWQvMzAyL3JlbGZpbGUvMTAwMTAvMzMwNDAxLzM0MC0zNzYucGRm&n=MzQwLTM3Ni5wZGY%3d&icon=..pdf#page=33>)也明确记为连任；[《金門縣志》大事志第312页](https://cabkc.kinmen.gov.tw/uploads/files/202304/ddcac480-e969-4887-89bb-91898049b65e.pdf#page=106)核对投票日。
- 烈屿保留待核：旧县志列洪萬宗自1986年2月选任，回顾报道的前后顺序支持他先于林媽端，但未取得跨过投票日的明确任期或交接记录，不建议现在填 false。
- 同批排查1994议员票表：年报表3-9的27,458选民、22,227实投已入库，原表未列有效/无效票；《金寧鄉志》第376页将首届误称全县单一选区，与县议会五选区报告不符，不据此改动。仍需原票表。
- 核验脚本参数依次为 main 的原研究 JSON、乡志 399–422 页、乡志 340–376 页、县志大事志原 PDF。只交研究三文件，不改正式数据及公开审计。
