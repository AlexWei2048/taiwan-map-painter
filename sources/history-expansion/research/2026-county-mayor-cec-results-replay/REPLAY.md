# 2026 年县市长范围来源核验（2026-12-27）
独立获取的 4 个 CEC 数据库 XLSX，44 个直接原始 TC/SC HTML、12 月 4 日正式公告与高雄县表 8-1（原图影像复核页1）按县、号次、姓名、正式推荐、性别、现任、得票、得票率、当选、四项统计逐键对账。原始 22 县市81位中，只对无重计差异的20县市73人及80项县级统计认证来源。云林、花莲仍按后正式重行审定规则，不能将数据库仍显示的初开数据覆盖正式值，不推导缺失投票人数及下级数据。地理和边界核验独立，不改变全台 provisional。
原档：
- candidate-results-20261227.xlsx（县市长16县市58位）
- county-profiles-20261227.xlsx（16县市）
- metro-candidate-results-20261227.xlsx（六都23位）
- metro-profiles-20261227.xlsx（六都）
- initial-tc-sc-20261227.zip（44 个 CEC 原始 HTML）
- 正式公告及高雄旧县表原件链接、SHA-256、页码见 evidence.json。
复放时，在隔离目录将四 XLSX 分别复制为 mayor.xlsx, mayor-profiles-counties.xlsx, metro.xlsx, metro-profiles.xlsx，解压 HTML；获取同一固定版本 assets/history-2026.json 为 history-2026.json；按 evidence.json URL 获取 winner.pdf、kaohsiung-old-table8.pdf，核对SHA，使用 pdftotext -layout -f 1 -l 2 winner.pdf winners.txt，再运行 python verify.py；高雄县表为扫描件，人工复核原图第1页，不以 OCR 无文本为无数据。输出 all-mayor-proof.json 和原档 zip；网站生产 loader 仅比较有效 snapshot，不改数据。NCCU 和 TaiwanVotes 本轮未检出可复核的对应2026逐人原表，不能据此标无记录。
