# 嘉义县第20届县长：2026-11-28 逐所票表及村里汇总

任务：`village-scope:mayor:2026:嘉义县`。范围为县代码 10010、18 乡镇市，**不是**嘉义市 10020（#763、#764）。仅县长选票，不含乡镇市长、议员、公投或村里长。研究提交，不动生产数据、完整度报告、地图代码或上线。

- `station-returns.json.gz`：540 所的 1,080 格原始候选票、2,160 项原始核心统计。逐所票数按号次连接项目候选人ID，不按排序猜测。
- `village-returns.json.gz`：358 村里，716 个候选票格、1,432 项投票统计，都是整所加总；全县 413,028 位选举人、274,977 人投票，266,783 张有效、8,194 张无效。18 乡镇小计与全县的 114 个既有数据值全部一致，不重复提议录入；12 月 4 日签章公告第 2 页另核正式当选者。
- 所与村里以同届中选会 01「一般選舉人」辖区字段和县选委会设所公告附件两个正式发布核对，540 所的村里和辖邻均对上；没有拆票、按地址推断或以现行区划替代。公告页定位见 `notice-page-index.json`。01 一般辖区不用于原住民议员选票。
- 中选会另一份通用村里选择清单只有 355 项，漏列民雄乡福兴村（0158、0159）、新港乡中洋村（0192）、中埔乡东兴村（0463）。上述 3 村均见当届设所公告、一般选民两份 JSON 和 TaiwanVotes 当届票表。采用证据充分的当届 358 村口径，不删四所或分票。
- 参考地图的 358 个定位按确切乡镇代码、村里代码及字形对齐，图资状态仍为 reference，不认定投票日精确边界，不接跨年趋势。地图不可用或历史界线未核实不能据此补宣称完整。
- 与 TaiwanVotes 同届 CSV 逐格对上 716 个村里候选票值。其内容源于中选会，只算不同整理路径，不计作独立点票证据；CSV 没有四项统计。政大公开目录的县市长分类止于 2022，未见 2026 对应记录。
- 原表标题、网址、SHA-256 见 `source-manifest.json`；公告号码、页码、其他来源及授权见 `sources.json`。原始 HTML 无改动归档，`scope-json.tgz` 保存四份官方原始范围文件，同时保存官方附件原件 `scope/notice.pdf`，可按固定链接及 SHA-256 复核。

## 复现

Python 3、lxml、Poppler（pdftotext）：

```sh
for a in raw-pages-*.tgz scope-json.tgz; do tar -xzf "$a"; done
curl -fsSL "$(jq -r '.parent.url' sources.json)" -o history-2026.json
curl -fsSL "$(jq -r '.reference.url' sources.json)" -o map-part.json
test -s scope/notice.pdf || curl -fsSL "$(jq -r '.scopeNotice.url' sources.json)" -o scope/notice.pdf
python verify_notice.py
python verify.py history-2026.json map-part.json
```

源档归属：TaiwanVotes CSV 整理层为「視覺化速查選舉資料庫（taiwanvotes.tw）」，见[下载页授权说明](https://taiwanvotes.tw/download/)及[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)；原始资料为中央選舉委員會「選舉資料庫（含選舉區資料）」，依[政府资料开放授权条款第 1 版](https://data.gov.tw/license)使用。CSV 原样保存，不把登记人数或四项投票统计归给该 CSV。

下一批：复查 main、任务库及 PR 去重后，推进嘉义县 18 场乡镇市长（另核其候选、选民分母）和 7 个县议员选区；特殊票另核当届专属范围。
