# 2026 金门县议员三个选区：逐所票表及村里汇总

- 研究范围 `research:village:regular:2026:金門縣:council`：2026-11-28，金门县议员三个区域选区，六乡镇，101 个投开票所、37 个村里；开批及提交前基准 main `d171abc65ddc3a3fe0cb1d971a6dc190b9a6c110`。同票种既有工作只发布了分乡、选区核验及所号索引，本批不重复入库那些值；#670/#671 是不同票种，#667 是主聊天的独立审计规范。
- 增量：34 位候选人按各自选区号次对齐，共 1,519 个逐所得票值（含原表真实零值）及 404 个逐所四项统计，另有 101 条当届村里与邻别归属和按乡镇、村里、选区分组的 37 组汇总。选区内候选票合计为有效票，实投等式逐所成立；逐所、村里、乡镇、选区重加对账。全县 121,059 选举人、46,750 实投、45,668 有效、1,082 无效；未把其他票种选举人数当作县议员选举人数。
- 原件：[金门县选委会表3与表8](https://web.cec.gov.tw/kmec/article/66457)（表3-2 PDF 第9–22页、表8-2 第2页）、[逐所选举人数表](https://web.cec.gov.tw/kmec/article/66150)、[村里与邻别设置原件](https://web.cec.gov.tw/kmec/article/63778)。101 所的区域议员选举人数与选前逐所表一致，村名与当届设置表所属村里相同。没有按场所地址分配票数或划定多边形。
- [结构化证据](../../sources/history-expansion/research/2026-kinmen-council-villages/evidence.json)保留原始页码、表格行号与文件指纹。列顺序按各选区候选人号次，四项按注册、实投、有效、无效。下载四份原件后运行 `python sources/history-expansion/research/2026-kinmen-council-villages/verify.py returns.pdf overview.pdf electorate.pdf mapping.ods . --check sources/history-expansion/research/2026-kinmen-council-villages/evidence.json`，验证通过：117 个既有分乡/选区候选票合计、六乡镇与三个选区统计都相符。只交主项目验收，未宣称三源完成、不改生产审计或部署。下一批优先检查其他县市已公布的村里原表（例如台北市附件表4）或缺表的旧届次，不重复金门三类已整理票种。
