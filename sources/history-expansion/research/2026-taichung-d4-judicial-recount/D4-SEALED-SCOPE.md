# 台中第4选区：法院查封范围与逐所导入隔离
任务：2026-11-28 直辖市议员 / 区域 / 66000 / 第4选区（丰原、后里）；原研究 #887；逐所候选 #899 固定 `2d3201bac3811081cc668ef9a824502f8161f135`。

- [台中地院115-61原件](https://www.judicial.gov.tw/tw/dl-280296-d2f4bc81eb57409a81a5ba14933cbb98.html) 第1页第2段明示查封第428至587所。其列举包括已领未投票、空白选票，**这只证明查封范围**，不说明后两种如何计入公布的无效票；不能用来解释全区15票差。第1–2页只发布全区九人及无效票，未列逐所重计。
- [法院发布页](https://www.judicial.gov.tw/tw/cp-1888-1665964-d2623-1.html) 所列3下载的标题均为同一新闻稿（DOC、PDF、ODT），未另列逐所重计附件。DOC/ODT 实取超时，不能把未下载件标为已阅或生成指纹。按案号及届次检索司法裁判、台中地院及选委会公开索引，未找到另行公开的逐所重计表。这是有限范围查验，不能说该表不存在。
- 实取 #899 [导入包](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/2d3201bac3811081cc668ef9a824502f8161f135/sources/history-expansion/research/2026-taichung-council-precinct-votes/intake-csv.tar.gz)。保留区投开票所集合与法院查封范围完全一致，160所各9名候选（1,440格）及160行四项统计（640字段），**均为初次开票**；各所候选票合有效票、有效＋无效合实投。默认候选CSV两表、第4选区公开区域逐所资产均为0行。第4区已发布村里级初次开票不在本次检查范围；不得把逐所缺口写成其他层级缺口。
- 可复验：将发布页存为 `court-index.html`、法院原件为 `court-115-61.pdf`、导入包为 `intake-csv.tar.gz`；从固定 main 与实际 Pages 分别取 `assets/village-precincts/2026-council-intake.json`、`2026-council-regional.json`（线上加 `live-` 前缀）。执行 `python verify-d4-held-import.py <目录> ffebfdbc38eeef2a9b026649cc6994aa2fa7c8cf`。回执为同次快照两次重放一致，不代表新入库；没有可验收的逐所重计数据。只在取得真正逐所原表或主管机关更正后解除隔离。
