# 嘉义县第7选区：#918 / #982 发布后覆盖对照

任务 `village:2026-council-mountain:10010`，2026-11-28 定期、山地议员。固定正式基线 `48e10aaff908aae708ac0407ecc4c5e669e784fc`；#823 原候选固定 `cc7b47b86b4a3f87818df37e38064ca3b9d4b950`，#772 固定 `837dec817c4afcef8958ad6adcda6f5097ac3f2b`，#873 宽组固定 `284f0e4dad8af4afcd24830d82387af3abb6393e`。

- #918 已发布原印 148 组 / 592 统计字段，#823 原候选逐键逐字段完全一致（仅正式行增研究 PR／head 元数据）；不重提。当前 main、#918 合并树和 Pages 该文件同字节。
- #982 已发布 540 所、540 候选票格、2,160 统计字段；逐所对当届中选会 XLS 第7選舉區（候选人表头物理第3行，逐所对照行及续行）、乡镇小计及选区得票逐级闭合。#772 旧来源的 201 个候选票格与其正式对应记录相同；另 339 个原无票格记录所号现由 XLS 原印明确零支撑，不能记为原档旧值或由空值推断。上级四项 4,057／2,341／2,118／223。逐所均 `unitId:null`，不表示法定映射。
- 80 个原隔离项：6 个零值组与 #873 宽组同所（优先分类），21 个零值组与既有正式合报成员名称相交，48 个零值组与 #772 原有报告范围名称相交，另外3个非零项（东石、鹿草、竹崎）和2项旧标签无同口径原表行。名称相交不代表所集合相同、票值冲突或法定对应，因此保留原来源行，暂不单列新零值、不分摊。双方代码、票种、选区、范围不同不混入逐所或村里；本批新增候选0。政大同粒度未核，TaiwanVotes旧票表不独立证实同口径四项。

复放（Python 3、xlrd）：在本目录运行 `bash fetch-inputs.sh` 获取原件及 #772 固定档（`reference-inputs.tsv`）；将 `history-2026.json` 换成该正式基线的 `assets/history-2026.json`。运行 `python verify-county.py 10010 && python chiayi.py`。以下文件按路径取回，再运行 `python replay-after-982.py`，与归档 gzip 解压字节作比对。它只读取数据及生成审计副本，不写正式库。

- `main` 写入上述基线 SHA 加换行；`village-backfill-queue.json` 从该 SHA 的 `reports/` 下载。
- `review.json` 是 #873 上述固定 SHA 的 `sources/history-expansion/research/2026-indigenous-cross-village-reporting-rollups/four-county-station-review.json`。
- `assets/village-precincts/` 下的 `2026-council-reporting-10010-mountain.json`、`2026-council-mountain-10010.json`、`2026-council-indigenous-11-district-intake.json` 分别从基线与 Pages 下载，以 `main-` 和 `live-` 作前缀。原印资产另从 #918 合并 SHA `ad1ac57caa3a9877a40de9879db285865a65a863` 下载为 `old-pub.json`。
- 正式发布验证回执：[#918](https://github.com/AlexWei2048/taiwan-map-painter/actions/runs/49232450549)、[#982](https://github.com/AlexWei2048/taiwan-map-painter/actions/runs/49592801941)。归档解压 SHA-256 `1a2fc78a70e5dcba29e5cd80415bd8c1af1e3051c919213d95ced8f1a234df4d`。

仅供主 Chat 登记两项已采用范围并保留其余研究；不建议整 PR 结案，不修改原候选/manifest。
