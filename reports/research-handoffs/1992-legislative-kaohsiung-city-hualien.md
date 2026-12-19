# 1992 年区域民代：原高雄市档案、花莲公告时序

基线 `f6f35bd`。本批只交接[档案转录和证据](../../sources/history-expansion/research/1992-legislative-kaohsiung-city-hualien/evidence.json)，不改正式数据、地图或审计。核对了统一规范、实际表、任务库及开放 PR：#163 覆盖另外四县市及两类少数民族的公报身份资料，#118 覆盖金马；原台北县当选册已用于正式补证，不再转录。

- [高雄市选委会保存的省选务实录](https://web.cec.gov.tw/api/file/76da0087-8fd9-4052-8924-aba139ae8b97.pdf#page=1)印刷第650、712–713页：第一、第二选区27组原印姓名、号次逐一与现有资料相同；12名当选人的得票和性别也全部相符，原印政党栏保留其名义。原高雄市11个行政区的归属全部与政大分区票表吻合。建议主聊天对 `20a687c2085857dab696c326` 增补独立归属证据，不把这当作历史几何精度已确认，也不把候选人基本名录当成完整原始票表。仍缺11区实投与无效票原表；未取得可单独核实的妇保法定名额及原始落选者票表。
- 花莲第十五选区：两席并非同日公告。[法务部公报，153期97页](https://mojlaw.moj.gov.tw/LawContentExShow.aspx?etype=etype5&id=FE076840)记1992年12月26日只公告谢姓最高票当选人；[地检署署志](https://www.hlc.moj.gov.tw/media/69464/69191792460.pdf#page=1)确认后来另行公告黄信介当选，3月18日的日期由[中研院年表](https://twstudy.iis.sinica.edu.tw/Twht/General/MPeopleTwht.php?People=%E9%BB%83%E4%BF%A1%E4%BB%8B)提供，不是中选会原件。保留现有最终当选状态，不新建1993年补选、不改票；下一步找1993年3月17日会议记录、次日公告和更正后的分区完整票表。
- 法定名额线索：1992年10月发布的公告在《总统府公报》第5634号第3–5页（国图索引 E0912903）；存档网页可定位，当前未取得可校验的 PDF，暂不转录、不从当选性别反推妇保。

核验（仓库根目录）：`node sources/history-expansion/research/1992-legislative-kaohsiung-city-hualien/verify.cjs`。检查唯一候选号次及名称、当选人/得票/性别、11区无重叠，以及花莲两席的最终状态。未新增票数。

## 原公告补回（2026-12-15）

本节替代上文“原公告尚未取得”的旧状态，既有票数不变。1992-12-26〔八十一中選一字第四四九九一號〕见[初次公告](https://www.judicial.gov.tw/tw/communique/dl-48430-ad0fb0d0ea22462aaf66a2c49400be38.html#page=3)《司法院公報》35卷1期印38（物理3），列謝深山46,527票。1993-03-18〔八十二中選一字第四五四二五號〕见[补行公告](https://www.judicial.gov.tw/tw/communique/dl-48336-c9dd46302d404e7f9e3e6c9ba66d877e.html#page=1)35卷5期印14–15（物理1–2），列黃信介26,605票。两份均属1992-12-19同一场选举，不是补选。

初次公告记花莲市54所中12所开出票数与发出票数不符，共差738票；补行公告确认其中534票属魏木村并自其得票扣除。不把738视为无效票，不把534再从正式库的26,133重复扣除，不用204反推任何候选人或投开票所。修正后逐所及分乡表未取得，选举人数、实投、无效仍缺。两份是不同日期的中选会原公告，经司法院公报存档，不算两个独立票表来源。

[研究包](../../sources/history-expansion/research/1992-legislative-kaohsiung-city-hualien/research-package.json)只交接公告证据候选，任务 `6f6f2c1755831de60bca5118`。以仓库根目录运行 `python sources/history-expansion/research/1992-legislative-kaohsiung-city-hualien/replay-hualien-notices.py assets/history-legislative-1992.json assets/history-legislative-candidates.js`；两份原件SHA-256、八名候选票、两名当选结果及现有运行时性别分别核验。公报为扫描件，原文由目读转录。
