# 1992 立法机构民代核心完整专项续查（2026-12-08）

基准 main 0de730cd9ac86d96aa007bf6c6303fb2562ea0aa。县市矩阵 23/25 核心完整；金门部分缺失、连江冲突；全部地区汇总另有少数民族统计差额。

## 可立即复现的修补
`reports/legislative-original-register-verification-20261202.json` 连江记录 complete=true，2/2候选人、1/1选区、无姓名、票数或当选标记差异；eligible=false 仅因 sourceConflict=true。名录维度与分乡票表冲突应独立记录，不得将名录未核实误报为缺口，也不得取消冲突。政大原始查询 https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J9AA%3AI8888888888iii%28%28 。运行：

```sh
python scripts/repair_1992_lienchiang_roster_evidence.py --check
python scripts/repair_1992_lienchiang_roster_evidence.py
git diff -- reports/coverage-evidence-v2.json
```

本轮以实际 JSON 和核验报告进行 JS 同构补丁检查，确认仅改目标条目，其他记录不变。5.8 MB 完整文件通过连接器写入失败（h2 protocol error），读回 SHA 仍为 e1aa39fded038c4474744da0e10998fc0b297c35。因此脚本待在仓库环境执行，未宣称生产证据写入或全套测试通过。

## 仍须取得原件
- 金门：区域候选人三人县级票数 10926、9048、557 已有；《金门县志》https://cabkc.kinmen.gov.tw/uploads/files/202304/ddcac480-e969-4887-89bb-91898049b65e.pdf#page=121 可作县级参考，不提供分乡票；该处投票日期记载与12月19日正式投票日期不一致，勿据其更改日期。金门日报旧档 https://archive.kmdn.gov.tw/search.aspx 未成功访问；查1992-12-20、21刊载开票表。
- 连江：县级曹原彰1159、曹尔忠1648，原报分乡合计1192、1615；塘岐/后沃的171、138互换恰闭合但不是正式勘误。保留冲突。混合选举人数3742与区域3739相差3人，不能分配给四乡。
- 政大台湾选举与民主化调查/地缘研究的 TPGIS 2.0 平台 https://tpgis2.nccu.edu.tw/ 曾人工整理1992纸本选举资料，是有价值的原表线索，入口本轮未成功打开，尚不能确认金马覆盖或转录任何数值。可向研究中心 https://tigcr.nccu.edu.tw/tw/ 请求当届金马分乡/投开票所资料。
- 原高雄市11区实投与无效票、马祖8个分票种乡镇选举人数、少数民族地方汇总残差仍保留任务。不得按比例拆票，不得以有效票反推实投与无效票。
- 正式161名当选公告与27区域选区法定名额的既有研究见 20261207-legislative-1992-original-notices.md 和 20261207-legislative-1992-first-regional-winners.md，不重复计为新增。

本轮不改变核心完整判定、生产票表或全站审计口径。完整度不能由92%写成100%。
