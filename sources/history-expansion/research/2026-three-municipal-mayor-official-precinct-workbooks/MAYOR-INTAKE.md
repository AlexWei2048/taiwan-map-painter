# #817 候选入库交接：2026-11-28 三市市长逐所得票

只追加到原研究 PR；不新增 PR，不修改主库、地图、公共审计或发布。
用当届中选会「縣表3-1」全国 ZIP 重放三个原始 XLS，ZIP、成员与既有三市抽取文件逐字节一致。候选号码按 XLS 表头及正式候选 ID 对应，不读取 ID 尾缀当号次；来源为同一计票体系，不冒充独立三源核验。

| 市 | 候选 CSV 票格 | 供验收所 | 参与对账所 | 已有村里 | 行政区 |
|---|---:|---:|---:|---:|---:|
| 高雄 | 7,035 | 1,407 | 2,089 | 893 | 38 |
| 台中 | 5,940 | 1,980 | 1,980 | 625 | 29 |
| 台南 | 6,252 | 1,563 | 1,563 | 650 | 37 |
| 合计 | 19,227 | 4,950 | 5,632 | 2,168 | 104 |

高雄 #816 已交审的 682 所仍参与全市对账，未重复输出。逐村按正式文件已有站号成员关系映射，确认候选票和四项统计；再与 main 的乡镇市区票与统计、市级票和号次逐项核对。不是村里新增票，也不升级边界或跨年可比性。四项控制表供验收，不计新增。同一 ZIP 内其他选票未经本包处理。
`district_id=00` 是市长村里分片既有口径，`baseline_village_unit_id` 是既有主库匹配键，需读取为字符串；它不是正式行政码。候选票唯一键为日期、类别、票种、县市、选区、站号、候选 ID。保留资料中明确的零票，不补齐未知值。小计与原件定位见旧 `verify.py` 和新 manifest。

## 复现
1. 取原 #817 目录文件，在隔离目录按 `bash fetch-inputs.sh`、`python verify.py` 下载并复放旧包。前者固定既有研究快照并从中选会公开 URL 取得 ZIP；后者需要 xlrd。
2. 从 manifest 的 verifiedMain 固定取得 `assets/history-2026.json`（本地 `current-history.json`）、三个 baselineVillagePath（本地 `{县市代码}-main-villages.json`）、`reports/village-backfill-queue.json`（本地 `queue.json`）、`reports/village-2026-precincts.json`、`reports/village-precinct-intake.json`。复制但不修改源文件。
3. `python build-mayor-intake.py INPUTS TRACKED BASELINE NEW_OUTPUT --main 85cd1448b198c6e72cd2ccea4ca6fb607c28b547`。INPUTS 包含独立下载的 ZIP、原研究输入和既有脚本生成的 out/；TRACKED 是本 PR 上的原研究目录；BASELINE 存步骤 2 的文件。比对输出文件 SHA-256。
4. Main Chat 重新确认最新逐所清单仍没有重复记录后，使用专项导入器验收。原 ZIP 不镜像；这是旧研究补候选格式，并非宣称符合所有 v2 原件内嵌的 ready 条件，未关闭任一村里任务。

源资料：https://vote.cec.gov.tw/home/assets/all.zip 。每个市的原 ZIP 成员名、工作表与指纹在 `mayor-intake-manifest.json`；每票格有 1 起算原件 Excel 行，候选列按原表表头查。
