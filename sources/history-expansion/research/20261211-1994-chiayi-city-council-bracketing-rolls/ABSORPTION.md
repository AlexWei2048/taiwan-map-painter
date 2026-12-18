# #638 正式吸收回执：1994年嘉义市议员

固定研究头 `13c3cb2483a4838583963f48540c67d19e46d013`、主线 `ffebfdbc38eeef2a9b026649cc6994aa2fa7c8cf`。逐一复核候选号、原名、正式来源、任务键：东区9项、西区6项非现任已经正式吸收，主库与 Pages 分片字节相同，两区候选票和 56,965／61,029 未变。仅东区5号「馮日舒／馮百舒」仍为空，不更名，不重导。

独立再次下载[台湾文献馆议事档案](https://cycc.digital.th.gov.tw/query.php?act=opendata)卷021z-03-08的原件印页557–559、599–601，六张实取真JPEG与原证SHA-256均相合。这补实先前验收未能重取的六张扫描，不增新数据。目录XLSX的[下载入口](https://cycc.digital.th.gov.tw/application.php?act=meta_download&target=021z-03-08)本次返回SYSTEM ERROR HTML：回执保存实际返回指纹，未替换研究原目录指纹，不能说原验证器全项通过。两期均为同一议会不同日期的完整名册，不是两个独立机构，也不是投票日任免簿。剩余身份只等待当届第一区公报、登记或签章原件，不用已有第三届名录推定。

复现：从固定 research 头保存 `evidence.json` 为 `e638.json`，以其文件名获取六张扫描、将目录入口响应保存为 `03-08.meta`；从固定 main 下载 `assets/history-local-1994-council.json` 和 `sources/backfill-research-ledger.json`，另取同名 Pages 数据分片加 `live-` 前缀。运行 `python verify-chiayi-absorption.py <目录> ffebfdbc38eeef2a9b026649cc6994aa2fa7c8cf`。目录恢复时应改用原验证器读取真实 XLSX，避免将本次错误页指纹当作档案值。已上线的15项不再列候选；此 PR 仅保留一条待裁定记录。
