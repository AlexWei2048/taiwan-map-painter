# 2026 新北市议员：逐里及合并报告单元开票资料

- 研究范围 `research:village:regular:2026:新北市:council`，2026-11-28 定期议员选举。开始及提交前 main 为 `d171abc65ddc3a3fe0cb1d971a6dc190b9a6c110`。不重复 #673 的市长票、既有 13 选区和分区正式汇总，也不改 #667 的独立审计。
- [新北市选委会县表4-2第40–282页](https://web.cec.gov.tw/api/file/42a69eb4-8ea0-45c1-a0d3-46a7738b7747.pdf#page=40)直接提取 3,160 条原始统计单元，24,202 个候选人得票和 12,640 项核心统计。区域 11 选区合计 1,039 里；平地第12选区 1,050 条（27 条跨里）、山地第13选区 1,071 条（45 条跨里）。不同票种的行不是可相加的地理分母。
- 72 条跨里单元原样保留。比如原件第145–148页的三重区「中山里、大園里」跨页续名，共11张有效票；不能分别加给两里。同一里如果另有单列，单列也不冒充该里全部票。证据字段用 `reporting_unit_type` 区分，不补零、不分摊。未验证历史或现行边界、不提交投开票所映射。
- 同一报告单元的候选人列按选区及号次对齐，候选人票合计、有效无效与实投等逐行验证；所有里与合并单元加回原印区级小计，13 个选区及各分区的候选人票、四项统计同现库一致。两份印表均为同一选务体系，内部对账不算独立三源核验。
- 保存 [原件指纹及逐区索引](../../sources/history-expansion/research/2026-new-taipei-council-villages/evidence.json)、[复算脚本](../../sources/history-expansion/research/2026-new-taipei-council-villages/verify.py)与 `rows-01.csv` 至 `rows-11.csv`。运行 `python sources/history-expansion/research/2026-new-taipei-council-villages/verify.py villages.pdf assets/history-2026.json sources/history-council-town-profiles-2026-new-taipei.json sources/history-expansion/research/2026-new-taipei-council-villages sources/history-expansion/research/2026-new-taipei-council-villages/evidence.json --check`。下一批可另验适用的原住民区长票或研究所别与合并范围，避免将市长、议员已提交数据当新增。
