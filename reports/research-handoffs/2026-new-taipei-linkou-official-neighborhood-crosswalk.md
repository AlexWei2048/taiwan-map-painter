# 新北林口：2026-07-01 旧新里邻的155条原件关系

- 任务 `ntpc-linkou-2026-07-01-borough-neighborhood-realignment-crosswalk`。补主库已有 `ntpc-2026-07-01-borough-reorganization` 的邻级证据，不重提原有7里清单，不与五股 #834 或淡水原表重复。
- 原件：[新北区公所转知的正式公告附件](https://www.bali.ntpc.gov.tw/home.jsp?act=be4f48068b2b0031&dataserno=6a2f4065aa96e33ce8aa35819f21e4d9&id=21109602ff92db93)所附六张林口辖邻调整明细，以及[市府邻编组正式公告](https://web.law.ntpc.gov.tw/Scripts/FLAWDOC03.aspx?ecase=%E6%96%B0%E5%8C%97%E5%BA%9C%E6%B0%91%E8%A1%8C&ecode=D00200&eno=1151053490&rtype=E)（新北府民行字第1151053490号）。采用生效后的正式附件，不据原计划草案推断。
- 六份表13页共155条不同旧邻→新邻关系，涵盖旧88邻和新126邻。43个旧邻有多个去向，26个新邻有多个旧来源。新表目的邻数与市府核定一致：南势16、力行25、新林23、湖南22、头湖13、文湖27。只保留行政标签和页／表列锚点，不导出门牌、姓名或住户原表。
- 2024与2026正式选举分片中的林口17→21里；新设4里与公告一致，南势、湖南同名但范围不同。`linkou-observed-neighborhood-crosswalk.json`只证列明范围，不把整个旧邻当成同一新邻，不转配历史选票、不宣称确认准确当届几何。主项目可用`election-comparability-evidence.json`标注这些村里不直接跨年比较。
- 复现：`bash fetch-inputs.sh && python verify-linkou.py`（Python + pdfplumber，依 PDF 明确合并单元恢复行锚点，不跨页猜测）。对照 `results-linkou/`。不改生产数据、审计、地图或网站。
