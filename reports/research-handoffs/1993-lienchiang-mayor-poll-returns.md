# 连江县首届县长七所开票表及首届议员区划证据

仅提交研究材料，不改生产数据、任务库、公开地图或审计。对照基准 main `71e1f314a7f6cdf71aab918b825d3d37ccd7dabd`。

- [1993-11-28《马祖日报》第2版（PDF55）](https://client.matsu.idv.tw/literature/matsunews/1993_11.pdf#page=55)刊出曹常顺七个投开票所的选举人、实投、得票、无效票、用余选票。汇总为四乡及县：3,515 / 2,285 / 2,001 / 284，均与已入库值一致，不重复入库。
- 南竿原表小计可读为 **1,977**，同表第1、2所分别为1,327与670，合计 **1,997**。实投1,305加用余692也等于1,997；65.35%及县合计均支持后者。保留原表读数供追溯，现库1,997不变。此为核验材料，不追加网站投票所展示层级。
- [1993-11-27第2版（PDF53）](https://client.matsu.idv.tw/literature/matsunews/1993_11.pdf#page=53)刊福建省选委会公告内容，支持1994首届县议员四区及5/2/1/1席，第一选区含妇女保障一席，任务 `b3c5ce8396863f24b8577484`。不据此填四乡县议员实投/无效票。
- [1994-07-17第2版（PDF33）](https://client.matsu.idv.tw/literature/matsunews/1994_07.pdf#page=33)找到陳鳳儀后来参加东引乡民代表选举的票表，仍无性别栏。7月东引的306实投、15无效只属乡代；不混入1月县议员数据。下一步找1994年7月10日乡代正式候选人名册或1月县议员原公报；保留 `2b03187ec5a592b34d2c467e` 未解决。
- 1992金门区域民代县合计已入库，且政大[县名下钻页](https://vote.nccu.edu.tw/cec/vote31.asp?pass1=J9AA%3AI%3E9%3A%4088888888)无资料，不重复提交县数。仍需分乡／开票所原表；[金门日报旧报影像未开放线上查阅的审计记录](https://ws.kinmen.gov.tw/Download.ashx?icon=..pdf&n=MTEz5bm05bqm6YeR6ZaA57ij57i95rG6566X5pqo6ZmE5bGs5Zau5L2N5rG6566X5Y%2BK57ac6KiI6KGo5a%2Bp5aCx5ZGKLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvMzExL3JlbGZpbGUvMTE5NTkvNzgyODcyLzliNmM1ZGE2LWM1NTYtNDQ3Ny05ZDUxLWE2MjJkNmYyYTg4Yi5wZGY%3D#page=139)提示优先转查纸本《第二届立法委员选举实录》及相关图书馆馆藏，不以县票分摊。

核验：`python sources/history-expansion/research/1993-lienchiang-mayor-poll-returns/verify.py assets/history-local-1993.json assets/history-local-1994-council.json`。
