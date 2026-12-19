# 2026-11-28 新竹县平地议员第12区：逐所票数与村里票表
任务：`village-scope:council:2026:新竹县`／`2026-council-plains:10004`。基线 main `08207e7dad862cd39f1d7fdfa4b82b3429a114d5`。只交研究成果，不改正式资料、审计、网站或部署。不是区域议员 #775，也不是县长或乡镇市长 #773–774。

- [中选会第12区选举概况](https://vote.cec.gov.tw/2026-local/zh-TW/ST/10004120000000000.html)：13乡镇市、492所、1,968项逐所四统计、345所有选民且公开两人候选票（690格，原表246格真实零）。147所为原表四项均零，未把未抓取候选表写成观察零。选举人数2,512、实投1,317、有效1,284、无效33；逐所到各乡镇、选区及项目既有值对账通过。
- [法定范围第7页](https://info.cec.gov.tw/vote2026/static/file/2074fdd683844689b5bbdfe0e3ac48b3.pdf#page=7)核对全县平地、1席、妇保0。[正式当选公告第17页](https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf#page=17)核对林秉君 kaying．kuying．kalang 998票当选；法隆伊佑286票。候选号次从票表绑定项目ID，不按ID尾号配对。保留整场当选标记，不把村里领先当正式当选。
- [TaiwanVotes 专用下载目录](https://www.taiwanvotes.tw/download/)的平地 CSV 有182个原列统计单元（172单村里、10合并）、364票格；所有票格按13乡镇市、号次汇总，与中选会票数一致。原列单元不含四项统计，保留空值；合并单元保留原名单与原票数，不拆票。这是中选会数据的同源分发；不宣称三源独立核验。[政大目录](https://vote.nccu.edu.tw/cec/ceclist.asp)本次所见县市议员至2022；不填抄猜测值。
- [当届初版原住民设所文件](https://web.cec.gov.tw/api/file/c5a7f6ba-2d08-4b58-9ea4-7fe941286b3f.pdf)44页转录492条；逐行保留一般与原住民各自村里、邻、身分别、异动注记与页码。官方 03 票种 JSON 未列竹北市，但开票系统有102所具该票选举人，不能据 JSON 缺项判断无选民。公告目录索引有11/19设所地点变更，未取到附件，不把初版当最终范围。
- 168所的两项官方来源原列村里标签相合（161单村里、7合并原所），形成82个**研究小计**。177所有选民仍缺可靠完整对应，涉及564有效票。村里独立票表与逐所研究小计：69个原列同名组票数相合，10个同名组与部分小计不等（不能记为来源冲突），103个无精确组名可比。未把任何研究小计冒充完整村里结果，不用地址分票，不因代码可定位而确认当届历史边界。地图ID仅为2026-11-26参考版定位，不是投票区边界证明，未验证跨年同一性。

## 文件与复验
`station-evidence.json.gz` 为逐所原表行；`taiwanvotes-original-village-units.json.gz` 为分发版原列单元候选票及核对状态；`village-research-subtotals.json` 为候选单元研究小计（不要直接导入地图）。`original-web-inputs.tar.gz` 保留网页、公开选举 JSON 和同源 CSV 的字节副本。来源列出所有原件网址及 SHA-256；三个原 PDF 由原链接下载，以 SHA-256 拒绝替换版本。数据来源：中央选举委员会当届开票及设所系统、新竹县选举委员会设所文件，以及 Taiwan Votes（整理自中央选举委员会，20261204，2026-12-13取用）；遵守[政府资料开放授权条款第1版](https://data.gov.tw/license)及台湾票站整理层的[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

解压网页档至 RAW，按 sources.json 下载 legal.pdf、initial.pdf、winners.pdf。使用基线仓库正式文件，运行 `python verify.py RAW MAIN/assets/history-2026.json REPLAY MAIN/assets/map-villages-current-4.json`，比较产出。下一批：另做山地13、14区；对照最终设所更正件及投票表，不套用本批标签。
