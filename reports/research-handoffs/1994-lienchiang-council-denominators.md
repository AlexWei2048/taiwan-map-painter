# 1994连江县首届县议员：县及四乡选举人数原件

基准 main `41af7ed7f40090b971754de1be0b3f10b48fba90`，任务库 `568f5a5a8248b2f803ce32199425fa1694750c49`。仅研究证据，不修改网页、正式数据、审计或部署。

[1994-01-26《马祖日报》原印第2版（PDF47）](https://client.matsu.idv.tw/literature/matsunews/1994_01.pdf#page=47) 转述连江县选委会公布的两类选民数。县议员全县 **3,528**，原文「三千五百廿八人」；此前 `reports/data-completeness-chat-handoff-20261202.md` §连江同期史料将此误读为3,588。四乡精确读数均支持现有地区数据，**不可把60人差额加到任何乡**。乡长另为3,514；原报道将差异归于乡长选举的设籍期限，两种分母不能混用：

| 行政区 | 县议员选举人 | 乡长选举人 |
| --- | ---: | ---: |
| 南竿乡 | 2,000 | 1,995 |
| 北竿乡 | 711 | 711 |
| 莒光乡 | 394 | 385 |
| 东引乡 | 423 | 423 |

[1994-02-05《马祖日报》原印第2版（PDF9）](https://client.matsu.idv.tw/literature/matsunews/1994_02.pdf#page=9) 转录选委会公告中9位当选人、逐人票数及分区，均与[正式当选名册](https://web.cec.gov.tw/api/file/d1b78f48-6c7a-4251-ad4a-d274a731ec5b.pdf#page=1)和现库一致。不是15名完整结果，不能据该页核定落选者票数或宣布独立名录完成。总有效票2,822仅为现库四乡加总；两份报纸均不提供4乡县议员实投或无效票，继续留空。1月档末可用页面和2月上旬新复看页面未取得投票后全表；东引乡公所的县议员记载只有候选人票，不把隔壁乡长票种的311投票、30无效移入。

结构化证据、原件SHA-256和现值校验见 `sources/history-expansion/research/1994-lienchiang-council-denominators/`，在仓库根目录运行 `node sources/history-expansion/research/1994-lienchiang-council-denominators/verify.cjs`。任务 `a7ed49f6d1e3da8a4b31b64c` 和 `fe8a4c3fa970abedda4d21f1`、`aa51c37fb5df284395e61cb2`、`c9505df1960b43c360a00479`、`f80c1980644b9b34c4acd3a1` 可增加选举人分母来源，不关闭实投、无效票缺项。陈凤仪性别与陈书建投票日现任仍未取得直接证据，不补猜。
