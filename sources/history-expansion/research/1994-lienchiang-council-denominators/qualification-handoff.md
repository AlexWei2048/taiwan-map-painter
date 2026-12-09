# 1994 年连江候选人资格审查补证

主分支基准 `d377e888d4d6cb6b98d3dbdf7aafa12d24e3c84f`；接现有 PR #212，任务 `cdb5541ae256af5572b5a1a7`。本次仅新增两处资格审查原件定位与结构化对账，已有选举人数和当选名单不再提交。

- [1993-12-31《马祖日报》第2版（PDF第61页）](https://client.matsu.idv.tw/literature/matsunews/1993_12.pdf#page=61)：县选委会已完成初审，列全四选区 15 位县议员候选人及四乡 4 位乡长候选人。原件顺序为登记顺序，不是号次。
- [1994-01-11《马祖日报》第2版（PDF第21页）](https://client.matsu.idv.tw/literature/matsunews/1994_01.pdf#page=21)：福建省选委会完成资格复审；正文马祖小计 15 位县议员、4 位乡长候选人均通过。并非逐名终审名录；不采用标题中金马合计。
- 和已引用的 [1994-01-16县议员抽签结果](https://client.matsu.idv.tw/literature/matsunews/1994_01.pdf#page=31) 及 main 对账：15 个县议员姓名及号次、4 个乡长姓名都匹配。未发现应补的候选人。

## 审核边界

建议将两份材料作为独立资格名录证据；不把县议员候选人登记／审查结果当作完整开票表。尚缺有原始来源支持的落选人完整票表、四乡县议员实投及无效，以及南竿、莒光乡长实投及无效。陈凤仪性别、王大捷本届正式推荐政党继续留缺，不以称谓合写、同姓同名、其他届次或“不提名”的报道推定。本次没有可直接写入正式结果的新增字段，不改变核心完整度。

页码与整份 PDF 的 SHA-256 见同目录 `qualification-roster.json`。从仓库根目录运行：

```sh
node sources/history-expansion/research/1994-lienchiang-council-denominators/verify-qualification-roster.cjs
```
