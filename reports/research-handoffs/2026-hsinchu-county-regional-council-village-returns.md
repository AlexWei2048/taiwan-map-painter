# 2026-11-28 新竹县第21届区域议员：投开票所及村里票表

任务 `village-scope:council:2026:新竹县`，县码10004，区域第1–11区。不含第12–14区少数民族选票、不重复新竹市或 #773/#774 的县长、乡镇市长票。main 尚未收录此县村里分片；既有选区与分乡小计只作对账。

- 492 所、193 村里、13 乡镇市、58 名候选人。新转录 3,716 候选票格、1,968 逐所统计；整所归并得到 1,103 村里候选票、772 项村里统计。
- 区域票合计 462,328 选举人、299,086 实投、289,047 有效、10,039 无效。候选票和、有效＋无效以及所→村里→选区小计逐级闭合。与 main 比较 310 项，上级 310 项一致。 未发现上级数值差异。
- [法定公告实页7](https://info.cec.gov.tw/vote2026/static/file/2074fdd683844689b5bbdfe0e3ac48b3.pdf#page=7)明确竹北市第1区15里、第2区16里。分别按当届辖里与 ST 逐所表验证，未用整市代替选区。两区分别有 49 所与 96 所，皆能闭合。
- 中选会 T1 候选人逐所原票表、ST 分票种四项统计，以及[正式当选公告实页16–17](https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf#page=16)交叉确认34名区域当选人。11区法定34席、妇女保障5席；不以排序猜当选。逐场使用正式号次与项目 ID，保留姓名原字与项目值。
- 村里按同届[一般选举人公报实页2](https://eebulletin.cec.gov.tw/115/07%E6%96%B0%E7%AB%B9%E7%B8%A3/01%E7%B8%A3%E9%95%B7/%E6%96%B0%E7%AB%B9%E7%B8%A3%E7%B8%A3%E9%95%B7.pdf#page=2)的「所屬村里」及中选会 01 辖区，复用 [#773](https://github.com/AlexWei2048/taiwan-map-painter/pull/773) 的逐所索引。竹东二重里9所的街路细分照原文，不做邻级分票。TaiwanVotes 的 1,103 格村里候选票逐格一致；系同源选务票表，不能视为独立三源。
- 193 个参考地图村里 ID 按当届乡镇和村里代码、名称核对；非历史边界确证。后续第12–14区应使用票种专属选举人所在村里，同时核对 11 月 19 日原住民设所变更，不能直接套用区域票映射。已初查官方 02/03 JSON 均未列竹北市 010，不能以该处缺栏判为无选民；先对计票人数再找投票日专属公告。

## 复验
解压 `official-pages-*.tar.gz`、`scope-and-comparison.tar.gz`。按 `sources.json` 下载对应指纹的 `legal.pdf`、`winners.pdf`，及 `prev/notice-page-index.json.gz`、`prev/reference-match.json.gz`。准备固定版本 `history-2026.json`、`map-villages-current-4.json`，执行 `python verify.py history-2026.json map-villages-current-4.json`（lxml、pdftotext）。干净目录复验产物逐字节一致。只提交研究和交接，不改正式数据、地图或审计，不部署。
