# 1992 立法机构民代核心完整专项续查（2026-12-08）

基准 main 0de730cd9ac86d96aa007bf6c6303fb2562ea0aa。县市矩阵 23/25 核心完整；金门部分缺失、连江冲突；全部地区汇总另有少数民族统计差额。

## 可立即复现的修补
`reports/legislative-original-register-verification-20261202.json` 连江记录 complete=true，2/2候选人、1/1选区、无姓名、票数或当选标记差异；eligible=false 仅因 sourceConflict=true。名录维度与分乡票表冲突应独立记录，不得将名录未核实误报为缺口，也不得取消冲突。政大原始查询 https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J9AA%3AI8888888888iii%28%28 。运行：

```sh
node --test tests/history-legislative-original-registers.test.cjs
node scripts/import_legislative_original_rosters.cjs
git diff -- reports/coverage-evidence-v2.json
```

本轮以实际 JSON 和核验报告进行 JS 同构补丁检查，确认仅改目标条目，其他记录不变。5.8 MB 完整文件通过连接器写入失败（h2 protocol error），读回 SHA 仍为 e1aa39fded038c4474744da0e10998fc0b297c35。因此导入器待在仓库环境执行，未宣称生产证据写入或全套测试通过。

## 仍须取得原件
- 金门：区域候选人三人县级票数 10926、9048、557 已有；《金门县志》https://cabkc.kinmen.gov.tw/uploads/files/202304/ddcac480-e969-4887-89bb-91898049b65e.pdf#page=121 可作县级参考，不提供分乡票；该处投票日期记载与12月19日正式投票日期不一致，勿据其更改日期。金门日报旧档 https://archive.kmdn.gov.tw/search.aspx 未成功访问；查1992-12-20、21刊载开票表。
- 连江：县级曹原彰1159、曹尔忠1648，原报分乡合计1192、1615；塘岐/后沃的171、138互换恰闭合但不是正式勘误。保留冲突。混合选举人数3742与区域3739相差3人，不能分配给四乡。
- 政大台湾选举与民主化调查/地缘研究的 TPGIS 2.0 平台 https://tpgis2.nccu.edu.tw/ 曾人工整理1992纸本选举资料，是有价值的原表线索，入口本轮未成功打开，尚不能确认金马覆盖或转录任何数值。可向研究中心 https://tigcr.nccu.edu.tw/tw/ 请求当届金马分乡/投开票所资料。
- 原高雄市11区实投与无效票、马祖8个分票种乡镇选举人数、少数民族地方汇总残差仍保留任务。不得按比例拆票，不得以有效票反推实投与无效票。
- 正式161名当选公告与27区域选区法定名额的既有研究见 20261207-legislative-1992-original-notices.md 和 20261207-legislative-1992-first-regional-winners.md，不重复计为新增。

本轮不改变核心完整判定、生产票表或全站审计口径。完整度不能由92%写成100%。

## 同日接续：自动入库和原始档案定位

已修改现有 scripts/import_legislative_original_rosters.cjs：只有 1992 连江县且原有冲突说明精确等于已知分乡票表冲突时，允许已逐人完全匹配的县级名录进入证据库；保留 sourceConflict、conflictNote、knownGap，其他年份/县市/名录冲突不放宽。新增单元测试。现有主分支完整度刷新工作流会重跑该导入器。先前独立 Python 脚本已由现有导入器替代并移除，避免重复入库。

新增资料定位（均非已取得票表）：
- 连江县选举委员会：《二屆立委選務繳出漂亮成績單》，《今日馬祖》第55期（1992年12月），印页14–19，https://twlld.nmth.gov.tw/literal-detail/304/8/1 。另有《二屆立委選舉圓滿成功》，同刊印页9–13，https://twlld.nmth.gov.tw/literal-detail/304/7/1 。索引可见，但全文入口本轮无法打开；优先调阅前者，可能包含选务分乡统计，尚未证实。
- 金门县113年度总决算审核报告，印页乙-75（PDF第139页索引）：旧报纸影像已扫描，但未全部建立索引及在线查阅系统。来源 https://ws.kinmen.gov.tw/Download.ashx?icon=..pdf&n=MTEz5bm05bqm6YeR6ZaA57ij57i95rG6566X5pqo6ZmE5bGs5Zau5L2N5rG6566X5Y%2BK57ac6KiI6KGo5a%2Bp5qC45aCx5ZGKLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvMzExL3JlbGZpbGUvMTE5NTkvNzgyODcyLzliNmM1ZGE2LWM1NTYtNDQ3Ny05ZDUxLWE2MjJkNmYyYTg4Yi5wZGY%3D#page=139 。PDF文本可读，截图请求失败。并非1992年选举原表，不能据此补票；建议索取1992-12-20至21日的扫描件。
- 1992至2008年无效票的乡镇研究（https://jestw.nccu.edu.tw/uploads/paper/tw/%E5%BB%A2%E7%A5%A8%E7%82%BA%E4%BD%95%E7%99%BC%E7%94%9F%EF%BC%9F%E5%85%BC%E8%AB%96%E8%87%BA%E7%81%A3%E9%81%B8%E8%88%89%E7%84%A1%E6%95%88%E7%A5%A8%E4%B9%8B%E7%A9%BA%E9%96%93%E6%95%88%E6%87%89%EF%BC%8C1992-2008.pdf#page=15 ）说明样本含358乡镇，不含金马；可作为原高雄市统计资料的进一步追查线索，未取得原始数据集。

本轮新增票数0；不清除任何真实冲突。

## 第三轮：现有票表逐级诊断及原书馆藏定位

- 连江县文献中心书刊目录第328号，《第二屆立法委員選舉實錄》，索书号 573.3 8687 v.2：https://client.matsu.idv.tw/literature/literature-5-2.php 。另在 Google Books 核到1994年中选会出版的1067页数字化版本（仅片段可见），ISBN 9570035064 / 9789570035063，https://books.google.com/books?id=aeXmnMrIP-kC 。这两处是可索取的实物/数字化原书定位，不代表已经取得内部金马票表。优先调阅分乡或投开票所统计、少数民族四项统计及高雄市分区统计页。
- 实际读取 assets/history-legislative-1992-local.json 并重新逐乡加总：平地23个县市的现有乡级四项统计均与存储县级值闭合；山地24个县市中23个闭合，连江仅缺四乡登记人数（三名县级山地选举人无法唯一分配）。此为算术诊断，不是独立原表认证。差额仍为平地[7,33,0,33]，山地[27,15,0,15]（选举人数、实投、有效、无效）。
- 原高雄市现存平地、山地11区的无效票全部为0，分别有效票877、267；与区域民代11区原始实投和无效票缺失同属值得优先追源的地区。该模式只是异常线索，不能把少数民族全国差额归给高雄市；政大相应原始查询本轮无法直接打开。保留现值，待独立原件核验。
- 金门日报2004-12-12回顾翁明志1992年557票，与现库同值，仅是已有县级票数的旁证，不新增票格：https://kmfinance.kinmen.gov.tw/news.aspx?Create=1&PageSize=999&n=55FDE4EAE7CDA1E6&page=447&sms=4FEFD09995C4BB81 。
- PR上一提交17ec936的 calculation/regression tests、data-audit、performance、Firefox/WebKit 均通过；浏览器 ^O 失败，日志显示溪州2008已收录三行（第三人为未认证参选线索），旧断言仍要求两行。确认该测试文件与 main 同SHA，main数据第三行江淑芬票数和当选均为null，因此仅修订浏览器断言以维持三行且两行无票数的正确显示，不改任何选举数据。新提交尚须重新验收，不宣称已上线。

本轮新增正式票数0，保留金马及全区冲突状态。
