# 2005-12-03 屏东县议员：候选人分乡镇得票逐格复核

任务 `53cfaf5671d3edfe10ea2a5b`，审计使用 2006 批次，实际投票日 2005-12-03。接续 #268 的候选人选前公报与 #270 的选后区级票表、分乡镇投票人数等统计；本件仅核上两批没有覆盖的「候选人 × 报告乡镇」票格。

- 通过[政大县级候选人票表](https://vote.nccu.edu.tw/cec/vote3.asp?pass1=O%3A88%3D8%3E%3A9%3B888888iii%28%28)中每区名称链接，访问 16 份分乡镇候选人票表（例：[第1区](https://vote.nccu.edu.tw/cec/vote31.asp?pass1=O%3A88%3DI%3E%3A9%3B89888888)）。对齐当届选区号、原印乡镇名、号次，而非候选人姓名字符串。原印姓名与得票率作为证据保存，不重复裁定 #270 的四处姓名异文。
- 99 个报告分组、93 名候选人、480 个原印票格均与现库 `assets/history-council-town-2005.json` 一对一吻合，其中有 15 个明确印出的 0；并无函数填零或漏报补零。99 组候选人票和分别等于核验底档的有效票，93 名候选人分乡镇合计分别等于正式区总票，脚本全部通过。
- `source.json` 逐份列网址和 SHA-256，`candidate-town-votes.csv` 保存原表各票格，`differences.csv` 和两个 rollup CSV 分开记录逐格差异及算术。把 HTML 按 `source.json` 键命名，运行 `python sources/history-expansion/research/2005-pingtung-council-town-ballots/verify.py <HTML目录>`。原始报告层级不是法定范围；本件不改生产资料、不增加新的投票地理层级。法定选区及当届妇女保障名额仍须公告，未标为已核。
