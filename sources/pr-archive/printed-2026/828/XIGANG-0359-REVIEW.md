# 2026 台南西港 0359：原印合报候选，不是新增票数

以固定 main `54a2dade0cbeb2f3631a298f851386fdd28e0cd7`、原研究 head `94a5f7823446553c64a1eb1e1de1dbb320c50467` 独立复放。山地议员第13选举区正式逐所表与现行 Pages 已有 0359、两行「檨林里、」「後營里」及票数；山地 expanded 原印报告分片缺少这一组，正式村里 manifest 不存在台南山地分片。候选仅为 1 个原印合报单元的 4 项统计；不得当作新增逐所、村里票、法定村里对应或边界。分片上线及入库未执行。

- 工作簿「第13選舉區」物理行 405–406。按当届**号次**：1 号施余興望 4 票，2 号辛晴晴 2 票；项目内部候选 ID 后三位不是本届号次。选举人数 8、实投 6、有效 6、无效 0。
- 中选会当届山地选民辖区：後營里代码 005 明写异动至 0359；原 0361 明写不含山地议员。檨林里代码 004 同归 0359。0360/0361 原印零不单列整里零，平地的 0359 为不同票种，不沿用范围。
- #828 旧 11 个差异均与原件、正式逐所复核到数一致；其中另外 10 个有 #871 旧研究凭证，不能再当新增票，独立原印分片若要归档须另定范围。
- 220 条旧隔离：202 项同票种查得有正选民的去向，西港 0360 的字形别名再确认 1 项（不能当整里零）；6 条原字/规范字记录实际只对应已上线的龙崎两票种和麻豆山地三组；10 条正值与旧证据一致；其余 1 条为本 0359 候选。不得关闭 #828 或以采纳四项替代其余范围裁定。

## 复放
使用 Python 3 与 xlrd 2。将下面输入下载至空目录，以证据清单 `xigang-0359-candidate.json` 的 fingerprints 校验。正式文件均固定在上述 main SHA；线上 live 输入必须是相同版本。运行 `python verify-xigang-0359.py`，将 `held-220-recheck.json` 用 `gzip -n -c` 压缩。对照仓库中的候选 JSON、逐条压缩回执及 SHA-256。

|本地名|来源|
|---|---|
|conflicts.gz|上列旧研究 head，本目录 scope-and-reporting-differences.json.gz|
|official.xls.gz|固定 main，sources/history-expansion/research/2026-tainan-council-precinct-votes/cec-67000-council.xls.gz（解压指纹见候选清单）|
|cecmountain.json / cecplains.json|https://info.cec.gov.tw/vote2026/static/json/tbox/67000/0267000.json / 同路径 0367000.json|
|mountain.json / plains.json|固定 main，assets/village-precincts/2026-council-mountain.json / 同路径 2026-council-plains.json|
|expanded.json / expanded-plains.json|固定 main，assets/village-precincts/2026-council-reporting-67000-mountain-expanded.json / 同路径 2026-council-reporting-67000-plains-expanded.json|
|live-mountain.json / live-expanded.json|从 Pages 下载对应山地正式逐所和 expanded 分片|
