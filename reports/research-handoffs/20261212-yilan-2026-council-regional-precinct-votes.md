# 2026 宜兰县议员：区域第1–10选区逐所候选票

对应任务 `village-scope:council:2026:宜兰县`。仅补区域议员候选票；不重复 #713 逐所统计，亦不混入第11–13区原住民议员、#715县长、#717乡镇市长或村里长。未更改正式数据、地图或上线状态。

- 2026-11-28，12乡镇市、10个法定区域选区、436个投开票所、54位候选人，共2,812项逐所得票（41项为原表真实零值）。中选会 436 张 T1 逐所票表、12张乡镇市小计、12个所号索引，共460份原件；保存指纹、原始姓名、推荐栏和票率，按选区及号次匹配主线候选人ID。
- 逐所候选票加总等于 #713 同所区域议员有效票，逐所→12乡镇市→10法定选区闭合；全县区域议员有效232,726票。第9区三星、大同与第10区苏澳、南澳各按法定范围合计，不把乡镇小计当成另一场选举。中选会原始票表及计票概况同源，政大与TaiwanVotes未对精确逐所票查证。
- 另目读[正式当选公告第27–28页](https://web.cec.gov.tw/api/file/2eae0c24-ff64-4641-9bc8-34923b74d0a9.pdf#page=27)，转录31名区域议员当选人姓名及区级票数，与主线和逐所聚合一致；未转录生日。官方PDF SHA256 `85b21ca85709291a99fb5ae6f2be82aae14a9b4db69020d9f9b9dd349b9866a9`。
- 原表的票站行未列最终村里范围。不借场所地址归村、不拆分；保留#696公告版本，仍待实际投票日票种对应、村里边界和独立来源。网页送所进度页眉不作为缺票标志，以实际逐级复算认定票数。

复跑：下载 [#713 固定版本统计CSV](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/2cbdc35ec57b1a3784cdfc62454568089c75dc30/sources/history-expansion/research/2026-yilan-precinct-turnout/station-voting-statistics.csv.gz)，运行 `python verify.py history-2026.json station-voting-statistics.csv.gz`。CSV解压为UTF-8。
