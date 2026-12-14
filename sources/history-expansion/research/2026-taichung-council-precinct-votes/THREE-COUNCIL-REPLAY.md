# 桃园、台南、台中议员逐所候选包：一轮复放交接

对 [#897 桃园](https://github.com/AlexWei2048/taiwan-map-painter/pull/897)、[#898 台南](https://github.com/AlexWei2048/taiwan-map-painter/pull/898)、[#899 台中](https://github.com/AlexWei2048/taiwan-map-painter/pull/899) 的既有候选包，从 [CEC 官方全国原档](https://vote.cec.gov.tw/home/assets/all.zip) 重新取件。三个 XLS 原件与各包归档逐字节一致；程序核对物理行列、号次/正式候选 ID、四项逐所统计、每乡镇小计、44 选区总计及 1,804 区域村里汇总。183 条 XLS 续行按原表拼回标签，从未拆票或补选民村里 ID。两次运行结果字节一致。三个 v2 manifest 结构校验通过；其 141 个任务未作关闭。

| 固定研究包 | 可进入主 Chat 复验的逐所票格 | 另存、禁止批量混入 |
|---|---:|---:|
| #897 `0291468` 桃园 | 36,714 | 0 |
| #898 `a188ce7` 台南 | 18,809 | 0 |
| #899 `0a021ee` 台中 | 23,758 | 1,440（第4区原开票160所） |
| 合计 | 79,281（14,906 条所×票种统计作控制） | 1,440 |

台中第4区的来源是初次开票版本，仍留在 `held-d4-opening-only/`；法院重计 #887 没有逐所票表，不能混用初次开票所票与重计汇总。#819 的三市重合数据不再导入；本批不含台北 #903 或高雄。主 Chat 独立复验和正式入库均未由本批完成；不修改 main、项目审计或发布。

复跑：从 `three-council-original-replay.json` 指定的 main 和三个 head 取原数据。把三个候选目录按 `taoyuan`、`tainan`、`taichung` 放在同一目录，保留研究包的 `intake-manifest.json`、`intake-csv.tar.gz`、`cec-*-council.xls.gz`。下载原件 ZIP 后执行：
`python replay-three-council-workbooks.py <all.zip> <main快照目录> <三包上级目录> <复放报告.json> --main <报告内SHA> --heads <桃园SHA> <台南SHA> <台中SHA>`。
