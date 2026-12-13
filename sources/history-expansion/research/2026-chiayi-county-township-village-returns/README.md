# 嘉义县 2026-11-28：18 场乡镇市长逐所及村里结果

任务 `village-scope:township:2026:嘉义县`，县码 10010。仅乡镇市长，含太保、朴子两县辖市；不重录县长、议员、代表、村里长或公投。

- 原始中选会 TD/SD 一共 576 页：540 个投开票所、34 名候选人、1,066 格候选票、2,160 项四类投票统计；汇总 358 村里、695 候选票格及 1,432 个统计值。有效 260,070 票、无效 14,745 票、实投 274,815、选举人 412,641，18 场合计仅为研究复核。
- 18 场的四项统计和候选人得票、当选标记共 140 值对上项目既有上级记录。18 席依 `嘉縣選一字第1153150091號` 附件一第 1 页，正式当选名单用 `嘉縣選一字第1153150272號` 附件一第 1 页核；不按票数排名推导。
- 204 所与同日县长票的选举人数不同，乡镇市长合计少 387 人；都是真实原表口径，逐所保存两种分母，不替换、也不推断个案成因，见 `electorate-differences.json`。
- 整所按同届 01 一般选举人专用明确辖区汇入单村里。复用 #769 确认的当届设所公告及范围证据，不重抄县长得票。通用地名表遗漏的福兴、中洋、东兴三村仍纳入。358 个参考图索引原样对照，不确认为投票日法定边界，不用于历史同一性及趋势连线。
- TaiwanVotes 当届 CSV 的 695 个村里候选票值逐格一致，属中选会同源不同整理路径，不当作独立点票；其 CSV 不含四项统计。政大公开目录的乡镇市长分类止于 2022。独立三源复核仍属待核。
- `source-manifest.json` 列官方表标题、URL 及 SHA-256。原始 HTML 不改动归档，法定范围、名额、正式当选与 #769 的证据文件按 `sources.json` 内固定地址及指纹回查。没有改正式数据、地图、统一审计或部署。

## 复现

需 Python 3、lxml、Poppler、curl、jq。在本文件所在目录执行：

```sh
get() { curl -fsSL "$(jq -r --arg k "$1" '.[$k].url' sources.json)" -o "$2"; }
get parent history-2026.json
get scopeArchive scope-json.tgz
get reference reference-match.json
get noticePageIndex notice-page-index.json
get compareMayor compare-mayor.json.gz
get winners winners.pdf
get legalAttachment legal-attachment.pdf
for a in raw-pages-*.tgz scope-json.tgz; do tar -xzf "$a"; done
python verify.py history-2026.json
```

TaiwanVotes CSV 由「視覺化速查選舉資料庫（taiwanvotes.tw）」整理，原始资料为中央選舉委員會「選舉資料庫（含選舉區資料）」。见[发布页与署名说明](https://taiwanvotes.tw/download/)、[政府资料开放授权条款第 1 版](https://data.gov.tw/license)和整理层[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)；CSV 原样保留。

后续：在 main、台账和现有 PR 去重后核对同届嘉义县区域议员与特殊票种。一般辖邻不移植到原住民议员。
