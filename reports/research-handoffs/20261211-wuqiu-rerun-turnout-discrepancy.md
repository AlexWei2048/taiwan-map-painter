# 2006 乌坵乡长重行选举：投票率原表异文与选前公告

投票日 2006-12-23。已有专项记录与两所票表，本批不重录任何票数。新取[金门县选委会结果概况表第1页](https://web.cec.gov.tw/api/file/248bc1e6-28d1-4c22-b5bc-2ca3526e949d.pdf#page=1)和[选举公告第1页](https://web.cec.gov.tw/api/file/179582d0-d6ad-4610-aea0-52888323532f.pdf#page=1)，并对照主线已存[逐所开票原表](https://web.cec.gov.tw/api/file/c41de3cd-79b7-4329-84d4-b1f7b848a9d0.pdf#page=1)。

- 两份计票表四项整数相同：选举人数 355、实投 92、有效 91、无效 1。但概况表在“投票数对选举人数百分比”印 **19.41%**，逐所原表印 **25.92%**。前者恰等于 92÷474（同表人口），后者是 92÷355。维持已存 25.92%，保留原印异值，不把算术对应写成已知的制表错误原因。
- 网站归档面包屑有“补选”字样，但公告正文（金選一字第0952650250號，2006-11-15）明确依据福建高等法院金门分院民事判决办理**重行选举**，全乡为单一选区、选一席。以正文裁定，仍不纳入补选目录，不覆盖 2005 年原结果。

验证：下载 JSON 列出的三份 PDF，配合既有 `sources/history-expansion/research/2006-wuqiu-township-re-election/evidence.json`（本地命名 `wbase.json`）及当前补选目录，运行 `python wu-verify.py wu-evidence.json wbase.json history-by-elections.json`。
