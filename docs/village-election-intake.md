# 村里专项正式入库接口（2026-12-12）
来源：统一选举数据规范第5节。当前空登记不是资料缺失判定。历史研究文件、旧村里轮廓和画布新图资保留；不得直接复制为当届正式数据。
- `catalogs` 按 nature、bucketId 记录独立核实的实际场次及票种范围清单：complete、scopeIds、evidence（url、locator）；县市届次 bucketId 为 JSON 序列 [regular,office,year,county]，补选为实际 by: 场次ID。未确认目录不关闭发现任务。
- `scopes` 每项使用唯一 id、nature、bucketId、year（显示届次）、pollingDate（实际日期）、office、electorate、contestId、county、district；一个范围限定同一县市和法定选区交集。独立完整村里名录 rosterComplete、rosterEvidence；villages 每项保存当届 id、townId、原名代码、validFrom、validTo（不含）、historyEvidence、contestEvidence；另存撤并、拆分、更名、代码和上级变化证据，geometry 记录 historical、asset、version、有效日期、evidence、validation（status、evidence）。comparability 记录 status、evidence。禁止现行画布资产冒充历史边界。
- optionIds 是该票种完整候选或政党ID，optionEvidence 为名录原件。units 逐原始统计单元记录 id、villageIds、method、evidence、review（reviewer、date、reason）、四项统计整数、votes（以 optionId 为键）、sourceReviews（四项字段名及 votes:选项ID 各一条，采用 election_source_review.cjs 的三源观测和裁定结构）。未知字段 null，保留原值；未核实不计正式覆盖。合并单元只保留实际合计。映射模式另存 mappingEvidence、precincts（逐所 id、成员 villageIds、evidence、mappingEvidence、四项统计及 votes）；无可靠对应不可分摊。
- parents 保存同一 scopeId 下逐乡镇及县市与选区交集的独立原表，level 为 town 或 county_contest_intersection、id、scopeId、evidence、四项统计、votes。只有该范围经证据证明恰好覆盖完整选区与全域时才能填写 fullContestAndAllScope、fullScopeEvidence 与独立 all 对账；跨范围汇总目前保持待核，不能将交集冒充全域。跨范围对账、实际几何验证及 UI 正式接入须随实际数据验收继续实现。
- audit 的范围发现统计与核心数据分离；当前任务库内 villageAudit、villageTasks 分区独立统计。不得将脚本可读、研究已提交、算术闭合当作完整历史地理证据。
