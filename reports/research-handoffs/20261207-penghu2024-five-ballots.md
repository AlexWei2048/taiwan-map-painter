# 2024 澎湖县五类选票：县选委会分乡开票原表核验

- 2024-01-13：用[台湾地区领导人选举开票表](https://web.cec.gov.tw/phec/article/59575)及[立法机构民代选举四类开票表](https://web.cec.gov.tw/phec/article/59574)复核。五份分乡统计原件在本批前未出现在研究来源中，与2026年澎湖议员 #368 无重叠。
- 每类核对县级合计与马公、湖西、白沙、西屿、望安、七美六乡镇市，共35组选举人数、实投、有效、无效及287笔候选票／政党票，均与 main 相符。县合计与六乡重加一致；所有候选人或政党票之和等于有效票。政党票对照原表号次与正式党名，不以得票顺序配对。
- 原表不分区各乡中只有西屿有1张已领未投，因此实投3582、发出3583。这1张不计入实投或无效。七美平地少数民族有2名选民、实际0人投票，由原表明确验证，不以空值或不适用处理。
- 对应任务：领导人来源 `b8295a45d2a667dfbd6dcebb`、分乡 `34ce335ae4aeba27530052e4`；民代来源 `cdb3c8dc4b56dba5085c3917`、分乡 `57ba3b7c66b006a3c72c1a1b`。仅建议采用本批明确核验的得票及统计四项，不改变法定边界、候选人身份、席次及完整度。
- [结构化证据](../../sources/history-expansion/research/2024-penghu-five-ballots/evidence.json)保存五份原件的链接、页码、文件指纹及原值，无数据替换。[复算程序](../../sources/history-expansion/research/2024-penghu-five-ballots/verify.py)：将五份PDF依脚本 `SOURCES` 存为 `pres.pdf`、`reg.pdf`、`party.pdf`、`pla.pdf`、`mou.pdf`，运行 `python sources/history-expansion/research/2024-penghu-five-ballots/verify.py <原件目录> .`。
