# 2007-07-08 原台北县莺歌镇长补选：补两个投票日现任字段

以 `66a5f59b74fb6591de7353d98c99291940fc9c3b` 核对正式暂存、任务队列与既有 [#433](https://github.com/AlexWei2048/taiwan-map-painter/pull/433)。任务关联 `by:township:2007-07-08:台北县:鶯歌鎮#tickets`；本批不关闭票表任务，只交两个字段。

[莺歌区公所历屆首长表](https://www.yingge.ntpc.gov.tw/home.jsp?id=c20ffc1064376a3a)载毛嘉奇于 2007-04-24 至 2007-07-15 代理镇长，苏有仁于 07-16 就任。07-08 投票日在该代理任期内；[原台北县选委会候选人名单第1页](https://web.cec.gov.tw/api/file/f9a2ebcd-2591-4c50-941a-4128d4333b92.pdf#page=1)的三名候选人均非该在任者。拟补 1 号游盛政和 2 号蘇利昀的 `incumbent=false`；3 号蘇有仁已有相同标记，不重复提交该字段。不用前次当选、登记顺序或政党推现任。

保留来源页码、原载民国日期、文件指纹与验收脚本。正式完整票表、第三位候选人票数及四项统计仍缺，已有报载差额推得的票数不改。只新增研究材料及交接，不改网站、生产数据或公共审计。

验收：`python sources/history-expansion/research/2007-yingge-by-election-incumbency/verify.py sources/history-by-election-gazette-returns.json`，亦可附本次下载的首长表 HTML 和名单 PDF 做指纹核验。
