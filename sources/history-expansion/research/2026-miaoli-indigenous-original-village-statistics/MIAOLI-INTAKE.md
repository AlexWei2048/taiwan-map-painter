# 2026 苗栗第7／8选区原印统计候选（研究 PR #833）

此包只待主 Chat 独立验收。平地42组、山地46组，共88组、352项原表明确零的四项统计；不是新增候选人票、正式村里数据或法定辖里。请按独立原印统计层的专用装载路径审阅，不写现有村里分片。通用预检只有结构检查，无通用 scalar patch。

对账：重放 CEC ZIP 锁定 XLS 全508所×两票种、2,032候选票格，逐所对上既有 #731/#738 成果，并检查当届乡镇小计、选区候选总票。原先490组、86组隔离产物逐字节复现。与 main 两分片（212平地、211山地）再对账：243组同原成员、同所、同四项及票向量不重报；153组同标签但所集合不同、5组同所但原印标签异文或范围不同，不覆盖；通霄镇平安里原印0166/0167组9选民6实投、6有效、0无效，既有保留0166且全部非零数已含于0166，进一步隔离，不报作增量；另存原先86组未裁决差异。TaiwanVotes只用于票格及标签控制，不证明四项统计另有独立原证；政大同口径尚未验证。

## 复现
在无凭证的新目录复制本包既有与新增文件。Python 3 + xlrd 2.x；按 reference-inputs.tsv 的四条固定 URL 获取既有输入；CEC ZIP 及成员均校验 SHA-256。包内归档 XLS 是同一成员的无损 gzip，解压后的 SHA-256 在 manifest。请从 manifest.baseSha 取 assets/history-2026.json、reports/village-backfill-queue.json（本地名 queue.json）及 assets/village-elections/2026-council-{plains,mountain}/10005.json（本地名 baseline-{plains,mountain}.json）。已有 fetch-inputs.sh 使用旧基线供早期研究重放；下载后用上述锁定的新版史料替换本地文件再运行。

```sh
python verify-county.py 10005
python reconcile-miaoli.py
for f in metrics-and-sources.json new-report-unit-statistics.json.gz held-report-differences.json.gz; do cmp "$f" "results-miaoli/$f" || exit; done
python miaoli-intake.py <manifest.baseSha> replay-out
```

用 manifest 的文件指纹对照结果。每个候选统计组保留原印标签和成员、工作簿成员名、工作表物理行、TaiwanVotes物理行与逐候选票（仅核验，不提交票格）。未认证村界或重分原始票。本轮正式入库、发布与任务结案均为零。
