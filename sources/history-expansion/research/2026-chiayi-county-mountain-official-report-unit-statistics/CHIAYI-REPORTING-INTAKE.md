# 嘉义县山地议员第7选区原印统计补包

任务 `village:2026-council-mountain:10010`；此次只交既有 #823 的148组原印四项候选（592字段、182所），不重复 #772 的155组，不动 #916。按本包锁定 main，未见嘉义县本票种独立原印统计分片；不据此宣告正式数据库缺失。候选中的130组是原表明确零、10组是不可拆合报，合计为92选民、46实投、39有效、7无效；候选票只做控制，不提议增加票格或改变上级汇总。现有80组隔离，包含3组原印有选民：东石下楫／溪下、竹崎复金／缎繻、鹿草后寮／丰稠。前者若后续复核 #873 异名与同票种所别，再另裁定；本包不自动并入。

## 复验
Python 3 + xlrd 2.x；在隔离目录复制本包。下载 CEC ZIP 到 all-home.zip（来自 metrics-and-source.json；脚本锁定 ZIP 和成员 SHA-256）；对照本包内同成员的 gzip 压缩留档，解压后哈希与 Excel 原件指纹相同。按 reference-inputs.tsv 下载固定 #772 三件到 ref/（原脚本重放会逐字节确认包含其指纹的机器记录）。从 manifest 的 baseSha 下载 assets/history-2026.json 至 history-2026.json、reports/village-backfill-queue.json 至 base/village-backfill-queue.json、assets/village-precincts/2026-council-reporting-intake.json 至 base/2026-council-reporting-intake.json。

```sh
python verify-county.py 10010
python chiayi.py
python prepare-chiayi-intake.py <baseSha> replay
```
原研究三份机器文件须逐字节重放。按 manifest 比较 replay 的三个产物与 manifest 本身。使用主 Chat 的专用原印统计层验收，不套用 JSON scalar 修改，不赋予村里ID。避免把 #772 的同源逐所复放说成独立票源，也不将台湾选举资料候选票对账等同独立四项。核验结构不代表正式采用。
