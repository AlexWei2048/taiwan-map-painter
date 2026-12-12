# 村里选举地图与观察（首批，2026-12-12）

在岛屿图鉴或岛屿观测的“地图层级”选择“村里”，再选择县市、乡镇市区、村里或原始合并单元。村里是统计层级，未新增村里长选举类别。

## 首批实际范围

- 2016、2020、2024 年台湾地区领导人选举。
- 2024 年立法机构区域民代、不分区政党票、平地及山地少数民族民代。
- 各组均覆盖22县市，保留金门、马祖、澎湖原始单元。精确数量以 [村里审计](../reports/village-completeness.md) 为准。
- 2026、2022、2018、2014地方选举及更早适用类别本批尚未入库，选择后明确显示不可用，不回退为另一年份的村里结果。原有上级结果继续使用各自数据。

“结果地图”支持政党合计与候选人分别比较、得票率、得票数、投票率、有效率、悬停、点击详情、键盘操作、缩放、拖动、复位和SVG/PNG导出。“候选人票表”分页查询原始票格，可导出当前筛选范围CSV。“村里统计”按有效单村里统计政党领先数量与比例；合并单元另列，不称为席次。历届对比仅保留曾超过1%的政党；当前没有已核实的跨年边界同一性，故只绘制独立点，全部断开，不生成连续趋势线。

## 数据与证据

`scripts/build_village_elections.py` 读取中选会CSV原始格式的公开档案镜像 `kiang/db.cec.gov.tw`，保留原文件压缩副本、下载地址及SHA-256。仅采用 `elprof`、`elctks` 的明确村里小计（站号0000或旧版0）；完全不按投票所地址、名称或距离分票。原始名录的合并名称及代码原样保留。姓名、政党、正式当选与既有候选资料连接；正式当选从全选区核验，村里排名不赋予当选身份。

每单元核验候选票和＝有效票、有效＋无效＝投票数、投票数≤选举人数。逐乡镇及县市核对四项统计；逐选区/全域核对既有正式候选票表。源文件格式、空结果或任一闭合失败时停止该组构建，禁止补零发布。2024和2020、2016领导人村里票格与TaiwanVotes逐格交叉核查，原始异字保留并另存规范化依据。两套分发可同出中选会，不能据此宣称已完成三源独立核验。政大逐村资料仍待查；未查、失败、无记录分别记录。

## 边界与跨年关系

现有官方村里界版本2026-11-26只作为明确标注的**参考边界**，不会升级为当届准确边界。仅唯一匹配县市、乡镇、村名的原始单村里绘图；匹配只是参考定位，不证明历史同一性。多个选区出现同一村名时整村不填色。合并统计单元不拆分或重复填入各成员村里。未匹配者保留票表；地图匹配不能抬高历史边界完整度。

`assets/village-geography.json` 将参考图资、当届版本、核实关系分开管理：`versions` 预留 original / reconstructed / reference / missing，`relations` 记录带证据、日期及审查状态的 unchanged / rename / verified_common_area。相同名称或代码不足以连接趋势。本批没有填入未经核实的历史关系。政府开放资料集130549提供2017年以来历史图资；112年档案下载入口本轮503，保留失败记录，不能视为没有历史地图。

## 文件与复现

```bash
python -m pip install requests opencc-python-reimplemented
python scripts/build_village_elections.py --year 2024 --ballots president regional party plains mountain
python scripts/build_village_elections.py --year 2020 --ballots president
python scripts/build_village_elections.py --year 2016 --ballots president
python scripts/crosscheck_village_taiwanvotes.py
node scripts/audit_village_elections.cjs
node --test tests/village-election-core.test.cjs
```

加 `--refresh` 才重新下载；默认读取已归档原件。每组成功即保存清单，其他组失败不发布失败内容。修订源数据必须审查差异，不能直接替换已裁定值。UI按年/类别/票种/县市加载，村里候选行不进入旧历史快照；数据缓存最多6个县市分片，参考几何缓存最多5片。上级地图访问不下载这些新票表和几何。

- 数据：`assets/village-elections/manifest.json`、各县市分片；候选人传记保留`candidacyRef`，不重复人工维护。
- 原件与认领：`sources/villages/`；同源分发与独立核验状态分别保留。
- 审计：`reports/village-completeness.json`，可定位年→类别/票种→县市→乡镇→原始单元→具体问题。未知分母为null，不计算100%。
- 队列：`reports/village-backfill-queue.json`，与上级定期/补选任务分离，沿用稳定村里任务ID。
- 前端：`history-village-core.js`、`history-villages.js/css`；旧县市/乡镇模块保持原有计算规则。

后续顺序：补2026及2022地方票表→取得当届历史图资与调整公告→核查三源独立性和当届统计单元→建立可审查的区划对应关系→再扩展2018/2014及早期定期、补选。未取得资料的日期、届次、编码映射、边界、跨年可比性继续待核，不以现行村里数充当历史分母。
