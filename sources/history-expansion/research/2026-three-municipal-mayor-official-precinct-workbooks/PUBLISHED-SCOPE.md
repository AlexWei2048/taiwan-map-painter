# 五市市长发布范围复验（只归档，不重导）
固定研究 `6b381dcf1897e5ab4a163411275b1beb94b99140`；现行 main `a1045b2e2fdfc67e080d4f26afc8848acc300b04`，原正式 #907 `43d2de0f4c3e6714f76fb08f20e9268967f8c26d`，线上核验 49208949290；当前两份正式载入文件与真实 Pages 完全一致。中选会全国 ZIP 五个县表 3-1 逐所对照，8,901所、36,335候选票格和35,604统计字段一致。唯一差异台北中山0929已按原网页裁定，重新取得的原页指纹相符，两处旧值与裁定值同时保留。旧 #817 三市4,950所、19,227票格和19,800统计字段直接比对六份旧 CSV 全同。
 
原范围33文件在现行 main 均无精确同blob（全树检查，涵盖原路径与同内容其他路径）。数据已经发布，建议后续仅选择 `current-uptake.json` 的9份源资料及本次三文件作证据归档；不是另备票表入库，不关闭合法映射、历史几何、三源独立性等任务。请主 Chat 复核归档策略后按数据范围结案。

复验：新临时目录，`cand/`放固定旧研究头的五市回执及原六份CSV；`main/`放正式的 assets/village-precincts/2026-mayor-five-city-{regional,intake}.json；`live/`放 Pages 同路径取得的两文件；根放 https://vote.cec.gov.tw/home/assets/all.zip 及现行官方 https://vote.cec.gov.tw/2026-local/zh-TW/TC/63000000400000929.html （存为0929.html）；用 Python、xlrd、lxml 运行 `python verify-published.py <输入目录>`。脚本只读，不接触正式文件写入。归档路径全部位于旧研究或当前研究头，不混入 #873/#777 的待正式批。
