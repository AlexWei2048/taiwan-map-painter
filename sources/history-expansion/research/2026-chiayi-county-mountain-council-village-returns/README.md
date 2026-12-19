# 2026-11-28 嘉义县山地议员第 7 区：逐所票与专用辖区

任务 `village-scope:council:2026:嘉义县` 的山地第 7 区。中选会同届法定公告第 10 页：嘉义县山地原住民选区，1 席、无妇保；无独立平地选区。与 #769、#770、#771 的其他票种不重复。

- **原始票表**：540 所 × 四项统计共 2,160 格。201 个有选举人的所各有一格中选会 T3 候选票；339 所为 ST 原表明确零选民、零实投、零有效、零无效，未写入未取得的候选人零票。四项总计 4,057 名选举人、2,341 实投、2,118 有效、223 无效。18 乡镇及上级 24 值一致。正式当选为武清山，见 [12 月 4 日公告第 25 页](https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf#page=25)。
- **辖区**：只用 [中选会 02 山地专表](https://info.cec.gov.tw/vote2026/static/json/tbox/10010/0210010.json)和[县选委会全县设所表](https://web.cec.gov.tw/api/file/1b089ce2-9bb9-4887-a2e1-6eaa7c23dcab.pdf#page=2)明确山地范围。设所表在县长公报第 2 页，但所用字段是原印山地选举人专栏，不是县长票或一般选民辖区。第 7 区专属候选人公报第 2 页是宣导图，不用来证明辖区。物理乡镇身份用于去重，不用于分村票。
- 两表在 151 个有选举人的所的村里名单一致。02 缺的 31 所由设所表补到明确范围（54 张有效票）。两公文来源的 19 所因列名不同或公报未列山地，40 张有效票保留为逐所范围待核，不按单一来源硬分。例如大林 0214 两表范围不同；布袋 0388 公报还列新岑里；中埔 0464 专表有中崙村、设所表仅标平地。保留全部原值。54 村的选票集中／移出记录仅作范围证据，未推算个人或分配票数。
- **研究汇总**：127 个单村里单位、30 个合并单位；其中 85 个有同乡镇未明确所、范围重叠或同名汇总差异，标记部分覆盖，不作为已核实整村填色。参考图形 ID 不构成当届确切边界。
- **另存公开原统计单位**：TaiwanVotes 原印 299 行（其中 41 行为联合范围），18 乡镇候选票合计全部与中选会一致。与本研究同名同范围的 146 项票值一致；4 项表面同名但值或覆盖不同，7 项没有完全同名单位，均保留说明。不了解其逐所对应就不反推地理范围，也不把两份汇总相加。未另行取得独立计票来源；TaiwanVotes 是 CEC 同源整理、没有四项统计。

## 复现

需 Python 3、lxml、PyMuPDF、Poppler、curl、jq。221 页官方 HTML 与当届 02 JSON 原件已归档；`sources.json`、`source-manifest.json` 列证据固定来源与 SHA-256。PDF 页码为实体页码。坐标提取依固定版本只读取设所表的三个分栏中的原住民辖区、邻及角色，保存页码、分栏、行坐标，不使用地址。

```sh
get() { curl -fsSL "$(jq -r --arg k "$1" '.[$k].url' sources.json)" -o "$2"; }
get parent history-2026.json
get generalScope scope-json.tgz
get reference reference-match.json
get stationBulletin mayor-bulletin.pdf
get law law.pdf
get winners winners.pdf
for a in raw-pages-*.tgz scope-json.tgz scope-02-originals.tgz; do tar -xzf "$a"; done
python verify.py history-2026.json
```

数据归属：TaiwanVotes CSV 原样保存，整理者为「視覺化速查選舉資料庫（taiwanvotes.tw）」，源自中央選舉委員會「選舉資料庫（含選舉區資料）」。见[来源及署名](https://taiwanvotes.tw/download/)、[政府资料开放授权条款第 1 版](https://data.gov.tw/license)和整理层 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

此 PR 仅供审核入库，不改变生产数据、地图、完整度报告或部署。剩余第 7 区 19 所只有找到更晚且明确的公开选务范围或正式逐村统计单位对应时再复查。其余新缺口按当日最新 main 及任务认领排队。
