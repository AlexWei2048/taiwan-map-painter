# 2026-11-28 嘉义县第21届议会区域议员逐所及村里票表

任务 `village-scope:council:2026:嘉义县` 的区域部分，县码 10010。县级 1–6 选区共 18 乡镇市；不含山地第 7 区，不重录同届县长 #769、乡镇市长 #770 或嘉义市。

- 中选会 T1/ST 原始 582 页。540 所 × 各区候选人，51 人共 4,777 格逐所得票、2,160 核心统计值。依据 #769 当届一般选举人专表及县级原公告的辖邻，整所汇总 358 个村里：3,076 格候选票、1,432 个统计值。不拆跨票种选民或根据地点地址推算；358 项参考地图匹配不构成法定边界验证。
- 六区候选票、席次与妇保、乡镇候选小计及四项统计的项目上级对账共 291 项，一致。全县区域票的 408,773 选举人、272,641 实投、264,891 有效、7,750 无效，逐所、逐村、逐乡镇、逐选区闭合。使用区域议员本选票的选举人数，不借县长或乡镇市长的分母。
- [中選務字第1153150253號](https://info.cec.gov.tw/vote2026/static/file/2074fdd683844689b5bbdfe0e3ac48b3.pdf#page=10)第 10 页核法定范围、36 席和妇女保障名额；[中選務字第1153150417號](https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf#page=23)第 23–25 页复核 36 位正式当选人。姓名原字保存在各来源对应记录中。
- TaiwanVotes 同届 CSV 的 3,076 候选票格逐项相符，为中选会同源整理，不作独立计票证据。政大公开县市议员目录止于 2022，未观察到对应的 2026 记录。只做研究交接，不提高正式完整率或生产审计状态。
- 一般辖邻不用于山地第 7 区。第 7 区是单席县级山地票，无独立平地议员选区；下一批先核对第 7 区专用辖里、原始投开票所票表，再决定可汇总的地理范围。

## 复现与证据

需 Python 3、lxml、Poppler。原始 HTML 在 `raw-pages-*.tgz`；其逐页来源 URL、标题和 SHA-256 索引见 `source-manifest.json`。沿用 #769 的四份官方范围文件和既有地理证据，按 `sources.json` 的固定 URL、哈希与页号复核；两份中央选委会 PDF 由公开链接取回，不重复发布整份包含无关类别的资料。

```sh
get() { curl -fsSL "$(jq -r --arg k "$1" '.[$k].url' sources.json)" -o "$2"; }
get parent history-2026.json
get scopeArchive scope-json.tgz
get noticePageIndex notice-page-index.json
get reference reference-match.json
get legal law.pdf
get winners winners.pdf
for a in raw-pages-*.tgz scope-json.tgz; do tar -xzf "$a"; done
python verify.py history-2026.json
```

TaiwanVotes CSV 原样保存，整理者为「視覺化速查選舉資料庫（taiwanvotes.tw）」，源自中央選舉委員會「選舉資料庫（含選舉區資料）」。见[来源及授权](https://taiwanvotes.tw/download/)、[政府资料开放授权条款第 1 版](https://data.gov.tw/license)和整理层 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。
