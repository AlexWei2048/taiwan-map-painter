# 2026 金门县议员：地方选委会原表复核

- 投票日 2026-11-28。本批仅为独立文件核验，既有数据不重新入库，原值无需修改。
- 任务：`8ccc02aacf0c8c2a507672`（来源）及 `40f55dda09d013b0ab47e60d`（分乡地理统计）。这是原始计票文件对现有转录的交叉核验，不是独立计票。法定边界任务 `c4130db547caf7ca04ea1ba2` 不在本批关闭范围。
- [金门县选委会附件](https://web.cec.gov.tw/kmec/article/66457)：[县表3-2，PDF第9–22页](https://web.cec.gov.tw/api/file/dc1af90a-5caa-4352-a92e-02e00a48c932.pdf#page=9)逐投开票所及分乡小计，[县表8-2，PDF第2页](https://web.cec.gov.tw/api/file/5470ed34-3512-4f7d-9739-02f33b371665.pdf#page=2)选举概况。两个文件由金门县选委会于投票日晚列印。这里的第几页是PDF物理页，非表上重置的页次。
- 101 处投开票所逐站重加并匹配表3-2的乡镇小计。第1区金城镇、金宁乡、乌坵乡，第2区金沙镇、金湖镇，第3区烈屿乡。83 项候选人分乡得票、34 项选区候选人得票匹配 `assets/history-2026.json`。6 组分乡选举人数、实投、有效及无效同 `council-town-st-remaining-20261204.json` 一致；3 区四项同 main 正式数据和县表8一致。全县选举人数121059、实投46750、有效45668、无效1082。分乡有效票按号次闭合，未按名单位置匹配。
- 本批新增原件链接、SHA-256、页码及分乡统计独立核验记录。未新增候选人或票数；无需覆盖既有数据。仅用于推荐将上述范围内的证据纳入验收；不对法定边界、候选人身份、当选公告、完整度或网站发布做判断。
- 交接：[结构化证据](../../sources/history-expansion/research/2026-kinmen-council-county-original/evidence.json)及 [核验脚本](../../sources/history-expansion/research/2026-kinmen-council-county-original/verify.py)。下载两份原件后运行 `python sources/history-expansion/research/2026-kinmen-council-county-original/verify.py km3.pdf km8.pdf .`。下一批优先有地方选委会分乡原表且未被验收的县市或真正缺项的补选；勿重提 #358/#361 的中央结果 HTML 或 #356 的当选核验。
