# #873 四批跨村里合报复验索引

用现有研究 PR 的四个脚本从公开资料复验：成功取得原 ZIP 和其余57份依赖（含已固定的参照档），四套结果与所存记录一致。补件将四批有效证据整理为同一索引，旧待核快照的五组由最新异文记录引用，不重复计数。以日期、票种、县市、选区、站号查重；以正式号次绑定 main 候选人 ID，不用 ID 后缀代替号次。

- 102 组：96 组口径对账、1 组同口径地名异文、4 组异文及口径可对应、1 组仅完成票数复算而仍有地理冲突。共464条不重复的所×票种×选区记录、343格候选汇总，合计1,561张既有有效票。是复核量，不是新增票量，也不复制正式逐所表。
- 每组带工作簿、原标签及 Excel 行、TaiwanVotes CSV SHA-256及行、证据文件和行号；不写任何逐村分配。林边20票原组合仍保留原行政范围争议，只可检查票向量，不按两村分摊或绘制。
- 查到25组可关联现行队列的22条任务（仅上下文，不是验收回执）；77组在本基线没有可可靠关联的具体任务，不建新 ID、不关闭旧任务。若生产已有此证据，仅档案核查，不计新增数据或证据两次。

## 重放
从四份 *sources.json 下载根键中带 url 和 sha256 的文件，保存在同一 RAW 文件夹，ZIP 保存为 returns.zip；脚本自身会在四个工作流中按既有方式验证哈希并重放。RESEARCH 指本 PR 原有文件目录。BASELINE 从固定 main 85cd1448 下载：
- assets/history-2026.json → history-2026.json
- reports/village-backfill-queue.json → village-backfill-queue.json
- assets/village-elections/2026-council-{plains,mountain}/10005.json → 10005-{plains,mountain}.json

`python build-rollup-review.py RESEARCH RAW BASELINE NEW_OUTPUT 85cd1448b198c6e72cd2ccea4ca6fb607c28b547`

Python 3、xlrd、curl、pdftotext。脚本重跑两次输出字节一致；输出是研究证据索引，不是正式数据候选补票。中选会与台湾选举资料网站可能同源，验收不以对账闭合代替独立来源审查。
