# 2024 台中市议员第15区补选：29区实投与无效票推导

衔接 [#540](https://github.com/AlexWei2048/taiwan-map-painter/pull/540)。从[台中市选委会发布的计票录像](https://web.cec.gov.tw/tcec/article/42237)的公开时间轴帧（36:00、37:00、38:10）辨识右侧各区投票率。原图仅320×180；由[35所选举人数原表](https://web.cec.gov.tw/api/file/d00d20c1-de98-4d1f-98bc-a99e802d4224.pdf)分29区汇总，以两位小数逐区反推实投整数；每区恰一个解。无效票为该实投减已有候选有效票，不重复转录得票。

29区加总为10,851选举人、2,312实投、2,300有效、12无效，与[官方全选区清册](https://web.cec.gov.tw/api/file/7d8dc6f7-1889-46b9-b473-d413b209cb91.pdf#page=1)闭合。全区总数仅复核，未用于分摊。58个值是可复算的研究候选值，不是逐区原件转录；原图偏低清，请先以高清录像或《选举实录》印刷179页起逐所表复核再入库；本PR不改正式统计。

复算：对同一基线的 assets/history-by-elections.json 及上述选民PDF运行 pdftotext -layout 后的文本，以 python verify.py 数据JSON 选民文本 evidence.json 检查。
