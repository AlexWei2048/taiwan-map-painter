# 2005 “国大代表”：嘉义县466个投票所逐所对账

2026-12-05；main `61656453d49e27420211179ed6a96e7e281b193a`、审计输入 `c414588125923dcfb95f98e5cd76bf072a36022a`（6295项）。本轮其他县市没有取得足以核验的未覆盖乡镇原表，因此转核上一批尚未完成的嘉义县投票所对账。#151 核的是3页乡镇汇总；此批不重复录入该表，而用另附的[20页投开票所开票原表](https://web.cec.gov.tw/api/file/b9c6d165-ac02-42bd-8447-d99ae6b013c6.pdf)从底层重算。

- 原件1–466号连续无重号。每所的12项名单票和、有效加无效、实投加已领未投、发出加用余均闭合。部分早期数字文本按空格抽取会遗漏跨行和空栏，改用PDF栏位坐标读取；对空栏只在已印合计与非负票数约束下核对，不向公开数据填零。
- 按原表乡镇标签合成18乡镇市与全县，**304 个适用数值**全部与现库一致。县级有3张已领未投，分别来自布袋、大林、水上，各1张，不能计入101,680张实投。
- 这是同一选委会的不同层级表对账，不冒充另一发布机关或独立调查。仅交乡镇汇总、原件页次及可复算脚本，不新增村里或投票所展示层级，也不改正式资产、公开审计或网站。

[汇总表](../../sources/history-expansion/research/2005-assembly-chiayi-precinct-reconciliation/chiayi-aggregation.tsv) · [证据](../../sources/history-expansion/research/2005-assembly-chiayi-precinct-reconciliation/evidence.json) · [校验脚本](../../sources/history-expansion/research/2005-assembly-chiayi-precinct-reconciliation/reconcile.py)。默认只重核汇总；用 PyMuPDF 及原件（校验 SHA-256）可加 `--pdf 原件.pdf` 重跑完整提取。
