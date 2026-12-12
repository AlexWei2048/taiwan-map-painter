# 2026 宜兰乡镇市长：12场原始逐所候选票

对应任务 `village-scope:township:2026:宜兰县`。仅提交2026-11-28初次计票的逐所候选票，不重新提交 #713 的逐所投票统计、#695 的选前人数、#696 的辖邻，也不与 #715 县长票混计。

- 数据覆盖12场乡、镇、市长选举、31名候选人、436个投开票所、1,128项候选票。原档为中选会「候選人得票數」TD版436份逐所表、12份乡镇市小计、12份所号索引；逐件URL、校验值和压缩CSV见研究包。以选举日、乡镇和号次对齐候选人ID，保留原表姓名、性别、推荐栏和值；简繁显示形态只用来匹配。
- 每所候选票之和等于 #713 同所同票种有效票。12场所有候选人合计与上级中选会候选表和项目正式票一致；全县12场合计242,730张有效票，不把不同乡镇同号视为同一候选人。两套计票页同属中选会，政大和TaiwanVotes精确逐所未查。
- 大同乡0420–0429所为初次计票，1号胡文聰1,934、2号賴正蘭1,936，有效3,870、无效66；与现存主线初次统计一致。[宜兰地方法院12月7日重计公告](https://www.judicial.gov.tw/tw/cp-1888-1662615-e4bea-1.html)的两人合计1,932与1,934及无效70是另一观测版本；已在 [既有研究](/reports/research-handoffs/20261210-2026-datong-xinpu-recounts.md)记录。本批不把4票差额分配到任何投开票所，也不声称已取得重计后的逐所书证。
- 各逐所票表只证实行政乡与所号，不据地址或当前边界推村；页眉送所进度不当作缺票，按实际有效票闭合判断数据覆盖。不改正式数据、地图、审计或部署。

复跑：下载 [#713 固定版本的统计CSV](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/2cbdc35ec57b1a3784cdfc62454568089c75dc30/sources/history-expansion/research/2026-yilan-precinct-turnout/station-voting-statistics.csv.gz)，运行 `python verify.py history-2026.json station-voting-statistics.csv.gz`。
