# 2026-11-28 彰化县第20届县长：逐所、村里票表与参考地图

- 任务：`village-scope:mayor:2026:彰化县`，26乡镇市，县代码 `10007`，仅县长一般票。对照 main `08207e7dad862cd39f1d7fdfa4b82b3429a114d5` 后，本批未在正式村里分片、任务认领或现有研究 PR 中发现重复。县及乡镇市官方既有值只用于对账。
- 独立研究拟交审：逐所 1,087 所，4,348 格候选票、4,348 项投票统计；591 个村里可按当届公告范围整所汇总，2,364 格候选票、2,364 项投票统计。正式主库已记录的 216 项县、乡镇市结果与统计只作匹配，不计新增。
- 全县选举人数 1,013,875、投票人数 668,039、有效票 650,833、无效票 17,206；[正式当选人公告第2页](https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf#page=2)：陳素月 300,929 票。
- 591 个当届名录代码匹配项目 2026-11-26 参考图，实现定位，不认定精确选举日边界或跨届同一性。是否可绘出特定统计单元仍以票表的核验状态为准。

## 原始证据与裁定

1. [中选会县长计票页](https://vote.cec.gov.tw/2026-local/zh-TW/TC/10007000000000000.html)及[选举概况](https://vote.cec.gov.tw/2026-local/zh-TW/SC/10007000000000000.html)。每所候选票用当届号次和项目候选人ID绑定；各乡镇的概况按同场同所号匹配，保留原印零值。全县、26乡镇市、逐所各自验证实投＝有效＋无效与候选票合计，逐所聚合后和乡镇市、县同表对账。
2. [彰化县选委会设所公告](https://web.cec.gov.tw/chec/article/64692)附件以「一般选举人所属村里／邻别」明列范围。原始 ODS 工作表和行号、PDF物理页码、打印村里和邻别均随逐所记录保存。未依据地址、所名或现行图资推估辖里，不将一般范围用于原住民议员票。公告查阅未定位到可替换本批范围的后续整县清单；若后续取得个别更正，应对照原表逐条复核。
3. [TaiwanVotes 村里 CSV](https://taiwanvotes.tw/data/csv/%E7%B8%A3%E5%B8%82%E9%95%B7_2026_%E5%BD%B0%E5%8C%96%E7%B8%A3.csv?v=20261204022701)逐候选号次对上 2,364 格；作为结果口径交叉对账，不声称是独立开票来源。政大公开[历届公职选举目录](https://vote.nccu.edu.tw/cec/ceclist.asp)县市长截至 2022 年，不把目录无本届误称政大所有馆藏无资料。未把补充层级更新为生产完整度。
4. 未归属投开票所 0 个、待裁定村里得票范围 0 个、名录中未见逐所范围 0 个。若有差异，详见 `crosscheck.json` 原值，新值未写进正式库。

## 可复验交接

研究目录：`sources/history-expansion/research/2026-changhua-county-magistrate-village-returns/`。包含 `crosscheck.json`, `station-returns.json.gz`, `village-returns.json.gz`, `reference-map-ids.json.gz`, `source-manifest.json.gz`, `external-sources.json`, `verify.py`, `fetch.py`, `archive.py`, `raw-*.tar.gz`。
将全部压缩原件解包后，按 `external-sources.json` 获取同哈希的两个 PDF 和该提交的历史数据／第3参考图分片，运行 `python verify.py history-2026.json map-villages-current-3.json`（需 Python、lxml、Poppler）。逐所日期、类型、当届乡镇村里、候选编号、四项统计、来源定位与逐级对账结果均可重算。
主 Chat 可验收此独立研究成果；本批不修改正式数据、生产地图、公共审计，不合并、不部署。下一轮重新对照最新 main 和 PR，仍缺时复用一般辖邻和所号，优先做同日彰化26场乡镇市长，保留各票种独立分母。

