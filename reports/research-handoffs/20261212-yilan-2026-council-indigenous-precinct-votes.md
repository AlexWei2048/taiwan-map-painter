# 2026 宜兰第11–13区平地、山地议员逐所票表

对应任务 `village-scope:council:2026:宜兰县`；承接 #719 区域议员，只补第11区平地和第12、13区山地票，不重复 #713 投票统计、#695 名册或 #696 设所公告。

- 2026-11-28，全县12乡镇市和436实体所；每所各有平地票和山地票两条对应计票记录，872所×票种记录，5名候选人，共1,308项逐所得票，403项为原表真实零值。保存原始436+436张 T2/T3 逐所票表、24张乡镇市小计和24个所号索引，共920份；清单逐件校验。原文候选人姓名、性别、推荐及真实零值均保留。
- 逐所候选票和与 #713 有效票一致，逐所→24乡镇市×票种→3个法定选区的候选票闭合。法定选区有效票依次为1,239、4,124、4,223。县级结果不赋予任一地理乡镇当选席位。三位当选人的姓名及票数与[签章公告第28页](https://web.cec.gov.tw/api/file/2eae0c24-ff64-4641-9bc8-34923b74d0a9.pdf#page=28)复核相符，原件SHA256：`85b21ca85709291a99fb5ae6f2be82aae14a9b4db69020d9f9b9dd349b9866a9`。正式当选表不当成逐所独立证据；政大、TaiwanVotes此次未查逐所。
- 该票表未印每票种适用的村里范围，不根据所址、一般选民范围或选民差额归村，不拆分合并单元。原表送所进度页眉不作为缺票标志，以实际数值和上级对账验证。未闭合村里研究任务，不改正式数据或部署。

复跑：下载 [#713 固定版本统计CSV](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/2cbdc35ec57b1a3784cdfc62454568089c75dc30/sources/history-expansion/research/2026-yilan-precinct-turnout/station-voting-statistics.csv.gz)，运行 `python verify.py history-2026.json station-voting-statistics.csv.gz`。
