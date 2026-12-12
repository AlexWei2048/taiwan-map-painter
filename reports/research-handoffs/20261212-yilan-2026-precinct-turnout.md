# 2026 宜兰：436所、五种选票实际投票统计

研究任务：`village-scope:{mayor,council,township}:2026:宜兰县`。仅补逐所统计，不改正式数据、地图或审计，不完成村里任务。

- 原件：中选会 `選舉概況` SC/SD/ST 乡级页面，共60份（12乡镇市 × 5票种），网址、标题和逐件SHA256见清单，原始HTML打包保存。五票种分别是县长、乡镇市长、区域/平地/山地议员，县议员共13个法定选区。
- 436实体投开票所各有五类正式记录，合计2,180行。新增实投、有效、无效共6,540项。另保留各行选举人数供对账；不将 #695 的2,180个已研究选前值再计为新增。188行原表明确零选民（平地112、山地76），不是缺值；不混算各票种分母。
- 逐所检查实投=有效+无效、投票率分母和四项乡级汇总；12个县长乡级统计及26个正式县级/法定选区/乡镇首长记录共152个已收录统计值一致。另用项目已收录候选票核对60组乡×票种有效票；不表示本批已有逐所候选票。
- 两处选民人数版本差异：冬山乡山地议员第13区0326所，选前8、计票9；0334所，选前28、计票27。县选委会[选前公告所别附表物理第6页](https://web.cec.gov.tw/api/file/afd839fc-6d2f-492a-b69d-c88c20afbdf7.pdf#page=6)原件与 #695 转录相符；[中选会计票页](https://vote.cec.gov.tw/2026-local/zh-TW/ST/10002130800000000.html)保留9和27。两所合计维持36，全乡/全选区闭合。建议选前和最终统计各用其原件值，不据此断言选民移转原因或村里调整。
- 未用 #696 选前一般辖邻推断投票日各票种村里；不拆分人数或票数、不认定最终边界。三源精确逐所独立验证尚未做。

复跑：下载 [#695 钉住版本的 evidence.json](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/dfffa4c9bf330ba655e6e4c59bd7ed7854e22800/sources/history-expansion/research/2026-yilan-precinct-electorates/evidence.json)，执行 `python sources/history-expansion/research/2026-yilan-precinct-turnout/verify.py assets/history-2026.json evidence.json`。
