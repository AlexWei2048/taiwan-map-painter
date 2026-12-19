# 新北淡水：2026-07-01 旧新里邻的70条原件关系

- 任务 `ntpc-tamsui-2026-07-01-borough-neighborhood-realignment-crosswalk`，补主库已有 `ntpc-2026-07-01-borough-reorganization` 的邻级证据，不重交新增里清单或五股 #834。
- 原件：[淡水户政所生效公告](https://www.tamsui.ris.ca.ntpc.gov.tw/Site/ActivitySidelightDetial/32448?wnd_id=120)附[正式 ODS](https://www.tamsui.ris.ca.ntpc.gov.tw/Content/Upload/file/20260630/6391840525713108482029494.ods)。逐一验证24,016条原表序号，只保存按旧里邻→新里邻聚合的70条关系与精确数据行区间。不导出任何门牌或住户资料，原表不镜像。与[先前核定总量](https://www.tamsui.ris.ca.ntpc.gov.tw/Site/ActivitySidelightDetial/32090?wnd_id=120)区分：计划表的户数不是生效清册条数，不互相填补。
- 15个旧邻有多个去向，7个新邻有多个来源；新崁21邻、新市23邻在清册均有出现。正式清册写明部分崁顶第3邻改至新春第13邻，另有沙仑第1邻部分改至油车第8邻。保留为原表局部范围，不把整邻视为迁出。
- 对照2024与2026项目分片：淡水42→44里，新增新崁、新市。列出的相关村里均不据同名或序号转换历史选票。此证据不提供完整地块几何、所有居民映射或精确投票日边界，不转配历史票。
- 复现：`bash fetch-inputs.sh && python verify-tamsui.py`（Python + lxml），逐文件比对 `results-tamsui/`。不改生产数据、审计、地图或网站。
