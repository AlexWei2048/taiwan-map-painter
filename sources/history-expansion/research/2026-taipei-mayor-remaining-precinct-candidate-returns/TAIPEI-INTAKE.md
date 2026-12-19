# 2026-11-28 台北市长：11区逐所候选入库交接

延续 #814，不新增 PR。候选 CSV 含11区1,632所、9,792票格；均与[中选会原始逐所 ZIP](https://vote.cec.gov.tw/home/assets/all.zip)里的「縣表3-1-63000」以及本 PR 先前网页转录相符。两个载体同属中选会，不是独立三源。统计控制 CSV 不作新增数据。以正式站号成员关系复核456里、12区、1,790所及全市候选票；中山区158所948格为 #784/#870 已归档范围，仅参与对账，不另输出。

## 已知版本冲突，不重开、不覆盖

同一个中选会来源内部不完全一致：工作簿第941行（中山区康乐里0929所）把353票放在4号萧文乾列，5号蒋万安为0；[官方逐所网页](https://vote.cec.gov.tw/2026-local/zh-TW/TC/63000000400000929.html)的 #784 固定归档为4号0票、5号353票。两种版本的有效票、无效票、投票人数、选举人数一致。工作簿的中山区小计能与其自身逐所票对上；沿用已采纳的 #784 网页原值后才与现行正式里、区和市候选人总票相符。复验了 #784 全158份逐所网页哈希及候选号次，保留两套原值及两个候选人 ID。不得用全国工作簿全量重放覆盖中山区已裁定的值。11区本次交付不受影响。

四条原始村里标签异文按正式分片既有投开票所成员关系对账，仅备查，不新画边界、不改归属、不推算票数。

## 复现
1. 从清单 verifiedMain 获取 assets/history-2026.json、assets/village-elections/2026-mayor-regional/63000.json、reports/village-backfill-queue.json、reports/village-2026-precincts.json、reports/village-precinct-intake.json，保留文件名放入 BASE。
2. 独立取得 ZIP 为 BASE/all-home.zip。按清单 reference784Hashes 从同一 main 的 sources/history-expansion/research/2026-taipei-mayor-village-returns/ 获取8个网页归档、站统计及网页索引到 BASE/reference/。PRIOR 是原 #814 的11个 precinct-votes-*.json.gz 所在路径。
3. Python 安装 xlrd、lxml，在无凭证隔离环境运行：
```sh
python build-taipei-intake.py BASE PRIOR NEW_OUTPUT 85cd1448b198c6e72cd2ccea4ca6fb607c28b547
```
4. 比对输出 CSV 与机器清单。县市、站号、选区、村里单元均按字符串读取。主 Chat 独立验收并重新检查正式逐所清单；本包不改生产文件、不闭合村里未完成任务、不部署。
