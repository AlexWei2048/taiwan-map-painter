# 2019-10-26 花莲县第8选区补选：当届公报和投开票所对应

- 任务：`by:council:2019-10-26:花莲县:8#town`。新取得[花莲县选委会公告页面](https://web.cec.gov.tw/hlec/article/29111)及[当届补选公报](https://web.cec.gov.tw/api/file/a35c21d9-0dc6-4ee6-abea-0055f49b73d1.pdf)。不是上一年度同届定期选举的公报。
- PDF第1页：同一场选举5乡镇市山地少数民族选民范围；两名候选人号次、姓名、性别及正式政党推荐与当前记录一致。1 胡孝民／男／中國國民黨，2 田韻馨／女／無（正式推荐栏原文）。公报不用于裁定当选或开票统计，不提取个人生平和非必需字段。
- PDF第2页：新增可结构化核验的28所乡镇市归属。花莲市0001–0003、新城乡0004–0006、秀林乡0007–0024、吉安乡0025–0027、寿丰乡0028。原表每站另有村里及邻别，可供未来核验；本次不扩大数据要求。要按左右栏分别读取，不能将版面上的相邻号码当成同乡。
- [原始结果清册](https://web.cec.gov.tw/api/file/03a08e80-bb30-4451-bfe3-374ea9c7af79.pdf#page=1)已有全区15693、6098、6038、60，依法定口径不能分摊至28所。[中选会会议第4页](https://web.cec.gov.tw/api/file/6176ada1-8ecd-41c5-9298-b1d1fdc36bbf.pdf#page=4)表明地方报送过另件「選舉概況表」，公开会议文件并未附表；下一步找该表原件及县表3-2逐所表。分乡有效票、实投、无效与候选人票均留缺，本任务不关闭。
- [结构化证据](../../sources/history-expansion/research/2019-hualien-council-byelection-bulletin/evidence.json)带原件页码与SHA-256。复算：`python sources/history-expansion/research/2019-hualien-council-byelection-bulletin/verify.py hlgaz.pdf .`。
- 同步负向检查：苗栗铜锣2020补选[县选委会纪要](https://web.cec.gov.tw/api/file/c6a339c6-e1a0-4077-aaa8-cbd27a5820b5.pdf#page=3)证实审准三人刊登公报，但公开文件未载候选人性别栏；[后次会议](https://web.cec.gov.tw/api/file/2947d467-1432-44ce-91d7-a205ac8d782e.pdf#page=1)确认5月23日另公告当选人，不填刘彥村性别。台中2024第15区优先查[国家图书馆所录纸本及随书光碟 ISBN 978-626-7522-11-0](https://isbn.ncl.edu.tw/FCKEDITOR_UploadFiles/1726802166.pdf#page=54)；同名训练语料链接已在仓库存档且用途受限，不作为发布数据来源。
