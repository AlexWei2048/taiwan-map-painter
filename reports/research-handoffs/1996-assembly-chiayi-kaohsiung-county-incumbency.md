# 1996 年“国大代表”：嘉义县、原高雄县现任冲突核查

- 投票日：1996-03-23。任务：嘉义县 `c381542989ae104f6e8cba79`、原高雄县 `7f3d8387dfd7f2d8172f06d1`。
- 用政大逐人总表对账原始镜像，嘉义县 2 区 10 人、原高雄县 4 区 26 人的号码、姓名、得票和当选标记相符。逐人现任字段共有 4 笔冲突，均为镜像 false、政大 Y。
- 逐项复阅三份当届县选委会公报第 1 页。原高雄县一区 4 号陳三思、三区 6 号盧文峰经历直接写明现任；嘉义县一区 3 号王蘭芬、原高雄县二区 2 号吳光訓记载第二届代表职务，与政大当届逐人 Y 互证。投票时尚在第二届法定任期内（[任期条文](https://www.president.gov.tw/Page/294/40712)，1996-05-19 届满）；不以历届当选、姓名或县级汇总回推。建议验收 4 笔 true，不改变其他候选人的现任值。
- 结果票数、席次和乡镇投票未增补，亦不重复已有分乡票表对账。这批不裁定其他字段、历史边界或未涵盖县市的现任差异。

[结构化交接](../../sources/history-expansion/research/1996-assembly-chiayi-kaohsiung-county-incumbency/rows.csv)逐笔保留原文和定位；[证据索引](../../sources/history-expansion/research/1996-assembly-chiayi-kaohsiung-county-incumbency/evidence.json)含原档链接、页码与哈希。按证据索引将公报存为 chiayi.pdf、kao12.pdf、kao34.pdf，政大页存为 nccu.html，在仓库根目录运行 `python sources/history-expansion/research/1996-assembly-chiayi-kaohsiung-county-incumbency/verify.py <输入目录>`。脚本复验原档字节与逐候选人冲突；公报竖排字段由人工逐栏直读。正式数据和公共审计留给主项目验收，其他县市继续核对当届公报和在任证据。
