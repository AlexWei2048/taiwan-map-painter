# 2026 高雄山地原住民区长：正式当选公告及桃源分母补证

与台中第4区同属2026-11-28选举重计证据批次，分开机器记录，不混合票种或区划。任务 `village:2026:township:64000:{64000360,64000370,64000380}`。继承 main 已保存的三区15所/15里初次开票研究，不复交逐所票格。

* 高雄市选委会[高市選一字第1153150340號](https://web.cec.gov.tw/api/file/9bfabcc5-1446-4426-8e46-9e058454504c.pdf#page=3) 第1页为签章公告，第3页为完整区长附表。核得茂林駱韋志1,272票、桃源陳德福737票、那瑪夏孔賢傑1,778票，三人正式推荐栏均印「無」。三名与既有正式库相符。只转录适用选举字段；本研究不转录个人出生日期，也不采不适用的里长及区民代表附件。
* [全国中选会计票原表](https://vote.cec.gov.tw/home/assets/all.zip) 县表3-3-64000，三张表第6行分别核对三区8/4/3所（桃源／那瑪夏／茂林）与项目四项统计、6名候选人票数。桃源「選舉人數」N6直接印3,377，可将主库的 `unique_residual / pendingDirectTable` 改为原表直证，数值不变。
* [桥头地院115年度選聲字第1號](https://www.judicial.gov.tw/tw/cp-1888-1662820-66d0a-1.html) 第三、四段：桃源1–8所完成重计，4名候选票、35张无效票、651张用余空白票等与中选会初次开票原表一致，结果不变。法院未发布逐所重计表，不把初次逐所表标为司法逐所版本。花莲、云林县长以及斗六市长本轮未取得法院最终数字，不采集竞选方自行计数作为正式票。
* 结构化源证、原件文件指纹与核验程序随本目录，不改变生产资料、地图或审计。

复验需 Python 3、xlrd。下载原ZIP、公告PDF、法院HTML与 [e3c815c 的基础资料](https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/e3c815cf37d0e1ef74c447db9e05a44b18cede09/assets/history-2026.json)，然后运行 `python verify-kaohsiung.py all.zip winner-notice.pdf court.html history-2026.json > check.json && cmp kaohsiung-source-review.json check.json`。扫描公告三名当选者为人工目核；脚本以相同 PDF 原件指纹约束复验，不声称自动OCR。

研究与核验：蛋卷，2026-12-13；正式采纳由主 Chat。
