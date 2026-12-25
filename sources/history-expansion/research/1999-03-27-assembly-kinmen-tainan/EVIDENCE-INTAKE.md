# 金门补选妇保名额：单项候选
固定 `2c396d394eab4ea375094b10cec26cb37dc7d641` 与实际公开的来源暂存文件逐字节一致。1997-07-21 总统府第6167号公报第1条第二项，县级区域代表第一席妇保从5个法定席位起算。中选会第254次会议PDF5–6／印15–16页，明确金门整个县级组原应选2席；第257次PDF第3页只确认此补选1席与两人得票。故候选值为0，制度推导，不从一席补选或男性获胜推断；宜兰、台南分区不套本案。正式暂存同场未有此键，提交按日期县区匹配、预期键缺失的单项候选，不改总票、统计、地图或发布。

五件历史PDF实际重取同旧指纹。李沃士2009当选名录直接印男；当前1999暂存该值已经由#562承接，不重复补值，也不拿2009推荐党当1999推荐。李炷烽因当选第四届立委、就职并辞代表职导致本次缺额；镇志“递补”的说法保留作异文。1999金门分乡及选举/实投/无效票无新增原表；两名候选票和14,017不升级成独立有效票表。

共享复现脚本：使用本PR evidence.json 置于 174/、#173 evidence.json 和 town-candidate-votes.csv 置于173/；按这两份证据URL下载脚本命名的PDF（cec257.pdf 是 #173 centralApproval；yilan.pdf 是 countyRegister）。规则 HTML 用 https://www.president.gov.tw/Page/294/34079 ；正式及实际 Pages 同一来源暂存分别存为 national-assembly-by-elections-staging.json 与 live-as.json；正式2005档为 history-national-assembly-2005.json。执行 python verify-1999-replay.py 路径。