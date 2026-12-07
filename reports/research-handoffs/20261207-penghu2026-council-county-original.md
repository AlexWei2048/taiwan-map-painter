# 2026 澎湖县议员：县选委会分乡及逐所原表

- 任务：`991512e01af0128271c502e1`（来源）、`8fe86dcea2b86391af9e575b`（分乡统计证据）。不关闭法定边界任务 `ac95a5568b1bcc10527bc20d`。
- [澎湖县选委会当届开票公告](https://web.cec.gov.tw/phec/article/66422)附[县表2-2 PDF第3–10页](https://web.cec.gov.tw/api/file/cba39496-2356-4694-8163-c85aa8053805.pdf#page=3)与[县表3-2 PDF第11–21页](https://web.cec.gov.tw/api/file/1262a878-b6ea-4529-b9b7-5ac58f1223f2.pdf#page=11)。两份是同一选务机关的两级报告，不是独立进行过两次计票，也不使用同页的公投表。选举日2026-11-28。
- 马公、湖西、白沙、西屿、望安、七美各对应一个议员选区。按号次逐站重加121所，与分乡原表、既有6组四项统计和36名候选人的分乡及选区得票全部一致。每所及每乡的候选人总票数均等于有效票，实投等于有效加无效。两级数据因本届一乡一选区相同，不应双算票数。湖西、白沙各有1张已领未投，未把该列计入无效或实投。
- 本批新增报告证据和可复算流程，旧票值不变，不重复入库；与 #358 中央ST网页补证、#363 金门县原表工作分开，不改正式生产文件或公共审计。
- [结构化证据](../../sources/history-expansion/research/2026-penghu-council-county-original/evidence.json)保留PDF页码和SHA-256。[复算程序](../../sources/history-expansion/research/2026-penghu-council-county-original/verify.py)：`python sources/history-expansion/research/2026-penghu-council-county-original/verify.py ph2.pdf ph3.pdf .`。下一批优先真正的票缺或有新区划独立原件的任务。
