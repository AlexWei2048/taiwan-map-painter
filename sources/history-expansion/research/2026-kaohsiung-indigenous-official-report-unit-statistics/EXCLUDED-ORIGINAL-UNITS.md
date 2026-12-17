# #829：221 个排除键的复核（仅供审核，不是新增候选）

用中选会锁定 ZIP 的高雄表3-2第12–15区物理行、候选格、四项统计格逐条复验。原研究包的 `prevConflict` 是空列表。221 个键对应 219 个有原表范围的键（283 所×票种），另有 2 个仅旧表别名键；**不等于 221 组冲突**。

- 217 组（平地109、山地108）是 XLS 明确零选民、实投、有效和无效均零，且没有旧候选研究包中的同口径精确键。仍留在原印记录旁证，不用「没有旧键」推断法定投票范围，不补零入生产。
- 左营0635有两套名称、两个票种，共4个原分组键。平地第12区第701行的 XLS 造字与 CEC 名录「廍後里」（051）及台湾选举资料 CSV 269–271 行相互印证；4选民、3实投、3有效、0无效，1号3票（另两人0），与旧部分值相同。山地第13区第444行，CSV 231–232 行，两候选及四项全零；这是另一个票种，不用平地结论替代。两组旧表别名保留原先独立指纹及原值。两票种交叉链接 #871，不重交或推定法定辖里。
- 地图映射和票种法定邻别不在本补件。未修改 #914 固定候选、#916 发布分支、正式库或地图。原表统计的新入库字段、本轮上线字段均为 0。

## 复验
在隔离目录，以本 PR 的 `reporting-units-v2.json`、`metrics-and-sources.json`、`scope-and-reporting-differences.json.gz` 为输入。取得 https://vote.cec.gov.tw/home/assets/all.zip 保存为 `all-home.zip`（脚本先校验 ZIP/成员哈希）；将 #871 固定头 `72b3a5db735842fda9ac050935609de9c435300e` 的 `sources/history-expansion/research/2026-five-county-indigenous-workbook-glyph-reconciliation/reconciliation.ndjson` 保存为 `pr871.ndjson`；将 main `5959ce39ca53ea94c473b98d9382da913179f27e` 的 `assets/history-2026.json` 保存为 `base/history-2026.json`。用 Python + xlrd 重放：
```sh
python verify-excluded.py rechecked.json.gz
cmp excluded-recheck.json.gz rechecked.json.gz
```
高雄原表主证与台湾选举资料候选票核对范围必须分清。政大同口径资料本批未核，非确认无记录。
