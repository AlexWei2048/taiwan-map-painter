# Taiwan map workbench progress

## 2026-12-14 宜兰苗栗逐所档案与证据归档统一发布准备
#936 已上线（a84d19e5；release-ready 49265738947、compare-visuals 49265739014、verify-live 49267322885；12/12公开文件精确匹配、22县市浏览器零异常），新增63,681逐所票格、8,184所×票种记录、32,736四项字段；#934/#935候选已结案。

宜兰、苗栗固定#713/#719/#720/#731/#735/#738原表提取，#938独立复放49268022342通过（artifact16741572044）；#939隔离导入49268621502与固定blob49269114097通过（stage artifact16741572898）。两县21区、514既有区域村里闭合，新增11,402逐所票格（宜兰4,120、苗栗7,282）、2,832所×票种记录、11,328四项统计字段；原243,432格逐条不变，十县市累计254,834格/43,040记录。78条原表续行保留，台中第4区1,440格继续隔离。少数民族原印范围不拆、不新增村里票或映射、准确边界不变；村里离线审计0异常。#937兼容归档9份研究补充证据及1份复核记录，仅档案不计数据增量。政大/TaiwanVotes同粒度独立核验仍待。须通过正式CI及线上核验后计上线。

## 2026-12-14 新北 #934/#935 逐所档案统一发布准备
#933 屏东已上线（081665fe，release-ready49263254822、compare-visuals49263254814、verify-live49264777552，12/12公开文件及22县市浏览器零异常），真实新增11,462逐所票格/2,220所×票种记录，候选#931/#932已结案。新北复用#675/#677/#678固定研究转录，#934独立官方XLS逐所复放49264579082、artifact16739736505成功；#935按最新main隔离导入49265058337、artifact16740660545、blob49265410163成功。新北13区111人、2,728所×3票种，63,681候选票格、8,184所×票种记录、32,736四项统计字段，1,039既有区域村里闭合，22处字形差异保留原值，乌来7所按票种去重且特殊票种不分配村里。七县市原179,751格逐记录不变，八县市累计243,432格、40,208条；台中第4区1,440格/160所继续隔离。村里15集88,843单元、544,951票格、4,330任务不变，离线审计0异常；未独立重取原PDF，政大/TaiwanVotes同粒度待核，未新增村里票、法定映射或当届准确边界。排除一次性候选workflow；待全量正式CI、合并及线上核验后计增量。


## 2026-12-14 屏东 #931/#932 逐所档案统一发布准备
#930 已线上核验（24d69201，run 49262651166，7/7公开文件及浏览器无异常），上一批档案不计票数增量。固定 #681 转录、#931 官方XLS独立复放（49261131030，artifact 16738630260），#932 隔离生成和独立审计（49262471423，artifact 16739405388）。屏东16区87人、740实体所×3票种，新增候选逐所票格11,462及所×票种记录2,220（四项统计8,880字段），原六县市168,289格逐记录不变，七县市累计179,751格、32,024条；区域443个既有村里对账，19处原印造字双存，64组合报不拆；台中第4区1,440格仍隔离。村里15集88,843单元、544,951票格、4,330任务及准确边界均不变，离线审计0异常。原PDF未独立重取，本轮以固定转录与官方XLS对照，其他主要来源同粒度待核。正式分支只接入验收产物及适配脚本，排除一次性候选工作流；须完成release-ready、compare-visuals、合并及线上核验后计上线增量。


## 2026-12-14 #924 共享零席妇保组统一发布准备

#923 已正式合并 87abf89d08ac0bba36cbe8f391cce70b84b8e581，release-ready 49237584485、compare-visuals 49237584574、线上49239346556成功（17/17精确公开文件及真实浏览器）。本批固定#924 6892e4781ec836921d9745d2620c95a872faa651、#158 6b4d974477d5faa391145dba25da7be9d887875f；原件第4–6页与正式公告索引独立复核，五成员原缺三键，拟恢复台中16/17和高雄13–15两组零席共享关系。精确导入器核查旧值、公告、全部447场/221议员区/919席、35共享成员与10组，维护历史快照和逐所档案校验值，保留原入库指纹。同步#923线上回执。待生成器、正式CI、合并及线上核验，不提前计入增量；无新增票数、席次、地图或法定映射。

## 2026-12-14 #922 桃园彰化8组原印口径差异统一发布准备

基线78c81dac032e9ca11d89b8e4930c516eb1d23344；固定#922 dd14e3dc6d402b07b17ac53b92abfe351720b0d9，专项run49236917322，artifact16727526574，6/6通过；村里15集88843单元544951票格4330任务零错误。原印分片8组32统计字段（彰化6组、桃园2组），25条新接受组的所别控制、26条新旧范围证据，旧held档案、旧统计、候选票及法定映射完整保留；不新增逐所票、村里票或准确边界。原印统计总数2809组11236字段，仍有苗栗1组重叠及此前其他隔离项。补齐#916/#918/#921已上线台账回执。唯一正式release准备，排除一次性专项workflow；正式CI、合并和线上核验之前不计新增线上数据。

## 2026-12-14 #919/#920 多选区原印统计统一发布准备

#918 已正式合并 ad1ac57caa3a9877a40de9879db285865a65a863，线上49232450549 20/20精确文件及真实浏览器通过。#919独立复验49231135372、artifact16724819141，#920独立复验49231759089、artifact16724189339；固定stage 1160fccea999e8b21975b96230738290d3468bb6，run49232594042两job成功，32/32专项和村里审计零错误。新增946原印组3784统计字段、8分片、1922相关所×票种、127明确零、21合报，19选区3320原表审计控制不计新增逐所票；不改旧票、法定映射、准确边界。新旧main树比对无差异，正式整合直接以ad1ac57为父提交、排除一次性stage workflow。保留南投旧隔离、#811 23组、宜兰193旧统计、3差异及32单边。全量正式CI与线上核验之前不计上线新增。

## 2026-12-14 #917 嘉义、苗栗、新竹市、基隆原印统计正式发布准备

#916 已合并 0d95edd83047a4998d5fd401f8c6cf4339037c4e、线上18/18及浏览器性能核验通过。固定 #917 独立复验 49228971863、artifact16724178295，候选stage 0008d436bf8a8ac40cbb300b75e0120b202c97b9、run49230037557两job成功。370原印组/1480四项统计、490候选相关所×票种、264明确零组、19合报；2850原表控制记录仅用于审计，不计逐所票新增。保留苗栗1组标签碰撞与既有正式映射、旧八分片和全部既有冲突。专项30/30，村里15集/88843单元/544951票格/4330任务/0错误。正式分支排除一次性stage workflow，统一审计准备后全量正式CI及线上核验，未上线不计新增。

## 2026-12-14 高雄原印统计与福山区划统一发布准备

#913 已合并 5959ce39ca53ea94c473b98d9382da913179f27e，线上 49212938457 18/18 公共文件精确匹配，真实浏览器及性能通过，896组原印统计（489无旧部分值、407同值）正式上线；#912附回执结案。以相同树为基线接入 #914 固定 stage 2862ea4fad4bab78b799bab9b5af5adc19abaac8（589组/2356统计，190无旧值、399同值，221排除组保留）与 #915 固定 6c1482688c1ab05cb2b4b22a7056ee56c3d5ded3（2份PDF指纹、4个正式村里代码、9条既有记录独立复验 run49211363678成功），新增1项福山分里事件，禁止旧票分配、精准边界认定。归档#889固定原研究JSON，更新加载版本；仅本唯一release分支运行现有统一审计准备，完成后启动全量正式CI。未发布的本批不计线上新增。


## 2026-12-14 #907 离岛标题修复及澎湖研究归档

5b9062d1 全量回归49205307035仅村里离岛测试第24项失败：金门真实图形底边470.56px，标题顶边463.05px，存在重叠；视觉49205307030通过。根因为框底最少预留12坐标单位，但标题定位使用固定23单位条带。现改为实际最南端以下至少23单位，真实图形底边+3至框底-3定位并按实际字形测量适配；不移动任何岛屿，不改原浏览器严格断言。固定#911 fff34398的19份原研究档案及1份验收回执与在验release零路径重叠，一并接入；46项澎湖既有数据不计新增，原图未重新取得。须以新head完整检查及线上验证为准。

## 2026-12-14 统一发布 #907：数据批次与研究补档

旧head 586ad7e 的 release-ready 仅剩浏览器旧标题断言失败（run 49204208778，地图视觉49204208791成功），修正同一断言至已统一的地图外观；不删行为测试。原 #910 隔离验收的 58,563 逐所候选票格、12,162 所×票种记录与 #907 界面路径不重叠，逐文件采用固定已核验产物，不重复计量村里数据。#636/#637/#638/#620/#624 的五份证据 JSON 与 main 逐blob一致，本批恢复10个缺失交接/复验文件；脚本仅归档、不执行旧基线断言。#638 当前15项现任字段及任务逐键一致，馮日舒身份未决；#620 保留原刊错值171/138和更正138/171，分所原表仍待核；#624 仍为不完整候选表；#636/#637 保留原裁定和未决字段。#627 发现旧候选#650已准备的林民政性别尚未进入main；按原已审阅2005公报转录及独立身份旁证，逐键恢复 null→男，重建源档、运行镜像、台账和窄范围验证器及测试，四项统计15181/9709/9582/127和其他未知字段不动，tickets仍pending。本轮重新定位官方公报但截图失败，不声称复验原图/字节。正式数据增量仅在完整CI、合并、部署和线上核验后计算；研究PR不得提前关闭。

## 2026-12-14 逐所数据批量验收候选 #910

#905 高雄逐所档案已合并 main 45cc1b82 且线上 12/12 公共文件匹配（49197899409），旧台账状态已核实待随批修正。#908 彰化议员及 #909 五市市长独立复放通过，#910 隔离集成 run 49201366165 成功，artifact 16713030668：22,228+36,335=58,563 逐所票格，12,162 分票种所别记录，保留旧 146,061 格；9份数据/审计文件，村里专项零错误，任务库未变化。待唯一正式发布分支接入、完整 CI、Pages 及线上核验。不得将候选增量计为上线增量。

## 2026-12-13 发布机制迁移（独立 release/20261213-pipeline）

已核对 main 52dde79（#839 品牌标志已合并；Pages 尚待验证），#789 已正式合入；#863 原触发优化纳入更严格的 release 门槛设计。统一发布分支、研究路径检查、审计发布分支隔离、版本字节验证及准备流程已准备，待完整 CI 和线上核验。#800/#809/#840 等候选不得以旧审计覆盖 main。Main Release Protection 保持 Disabled，不提前开启自动合并。

## 2026-12-13 苗栗官方村里代码与测绘证据（PR #755 已合入）
 
PR #755 已合入 main（49e95d7）。归档 2026-11-26 NLSC 官方村里资料、277 个村里代码与参考地图 ID 的逐项交叉表，覆盖18个乡镇市。该批是行政区划及地图定位证据，不是选举票数补齐；未证明完整拓扑、未确立所有历史边界，故不提升准确历史边界状态，也不把 NLSC 代码冒充中选会原始选举代码。头份2026-03-01拆分依当届日期处理。

## 2026-12-13 2022乡镇市区长全届村里数据（PR #754 待合并）
 
在 #753 的正式数据分片基础上，复跑中选会原始格式公开档案 D1、D2，覆盖17县市204场（乡镇市长198、山地少数民族区长6）。正式生成3241个原始统计单元（3220单村里、8合并、13范围待核）、8432个候选人票格、12964项统计字段、5647条逐所对应。原表逐项校验27043项及上级1325项全部通过；两处候选人私用字型依据同届同区同号次、存留字、党籍、当选及票数裁定显示，保留源字。十份原档已归档。未提升准确历史边界。

生成提交26c09ce；PR #754 已从依赖分支改为以 main 为 base，差异仅包含2022乡镇市区长数据与对应审计。Actions 48998285413（网站回归）及48998285414（地图视觉）均通过；15数据集、75612单元、472049票格、0审计错误；16项村里核心测试通过。待合并后核验 Pages。复验 python scripts/build_village_2022_township.py；2022议员及2026其余县市继续待补。

## 2026-12-13 苗栗分票种与花莲县长历史村里数据（PR #753 已合入）
 
PR #753 已合入 main（a6e5e5b）。苗栗平地212单元/424票格，山地211单元/422票格，2014花莲县长177单元/1062票格，共600单元（529单村里、39合并、32范围待核）、1908票格、2400统计字段。929条逐所记录有明确村里或合并范围对应；另2条山地逐所记录因原表未印范围保留待核，不推定村里；385条无选举人数且无原表范围的逐所记录不计为村里。后龙0253/0258继续范围待核。尚无正式中选会村里代码及当届准确边界；#755 的 NLSC 参考代码另行保存，不冒充原始选举代码。

复跑 python scripts/build_village_miaoli_hualien.py、node scripts/audit_village_elections.cjs、node --test tests/village-election-core.test.cjs 均通过；合并前14数据集、72371原始单元、463617票格、0审计错误。2026其余县市、2022议员、2014花莲议员及历史区划继续独立推进。


## 2026-12-12 连江、金门设所公告与逐所票复核

#749 已合入 2e9515a，线上 42 份文件逐字节一致。#750 3ace061 的正式逐所层之上追加公告分层，研究父提交见 3f66b15。2024 年北竿桥仔村以公告原件第 2 页、投票当日报道、五种逐所表裁定为第 7 所，#666 第 6 所转录保留供追溯。2012 第 4 所保持不变。金门 #668 的 475 项选举人数与五种票完全一致。共增 113 个设所辖区，不增加票数，不重复计量 2024 投开票所关联。2012 连江只录公告，不计村里投票覆盖。

验证 python scripts/build_offshore_notices.py --check、村里审计、1396 项 Node 测试及浏览器专项。详见 reports/village-offshore-notices.json。下一步优先 2026 余下县市及山地、平地票，2022 议员和乡镇市区长，2014 花莲 #729 #730 及补选原件。继续区分辖邻公告、原始统计单元与当届准确边界。

## 2026-12-12 四届逐所票表与澎湖设所公告

#748 已合入 7679807，Pages 成功，线上 39 份文件一致。基线 #749 3e00f5d。data/2024-party-precincts 整合 #682、#683 原提交 34b959c，重跑澎湖 46 MB 选举实录转录，逐项核对 120 所 5 类票与 1405 个辖邻编号。望安 0105 设所和少数民族票的两个范围保持分离。澎湖已计入全台逐所数据，未重复累加。

正式逐所表覆盖 2016、2020、2024 领导人，2024 民代四票，2022 年 11 月县市长。新增 139239 条分票种所别记录、928169 个票格、556956 个统计字段，对应既有 62053 个统计单元。653774 项村里小计复核通过。嘉义市 12 月重行选举 193 所沿用既有记录。2024 政党票 22 县市与政大逐所核对、与 TaiwanVotes 123808 个村里票格一致。2024 平地山地单列 1420 行另有合并票，另 2 行设所辖区差异，不作完整村里填色。

复核脚本 python scripts/build_precinct_returns.py --check，Node 1395 项、Chromium 3 项、村里专项审计通过。待补 2026 其余县市、2022 地方议员与乡镇、历年分邻公告及历史向量。常规与补选队列独立，未提升历史边界状态。

## 2026-12-12 测绘异动与当届分票种定位

基线 #748 406bff9。整合 #690、#691 原提交 373ea49，复算六份原件。正式测绘索引 820 条，793 个 2024 领导人同名标签只用作回查。新增员山乡 2026-03-01 拆分法定关系，壮围和官田补原件。30 项乡镇任务的 98 个原表单元增加区划提醒。四组名称按村里代码表及当届所号交叉核对，恢复 12 条参考定位，未补当届准确边界。玛家乡三和村三种票保留数据不着色。待核向量、官方选举代码和跨年同一性。

Node 1393 项、2026 村里浏览器 4 项及独立审计通过。复验命令 python scripts/build_village_revisions.py --check。另已取得澎湖 2024 原始实录 #682、#683，进入分票种映射验收。0105 所名义东安村与两类少数民族票水垵村必须分存。

## 2026-12-12 新北与金门分票种正式入库

#747 已合入 98adffb，Pages 成功，线上 26 个 2026 分片和 7 个目录、界面与审计文件逐字节一致。后续 data/2026-ntp-kinmen 以其头提交为基线，证据 b7fd27f，正式数据 37afd1c。八份研究成果的原始提交和指纹见 sources/villages/2026-ntp-km-evidence.json，#746 为苗栗复核，未重复计量。

2026-11-28 新北议员三种票、乌来区长、金门议员和乡镇长 23 个选区或场次新增 3239 个原表单元，3033 个单村里、72 组合并、134 条另有合并票的单列行。新增 24813 个候选人票数、12956 个四项统计字段、8393 条所别关联。新北市长原有 1039 里另补 2728 条关联，无新增票数。分票种累计 11121 条新增关联。1301 项新增上级对账通过，4 份 TaiwanVotes 表共同范围一致。平地山地票仅按官方表 3、4 与上级核验，保留独立复核缺口。

已通过 Node 1391 项、Python 7+5+3 项、Chromium 28 项与专项审计。参考匹配新增 3027 条单村里，准确边界新增 0。下一批复核 #690、#691 的测绘清单、法定拆分与跨年风险。剩余县市长和区域议员各 12 县市，乡镇市区长 7，平地 16，山地 17。补选独立队列未改变。

## 2026-12-12 八县三类正式村里票表（集成分支 data/2026-village-bulk-1212）

基线 4d28fd2。40 份独立研究 PR 按原提交和文件指纹整合，详见 sources/villages/2026-regular-evidence.json。三批数据提交 ee7a216。2026-11-28 苗栗、云林、屏东、澎湖、宜兰、花莲、台东、连江 179 场或选区，新增县长 6059、乡镇市长 4399、区域议员 17080 个村里候选票格，四项统计 21276 个值。3035 所，共 9105 条按票种对应；每类 1766 个单村里、7 个合并统计单元，1764 个单村里参考匹配及7组整组显示。原上级票表与补选未改，准确边界增量 0。

已复跑三类原件提取或归档校验、TaiwanVotes 24 表逐格比较、3266 项上级检查。政大目录列至 2024。node scripts/audit_village_elections.cjs 零异常，Node 1391、Python 正式库 7 与村里 5+2、Chromium 村里 27 项通过。合并与 Pages 以 GitHub 实际检查为准。

下一步核对新北市表4区域议员，补其余县市与分票种所别。不得用普通选民辖区填六县十二项平地山地议员缺口。花莲泰昌里14邻重列、云林水林乡琼埔村与屏东玛家乡三和村参考图、政大交叉核验及当届边界待核。见 reports/village-2026-precincts.json 和 docs/village-elections.md。

## 2026-12-12 集中发布整合（待 CI）

在 #742 集中整合 #741 的导航排序、#661 的正式参选身份卡片及姓名纠错、#654 的窄屏组合地图留白、#653 的现存查找入口组合关键词与同名区分。#741 先前失败由测试 mock 缺 querySelectorAll 引起；改为显式导航顺序，保留旧页面可用性。所有修改以最新 main 为基线，不恢复已删除的侧栏查找入口。旧数据审计和研究 PR 需独立核验，不能直接合并。完整 CI 与 Pages 实际部署待确认。

## 2026-12-12 村里正副候选人图例与计数措辞（待CI）

复用县市及乡镇图例的 HistoryPresidential.ticketName，统一村里图例、并列领先、候选人筛选、结果明细及CSV/SVG/PNG展示；不改候选人原始票表。按单村里、合并统计单元和待确认统计单元分别统计领先、并列及有数据数量，不把合并记录当成单个村里。核对台北2024原表456里，239/215各自领先、2里并列；连江1单村里、8合并统计单元。新增回归断言并刷新缓存。CI及部署尚待核查。

## 2026-12-12 乡镇结果弹窗下钻村里（待CI）

乡镇市区地图结果弹窗复用主操作按钮，显示“查看村里得票分布”。使用当届票表分片精确匹配县市、乡镇代码及区域民代选区，保留年份、选举类别、票种与得票指标；缺档或读取失败时提示，不跳到其他地区或生成虚构结果。县市原下钻及其他共享弹窗逻辑保留。新增2024高雄旗津13里端到端回归及南投区域民代、缺档检查，更新缓存。待CI与Pages验收，不修改原始数据。

## 2026-12-12 行政区索引与乡镇地图比例（待CI）

基于已合并 #733。村里地图只对实际成功放置的编号从1连续编号，未放置标记的地区在索引中保留并以破折号明确区分。索引置于右侧选举概况和图例下方，窄屏自然换行，导出沿用同一编号数据。县市范围乡镇地图压缩留白和边距，并在标准数字无法容纳时优先尝试较紧凑的内部数字；仍无法安全放置才沿用引线。离岛图不改变既有特殊布局。新增高雄、三民86里索引位置及连续编号测试。仅改界面与验收，不修改数据；CI与Pages需核查。

## 2026-12-12 村里边界与乡镇名称索引（待CI）

接续 PR #733。村里历史地图新增与全站一致样式的高级外观入口，村里边界颜色、粗细可调且本地保存，零宽隐藏；导出沿用地图边界。县市范围内乡镇名称优先避让，放不下的采用编号及可点击行政区索引，极窄或缩放后无法放置的名称仍在索引内显示；导出附索引。保持全国县市标注及具体乡镇的村里标注逻辑。新增高雄2024边界/索引/导出与窄屏测试。此前全站回归的2026发布测试在异步历史路由完成前访问页面，本次增加 routeReady 与 aria-busy 就绪条件，不删除原断言。尚未取得新CI结果，不视为已上线；不修改原始资料或其他研究PR。

## 2026-12-12 村里候选人与领先图例（待CI）

接续 f8b1d8b 后的侧栏范围改造。村里政党着色、得票率与得票数图例增加候选人姓名／党名与领先村里计数；同党多人仍按实际同党合计口径，不分摊票数，合并统计单元与并列领先另列，指定候选人或政党显示有数据的单元数量和领先数量。比例、投票统计及边界资料不变，网页和 SVG/PNG 共用图例条目。增加台北 2024 村里实色、分档图例及导出一致性断言，更新缓存键。

当前分支仅界面、测试与交接记录，未改原始数据或并行研究成果。此前 f8b1d8b 全站回归失败在 2026 已发布资料切换浏览器用例，报执行上下文因导航销毁；其余工作流通过。此批尚未运行本地浏览器，需等待本分支 CI、确认最新 main、再合并并验收 Pages；不能将提交视为上线。

## 2026-12-12 地图范围与侧栏

基于 de4b6d1。图鉴和画布的村里地图共用县市、乡镇市区、村里下拉选项生成逻辑。各级可恢复“所有”，跨级选择自动定位上级。历史选项按当届票表提供，合并记录从结果表整组打开。乡镇层级复用适用的地区选择，补选场次和选区继续按制度限制。移除选举侧栏的查找按钮和村里地图上方的重复说明，核验信息改在结果区展开。全站完整度维持同一张矩阵。

验收覆盖 Node 1,387 项，Chromium 村里 20 项、画布及历史交互 9 项、补选抽测 4 项。复核桌面与窄屏、筛选及逐级返回、合并单元、1994 合并地区、离岛框、历史边界、导出及链接恢复。未全量遍历每届每场。仅更新界面、测试和说明，未修改选举资料、地图资产或任务分母。研究 PR #729–731 待数据工作单独核验。

## 2026-12-12 历史数据完整度统一入口

最新要求取代上一轮分层入口。基于 dd83515，删除评价层级筛选，所有入口均使用同一张矩阵，同一地区与年份的候选人、乡镇核查、村里原始单元和证据合并展示。原核心分母与村里审计仍分别保存。涉及多次补选或多种选票时按原场次选择，禁止混加。下一步继续按独立任务库核查村里、边界和映射缺口。

## 2026-12-12 离岛标注与分项审计（入口已统一）

已接续 PR #728 和 3e293d9 的自动审计。村里图按完整离岛范围平移居中，专门预留名称位置。马祖 2024 年领导人选举以 1 个单村和 8 个合并单元呈现，进入县市显示四乡。合并单元沿用一组票数，不纳入单村里计数。全库 66 组合并单元可整组显示，未补录选票或确认新边界。

完整度窗口保留县市核心评价，另列乡镇市区分项，村里复用县市与年份矩阵，同届不同票种和补选按场次分别查阅。详见 [评价与地图规则](docs/village-elections.md) 和 [村里审计](reports/village-completeness.md)。

本地验收通过 Node 1,386 项、2026 数据契约 7 项、Chromium 村里 19 项、历史完整度与离岛 8 项、补选抽测 4 项。补选测试临时指定浏览器路径。审计两次输出一致，9 组数据共 63,213 个原始单元、409,358 个票格、33,074 项上级核对。上线状态以本次提交对应的 Pages 记录为准。

后续按任务库复核其余合并单元、当届名录、准确边界及跨年可比性。未合并的独立研究分支需另行验收，不计入本次成果。

## 2026-12-12 全站分级、村里独立评价与移动端复核

PR #704 基于 a13371f。分档着色、地图提示和导出共用分级函数。移动端恢复村里图例、范围与结果跳转，修正并列最高票配色。详见[对照截图与验收记录](docs/qa/20261212/README.md)。

[村里专项](reports/village-completeness.md)新增十项评价。9 组、178 县市票种批次的 63,213 个原始单元和 409,358 票格保持不变。本次没有新增票表。33,074 项上级核算无差额，不代表历史边界或独立来源全部通过。核心分母和并行研究分支未改。后续先按新版定期、补选队列核实近期原表、当届名录和适用范围，保留合并统计。后续合并蛋卷研究时按最新 main 重跑专项，避免旧报告覆盖。

## 2026-12-12 图鉴村里三级范围标注与2026首批入库

承接main a95d67bb与已合并#684/#686，当前分支feat/village-2026-mayor-intake-20261212。优先响应用户最新要求：所有县市只标县市、具体县市只标乡镇、具体乡镇才标村里；侧栏范围联动乡镇选项，支持地图点击和范围导航返回，避免密集引线。村里填色粒度不变，导出、路由恢复和原有上级层级均需回归。

验收蛋卷#670/#673并重新下载4份原件：新北1,039里、金门37村里，新增3,376票格、101所可靠对应及287上级对账。村里编码1,076项与乡镇正式编码35项未列，不由现行地图推填；内部键明确标识。新北7个新里和8里界调整从市府公告原文复核，事件归档；当届精确地图和跨年关系仍待。参考图括号原字解码新增匹配79个既有统计单元；2026匹配1,073/1,076，三处异名保留。

村里总计9数据集、63,213原始单元、409,358票格，原核心及补选分母不变。新增资料原件指纹、研究PR、复现脚本、独立审计及研究台账一并保留。本批CI、最终浏览器验收及Pages状态以PR实际结果为准。

## 2026-12-12 村里县市长第二批（待CI与发布验收）

承接上轮未发布的7组成果，首批PR #684正核查CI，保留main d171abc6下钻和索引。独立分支feat/village-local-data-20261212新增2022县市长22县市7,735原始单元、31,216票格；全部94人和四项县市统计、乡镇总额闭合，TaiwanVotes逐票格一致。

嘉义市为12月18日重行选举，原表193所明确标注村里，共84单村里；只按原字段汇总，不按地址分票。村里编码缺84项留null，28处字型规范化保留原名及整组票向量裁定。实际投票日期、来源和CSV已区分。村里独立审计扩至8组、62,137原始单元、405,982票格；参考图资不计当届准确边界。原有核心和补选队列不更改。

本地1371项Node、5项原始映射Python及6组村里浏览器通过。来源、认领与缺口见sources/villages/research-ledger.json，原始对账见reports/village-2022-mayor-intake.json；CI、合并及Pages须以本批PR实际状态验收，未完成前不宣称上线。

## 2026-12-12 村里选举图鉴与观察首批（独立分支）

基于main 5497b85d，开发期间重新检查main 4fcea7a5的画布村里三级标签优化，保留并合并。独立目录sources/villages、assets/village-elections；未改变原始定期/补选票表与上级核心完整度。

新增2016/2020/2024领导人及2024区域、不分区政党票、平地/山地民代，共7组、54,402原始统计单元、374,766票格；逐乡镇、县市、既有全选区候选票对账。三届领导人69,900票格与TaiwanVotes全一致，PUA字型差异保留原件并记录裁定；未将同源分发当成三源独立核验。

村里层级可在图鉴与观测查询、筛选、绘图、分页票表、统计领先村里及导出CSV/SVG/PNG；地图仅明确标注2026-11-26参考边界，合并单元不分票、不填各成员图形，历史边界未核者不连接趋势。2026/2022/2018/2014地方村里票表、当届原始边界与独立核验仍待，村里专项审计与2576项乡镇任务独立维护。详见docs/village-elections.md、reports/village-completeness.md、sources/villages/research-ledger.json。

本地1369项Node、5组Chromium村里浏览器场景通过。全站回归、CI与Pages状态在PR和本批交接记录中按实际结果更新，未成功前不宣称上线。


## 2026-12-11 候选人互动明细卡与当时党籍色标

基于main `12add215`，只改趋势图候选人互动呈现。原生黑底长文字提示改为白底分行卡片：日期、合计、候选人数、得票排序、姓名、占比、票数及色标；支持鼠标、键盘、点击固定、关闭与手机边界。党籍色标采用严格匹配的已核实当届党籍，正式参选身份仍保留，曲线、阈值、得票和席次不改变。2022台北市长8号黄珊珊使用亲民党橙色并注明“无党籍参选／当时党籍·亲民党”；未核者仅显示原正式身份。新党籍展示模块按需加载，导出不包含悬浮层。

证据：2022-09-12当事人专访、2022-06-11同期报道及2023-04-06后续加入民众党报道相互印证；不将支持或现今党籍回填。核验与验收详见 `reports/research-handoffs/20261211-candidate-tooltip.md` 及本轮PR。原始选举数据、推荐、审计任务及两类研究台账不更改。

## 2026-12-11 得票率趋势改按历届超过1%筛选政党

依据本轮用户补充：候选人票得票率趋势按当前区域、票种、统计粒度的已收录历届单党得票率峰值判断，任一届严格超过1%即单列；恰好1%及以下归其他，无党籍继续单列。更名复用既有身份，合并前县市分别判断；取消勾选年份不重算历史资格。席次图保留全部曾获席政党规则，不分区政党票沿用既有专门显示规则。修复截图中的台北市长新党30%以上却被并入其他的情况。

起点main `1c1ee792`（上一轮#656及后续自动审计已发布）；本轮不更改选举原始数据、审计任务或研究认领。新增严格阈值、超过七党、未获席、高峰年份筛选、台北市长与议员回归和SVG导出检查。验证与发布实际状态见本轮PR验收记录。

## 2026-12-11 区域统计图政党与图例修复

独立分支 `chat/local-trend-party-legends-20261211`，基于 main `a1328956`。核对当前审计、任务库及开放 PR，本轮只修图表；不更改选举原始数据或认领数据补齐任务。议员及民代席次图取消前七名限制，地方得票率图依据同范围已收录历届正式席次单列曾获席政党，无党籍单列；比较年份取消勾选不改变历史获席依据。合并前县市分别筛选获席历史。沿用已核实的政党身份映射，台联沿用台湾团结联盟，绿党及台湾双语无法党采用熟悉名称；不合并选举联盟。图例按最终文字（含规范化引号）的实际字体宽度排版，文字末端留20个SVG单位的间距，自动换行。

本地全套1355项Node回归及7项2026合同测试通过。新增台北社会民主党、时代力量零席年份、更名同一身份、超过七党、缺档与票率总和回归。浏览器二进制本地不可用且下载403，浏览器验收交由现有CI，新增桌面/手机文字边界、年份筛选、合并县市、切换和SVG导出用例及截图；CI、审计和部署状态待实际结果更新。

## 2026-12-11 第二轮续接

#621 后的审计已由 7d54c8493fdf55ea0cc1edb7855ae3d517411fef 正式写回：缺失1053（原1064），冲突53，待核811，部分缺失238。#625 因并行审计更新再次出现合并冲突；逐文件比较其8项差异，5个修改文件在新main与旧base一致，3个新增文件独立。用最新main树重建非覆盖式合并提交，保留新审计，等待新CI。下一步核查 #625、#622、#620、#624；原件未取时不得冒充目验。

## 2026-12-11 12:29+08 Chat续接验收

#621 已合并 ccc87aef386fa8ce35047112142f4b3ed6a34cbc，合并前3个工作流成功，22项1994澎湖字段入主线；Pages及合并后审计以实际运行结果为准。#625 基于旧main，与#621共享台账；按原任务ID合并4条独立台账记录并保留所有主线条目，两处补选测试文件已完全相同。1990澎湖24字段保留在PR，整合后须重新通过CI方可合并。原图未重取、三源未逐字段独立复核，不夸大核验等级。下一批：复查#625 CI、最新main及部署，再审#620同期勘误、#624姓名原件及其他开放研究PR；未通过前不覆盖生产数据。

## 2026-12-11 澎湖1994验收

验收蛋卷 #609–#613 的1994部分，新增乡市长性别1、现任8、投票统计4及议员现任9，共22字段。两乡统计闭合，湖西无效182为实投6870减有效6688。原图未重取，三源本轮未直接逐项查；票数、当选、推荐不变。详见 `reports/research-handoffs/20261211-penghu-1994-chat-acceptance.json`。全量审计/CI/Pages以实际结果为准；1990及其他PR仍待验收。

## 2026-12-11：数据核验与协同规范升级

政大选举资料库、TaiwanVotes、台湾中选会为三个主要来源，无固定优先级。逐场次、票种、历史行政区划、统计口径及字段对齐后，三源均有对应记录且一致，默认正确；部分缺失或不一致，由 AI 综合原始性、可信度、独立性、口径、历史区划、内部逻辑及交叉证据逐字段裁定，必要时寻找外部资料。三源均确认无记录，主动从地方选委会、政府档案、选举公报、历史文献及可信数据库补齐。未查询、访问失败与确认无记录分别记录。证据不足保留待核实；未解决的真实来源矛盾继续标记数据冲突，绝不按来源顺序、多数票或缺值补零裁定。原始值、出处、页码或定位、日期、方法、差异、采信及不采信理由全部保留。

Chat 模式为主要执行环境，负责主动补齐、审核蛋卷成果、正式入库、代码开发、测试、合并及部署；蛋卷负责独立研究、资料整理、交叉核验和独立分支 PR，不直接合并 main 或部署。每轮先读取最新 main、线上状态、完整度审计、任务库、认领记录、研究台账、待合并 PR 和交接记录，按近期、由易到难、证据充分、可批量、实际有效增益动态选批。完成即核验、提交及更新记录；遇阻记录原因转其他任务。不使用旧版本覆盖新版本；只使用免费工具及现有额度，不购买或自动充值。

本次只升级规则、任务生成及审计接口、测试和协同入口，不修改选举结果、既有任务ID或历史裁定。以 `docs/election-data-standard.md`、`config/election-data-requirements.json`、`AGENTS.md` 为当前规则；历史报告为当时快照。待合并研究 PR 按新版逐项验收，不直接覆盖 main；完整审计和队列由仓库工作流重新生成。

## 2026-12-06：宜兰补选增量证据验收

2026-12-06：验收蛋卷 #260 的增量证据。2012礁溪、三星两场已有正式数据；逐键复算44所登记选民（24＋20）、5名候选及8项投票统计，与正式库完全相符，不重复新增。三星正式清册正文、礁溪当日新闻稿正文复阅；全册未能重取，范围／当选公告与分所原页沿用研究转录和指纹，明确不把分所选民当分所得票。1998-01-24宜兰省议员补选原清册正文及第238次会议第6页图像直接复阅，2名候选、24票格和日期闭合；大事纪异文继承研究，未重取；不新增1997重复场次，不补造独立四项统计。研究证据与补选专项台账更新，正式票数、场次及统计分母不变。见 `reports/research-handoffs/20261206-yilan-1998-2012-by-election-acceptance.json`；上线以实际CI和Pages为准。


## 历史选举数据收录范围（2026-12-05 起）

- 起点：1987 年 7 月 15 日（台湾解严），含当天，以实际投票日期为准，适用于本项目各类定期选举和补选。金门、马祖亦统一采用此项目时间界限。
- 此前的原始资料保留归档，不在公开页面、趋势、查询、导出、数据完整度或补齐任务中纳入；不再主动搜集或补齐。原始公开仓库文件不构成访问权限限制。
- 此后举行的补选，即使原届次早于起点，也应纳入。1987 年日期不明的场次先核实实际投票日，不以年份推断。
- 已支持届次不等于完整历史范围：对 1987 年 7 月 15 日之后尚未收录的定期选举及补选，后续按统一的证据裁定规则和由易到难原则建立名录与核查任务；不因排除早期资料而声称历史目录完整。
- 原始补选 manifest 保留全部档案，公开读取与独立审计、任务生成使用 activeManifest；原始来源目录计数仍为原来源全量，不能用作本范围的应有场次分母。


## 2026-12-06：2011年两场补选研究验收

2026-12-06：验收蛋卷 #232（2011-03-05 台南、高雄第4选区补选）。复阅台南实录 PDF 198、211、219、224、226 页可提取文本；截图及独立范围公告入口未取到。两场名录共5人、两名正式当选者、两场法定范围与席次核对；台南198所逐行990项算术与投票率校验，三行政区及全区四组小计与正式库一致，保留会议71.01%与原表27.57%异值及裁定。高雄未取得逐区原表，不认证其分区票或落选者全部字段；不认证矢量。归档研究、补选专项台账及复算回归，既有票数不改、任务分母不变，实际合并和部署以CI为准。

接续：高雄同届独立行政区票表仍待原件；检查 #251 CI 及其他未采用早期研究，不重复录入本批数据。

## 2026-11-14 legislative history
- Added 1992—2024 regular legislative election history as ten validated year shards.
- Added regional, party/list-allocation, plains and mountain electorate modes with era-correct 2008 reform wording.
- Added county/town aggregation for party and indigenous votes, multi-seat badge presentation before 2008, and single-seat fills from 2008 onward.
- Added NCCU fallback for 1992 and explicit district-only degradation where no fine-grain official rows exist.
- Added source manifest, builder tests, model tests, UI contract coverage and export naming.

Latest working tree: GitHub Pages repository in this directory, based on 390e9582a84e04ce43f2d32782936946815f292e. Do not restore earlier source over this working tree.

## Completed and checked before interruption
- Workbench restructuring; prediction-first entry, compact manual brushes, one legend editor, shared forecast data for numeric coloring, coordinated candidate lookup, toolbar menus and right-side prediction drawer.
- Council districts grouped within their county, all three identities included in lists and progress; geometry layers stay separate because identity boundaries overlap.
- Searchable/exportable reference tables for 221 council districts and 75 legislative districts; nationwide legislative indigenous seats remain two districts, three seats each.
- Complete boundary overlay geometry preserved.
- 32 calculation, migration and metadata checks passed. County council totals matched the uploaded August 20 announcement.
- Browser checks passed for Taipei's eight council districts, indigenous prediction entry, shared vote-to-color display, coordinated lookup and legislative reference table.

## In progress
Latest runtime asset revision: 20261029-workspace-v4.
- Offline root cause confirmed in browser: predictionUsesGradient referenced before workspace-ui.js loads. Embedded-map initialization now waits for DOMContentLoaded. Browser verified error panel hidden, all 22 map paths rendered, prediction drawer usable.
- Ballot sorting implemented centrally in directoryCandidates: positive integer ballot numbers ascending, unconfirmed numbers last, stable ties; IDs and original data untouched. Focused checks passed: all 447 district rosters retain their candidate IDs and are sorted numerically; browser shows Taipei mayor numbers 1–6.

## Pending
- Publication is authorized; browser GitHub upload session is signed in. No new permission question is required.
- Candidate CSV numeric order verified; PNG (2400×1980) and scheme JSON downloaded and parsed. SVG serialization exercised successfully by PNG export; direct SVG click shows success without browser download event. Attachment MIME experiment made no difference and was reverted; original SVG download behavior retained.
- Rebuild offline.html and source.zip from current sources, then publish to original GitHub Pages repository and verify deployed UI.
- Save final screenshot and record final deployed commit and check results here.

## Source locations
- Runtime source: this directory (flat GitHub Pages layout).
- Full source/package build: ../build-source (runtime files in dist/).
- Preview staging: ../preview-stage/dist/.
- User's district announcement: ../project_sources/01-1153150253-.pdf.
- Known preview route: use the exact URL returned by sites-preview start ../preview-stage.
- Terminal GitHub read works; write credentials were unavailable. Authenticated GitHub browser upload was available before interruption; no upload/commit had been performed.

## Decisions
- Preserve existing plans and local scenario data; no generated predictions ship with source.
- Keep cross-district reservation wording from the announcement; do not add it once per district.
- Legislative reference remains the 2024 geography; do not add 2026 local candidates as legislative candidates.
- Historical election module is reserved for later, not implemented in this task.

## Publication checkpoint
- Runtime revision: 20261029-workspace-v4.
- Published source commit: d858d6368d70ff582916a1a8a5c0fb01cfaba9d2.
- GitHub Pages run: 40906339854, awaiting final live verification.
- All 10 published files compared byte-for-byte with checked local sources.
- Remaining: confirm deployment completion, inspect live table and ballot order, save final screenshot.

## Final verification
- Pages deployment #27 completed successfully (31 seconds) for d858d6368d70ff582916a1a8a5c0fb01cfaba9d2.
- Live URL: https://alexwei2048.github.io/taiwan-map-painter/
- Live revision v4 confirmed, map error hidden, Taipei council dropdown and table both contain 8 districts.
- Live Taipei first district candidate rows verified in numeric order 1–20.
- Online SVG downloaded successfully and parsed as SVG; this resolves the earlier offline-browser download-event verification gap.
- Previously completed checks preserved; two new sorting checks passed. No user forecast values are included in deployed files.
- Remaining: final screenshot and handoff.

## Final task state
Completed: source edits, offline initialization repair, ballot sorting, original URL publication, live verification, screenshot.
In progress: none.
Pending: none for this request. Historical election module remains a separate future feature.
Latest verified runtime: 20261029-workspace-v4, public commit d858d6368d70ff582916a1a8a5c0fb01cfaba9d2.
Screenshot: /workspace/scratch/taiwan-map-workbench-live-1793289527691.jpg.
Next action: respond with the original live URL and concise change summary.

# 2026-10-30 township prediction extension
Completed baseline: published v4 (d858d63), preserve all prior changes.
In progress: mayor township winner/vote forecasts; council township vote forecasts; public ballot-number audit (325 pending across 13 office/county groups).
Design: separate local estimates from district winner choices; town ID plus district ID identifies council subarea, so split towns and indigenous electorates cannot mix candidate lists. Percentages do not auto-sum across towns; only complete local vote counts may be aggregated on explicit request.
Pending: local-data migration/CSV tests, browser QA, refreshed offline/source archive and publish.
Research sidecars write ballot-research-east.json and ballot-research-west.json outside runtime.

## Township extension implementation checkpoint
Completed: 221 council districts mapped to township subareas (split towns clipped only to relevant district); mayor local winners and candidate vote/share maps; council local votes/shares including indigenous districts; separate records and JSON migration; stable-ID CSV template/import/export; explicit full-vote aggregation preserving district winner decisions.
Completed ballot audit: 199 of 325 pending resolved; remaining126 (Changhua council1; township Kaohsiung6/Hsinchu1/Miaoli28/Nantou12/Pingtung62/Kinmen16). Two name conflicts retained pending. Source evidence and attempts preserved in source package; no guessed ballot slots or old-election numbers.
Validation:27 relevant automated checks passed. Browser: mayor vote-derived65.93% local lead, partial council candidate12%, JSON refresh display restoration, Hsinchu split scope, localCSV imported6 candidate rows then aggregation100–600 counts preserved with zero district winners, indigenous7-town district, offline feature initialization. Test data lives only in preview browser, never source.
Latest files:20261030-town-v5; baseline public commit d858d63 retained. In progress: regenerate source/offline artifacts and publish; pending: live deployment check and screenshot.

Publication: ballot commit60a7e7be8d44461982f7d5c187a84a631800595a; feature commit6417c543bf9d04465ebae40546adcf971fbb01e0. All12 changed public files compared byte-for-byte with tested local files. GitHub Pages run40913205128 (#29), awaiting live QA. Remaining: live feature check and screenshot only.

Live QA follow-up: local drawer inherited global dialog max-width380px and generic flex wrapper. Fixed with explicit max-width:none, block table wrapper and readable minimum column widths. Revisionv5.1 CSS cache key; regenerating offline/source and publishing4 updated files before final screenshot.

Final layout follow-up published6c5ca797fb24dbd1d9ed912a39d29f533f1aad74. Page run40913755211 (#30). Preview screenshot confirms readable850px drawer, complete horizontal candidate/party/vote/share columns; no additional logic changes. Remaining: final livev5.1 stylesheet/screenshot only.

## Final township task state
Completed: county/city mayor township winner + votes/shares; council township votes/shares; candidate-specific shading; split-town and indigenous electorate handling; independent plans/CSV + explicit complete-vote aggregation;199 verified ballot numbers added and126 pending filter/download; refreshed offline/source archives;27 automated checks; preview and live browser QA.
Published latest6c5ca797fb24dbd1d9ed912a39d29f533f1aad74 (feature6417c54, ballots60a7e7b). GitHub Pages run40913755211 succeeded30s. All changed public files match local checked bytes. Live CSSv5.1 confirmed and drawer width850px verified.
Final screenshot:/workspace/scratch/taiwan-town-prediction-final-20261029.jpg.
In progress:none. Pending:none for this request.126 ballot numbers remain explicitly unresolved due unavailable reliable2026 sources or two name conflicts. Historical elections remain future work.
Next:handoff original URL with feature entry and199/126 audit result; preserve current files for continuation.

# 2026-10-30 user-specified emblem and Wikipedia ballot supplement
Baseline remote6c5ca79; local67ae21f. Inspect fresh assets, preserve township functionality.
Completed: uploaded SDP image inspected and bundled as sdp emblem; exact-scope/name comparisons of221 council and117 township tables;55 pending numbers identified (council1/township54),71 remain (Kaohsiung6,Hsinchu1,Miaoli2,Pingtung62). Six existing-number conflicts across Tianwei/Yuanchang/Nan'ao identified; official Tianwei preserved, four third-party comparisons under bounded research. Name differences: Hong健/建, Yang士/仕 retained explicitly.
In progress: source-conflict verification, browser QA, offline/source refresh and publication.
Pending: final complete71-name list and name-difference explanation; avoid assuming table ordering is ballot number.

Research completed:4 previously secondary-source numbers upgraded to officialPDF evidence; all6 Wiki/official discrepancies support originalnumbers (Tianwei Xu2/Liu1,Yuanchang Chen2/Li1,Nan'ao You3/Jiang1). Preserve official numbers, document6 comparisons. Reproducible supplementary helper + input snapshots + officialPDFs saved in source.
Browser: fresh v6 directory shows uploaded SDP logo for Miao15 and audit55/71. Numeric audit tests8passed. In progress: regenerate offline/source and publish assets+runtime; pending live proof and complete71-name handoff.

Publication checkpoint:asset commitb8dff26e756f313edabef6335233863f98212c25; runtime9d701d22afc12a5aaa909da6d1c7f23fc1d25a85. All9 changed files compared toorigin/main byte-for-byte. Pages#32 run40917875565 in progress. Remaining:livev6 emblem/audit/count proof then final71-name table; no further implementation pending.

## Final user-specified ballot/emblem task state
Completed:SDP user image bundled and online;55 new ballot numbers (1council+54township);all1492 council numbers filled;71township pending listed individually in webpage/download (Kaohsiung6/Hsinchu1/Miaoli2/Pingtung62). Six Wikipedia reversals checked against115officialPDFs and originalnumbers retained; four oldsecondarysources upgradedtoofficial. Two name differences documented:Hong健/建 now9perexactWikiuserreference;Yang士/仕 stillpending.
Latest public9d701d22afc12a5aaa909da6d1c7f23fc1d25a85;assetb8dff26e756f313edabef6335233863f98212c25;revision20261030-ballots-v6. All9 changed publicfiles matchtestedlocal;Pages#32run40917875565 success34s. Liveconfirmed councilpending0,townshippending71,SDProseonMiao15. Offlinesamechecks;8targetedaudittests passed;sourcearchiveincludesoriginalupload,snapshotsandofficialproofs.
In progress:none.Pending:noneforrequestedchanges;71numbers remainexplicitlyunknown underavailable2026sources. Finalhandoffmustincludeall71namesandtwoexactnamevariants.
Proof:/workspace/scratch/taiwan-sdp-ballot-update-20261030.jpg.

# 2026-10-30 candidate party-column alignment
Completed locally: candidate party cells now always reserve a fixed20px emblem slot, followed by the existing6px color marker and party name. Rows without an emblem keep an empty slot, so emblems, color markers and names align vertically without adding visual placeholders. Existing party data, colors, emblems and forecast behavior are unchanged. Cache key updated only for candidate-directory.js. Validation:44 automated tests passed, including a new fixed-slot regression test; browser geometry confirmed identical slot/bar/name x positions for rows with and without emblems; desktop preview visually verified. Refreshed offline.html and source.zip.
Published: runtime commit42958236aca0be8292f5704b560737bf6c05566f. GitHub Pages#33 run40995385126 succeeded30s. All four public files match tested local bytes. Live geometry verified on12 Taipei council rows: rows with/without emblems share slotX598.15625, slotW20, barX625.15625 and nameX638.15625. Final live screenshot:/workspace/scratch/taiwan-party-alignment-live-20261030.jpg. In progress:none. Pending:none for this request.

# 2026-10-30 manual party manager
Completed: official Judicial Reform Party emblem saved and bundled; official charter has no specified party color, so the site uses emblem-derived blue #549DBF with an explicit non-official-color notice. Default 15-party order matches the requested legend, with Judicial Reform Party after SDP and Other Parties before Nonpartisan. Manual list now owns drag/keyboard reorder, visible delete, preset add and custom add; duplicate ordering controls were removed from the legend dialog and party creation was removed from Appearance & Tools. 46 automated tests pass; browser QA verified initial ordering, fixed logo/color alignment, keyboard reorder, preset add, custom form and deduplicated legend controls. Offline HTML and source archive regenerated.
In progress: stage tested runtime files for GitHub upload.
Pending: request confirmation immediately before the assets and root commits, then verify Pages deployment and live UI.
Latest source revision: 20261030-no-offline-v11.

## 2026-10-30 offline feature removal

- Removed the “下载离线版” entry from the export menu.
- Removed `offline.html` and its generator from the distributable project.
- Source packaging and regeneration instructions no longer include the offline build step.

## 2026-10-30 combined electorate panels and used-only legends

- Runtime revision: `20261030-combined-electorates-v12`.
- Prediction and free-color legends now always include only parties actually represented in the current map; the redundant “优先显示已使用类别” control was removed.
- Council and legislative district maps render regional, plains Indigenous and mountain Indigenous electorates as three side-by-side panels inside one SVG, at the same geographic scale and with one shared legend.
- Panel titles, district counts, complete county/town boundary overlays, interactions, prediction fills and SVG/PNG export are preserved across all three panels. Empty county-specific identity panels state that the current scope has no such district.
- The former electorate switch is hidden but its saved state remains accepted for backward-compatible project imports.
- Validation: 52 automated checks pass; browser QA verified the nationwide council three-panel layout and a free-color map whose shared legend contained only the one party actually used.
- In progress: refresh `source.zip`, publish the tested runtime files, verify the Pages deployment and live page.

## 2026-10-30 prediction legend filtering

- Prediction maps now always restrict the legend to parties represented by the current prediction display.
- Parties with no predicted winner or current displayed prediction result no longer occupy legend rows, independently of the general “only used” legend preference.

## 2026-10-30 initial legend cleanup

- Removed automatic insertion of every minor candidate party into the initial manual-color list and legend.
- Minor parties are added only after a saved district or township prediction actually references one of their candidates.
- Added a one-time palette migration that removes previously auto-injected, unused candidate parties while retaining default parties, user-added parties, custom parties, and linked colors.
- Widened the exported/map legend to keep the default party names on one line.

## 2026-10-30 export controls, terminology and readability (v14)

- Baseline preserved from public commit `d476f600d18fbb4ba41eaf06bb152ecf41707935`; no earlier runtime files were restored.
- Exported PNG/SVG can include a prediction-winner table (enabled by default) and a user-entered annotation; both settings persist in saved projects. The winner table lists district, ballot number, candidate and party and adapts from one to four columns.
- County/city mayor and township chief prediction legends show candidate name plus party. County/city mayor township-detail legends count municipalities and provincial cities by `区`, and counties by `乡镇市`.
- Switching between candidate prediction and manual party coloring preserves `乡镇市区明细`; changing election office still returns to the district overview.
- Map labels suppress `乌坵`; the geographic inset remains. Static and generated interface text uses `少数民族`, `立法机构民代` and `2026年` terminology.
- Export labels are `导出图片 PNG` and `导出矢量图 SVG`. The page footer now shows `Developed by Alex Wei` and `更新日期：2026年10月30日`; source-download and MIT-license links are absent from the page.
- Interface typography and export-menu spacing were enlarged with desktop/mobile wrapping safeguards. Dead offline functionality remains removed.
- Validation: six JavaScript syntax checks and 55 automated regression tests pass. Local cloud-browser preview was unavailable because that browser cannot reach the workspace loopback server; final visual QA must be performed on the deployed GitHub Pages revision.
- Latest runtime/cache revision: `20261030-export-options-v14`.
- In progress: regenerate `source.zip`, stage only changed runtime files, publish to the original GitHub Pages repository, then verify the live layout and export controls.

### Final v14 publication state

- Published public commit: `5df32fb37e059716a2f1748d9df8b1870d2a8c3f` (`Improve prediction exports and terminology`). All 11 uploaded files match the tested staging hashes.
- GitHub Pages workflow run `41045604674` (#40) completed successfully in 29 seconds.
- Live QA passed: enlarged desktop layout has no visible overlap; export menu shows the default-on winner-table option, annotation field, PNG label and SVG-vector label; signature/date and normalized terminology are visible; `乌坵` is not rendered on the map.
- Detail preservation passed live: switching from `乡镇市区明细` to manual party coloring and back retained the detail level and Taipei scope.
- Candidate legends passed live: Taipei mayor local prediction displayed `蒋万安 · 中国国民党（1区）`; district prediction displayed `蒋万安 · 中国国民党`.
- Export passed live: annotated SVG contained the prediction table and all four requested fields; disabling the table removed it while retaining the annotation; PNG rendered at 2400×2398 with the annotation, map, candidate-party legend and one-row winner table without overlap.
- Final screenshot: `/workspace/scratch/taiwan-map-v14-live-1793358649084.jpg`.
- In progress: none. Pending: none for this request. Historical election visualization remains a future module.

## 2026-10-30 export clarity, council export layouts and four legislative categories (v15)

- PNG export rasterization increased from 2× to 3× (3600 px base width) with high-quality smoothing; SVG remains the editable vector option.
- Council exports now offer four scopes: all three maps, regional only, plains minority only, or mountain minority only. Export rendering temporarily forces the matching used-party legend and always includes the scale bar and north arrow without changing the user's on-screen legend setting.
- Free-color legislative maps now show four categories: regional, party-list, plains minority and mountain minority. The latter three use independent township/district fill stores, so the same township can be colored differently in each category; all four panels share one used-party legend.
- Removed “全国” from the legislative map note and updated the scope explanation and reference note.
- Candidate-directory sticky filters now use an opaque overscan header at the top of the scrolling dialog, preventing candidate rows from peeking through above the filters.
- Project migration preserves the three new legislative township fill stores and the selected council export scope; reset and party deletion also clean the new stores.
- Validation: 58 automated tests pass. Browser preview verified 73 regional paths plus 368 township paths in each of the other three legislative panels, independent coloring and persistence after reload, a one-party shared legend, candidate-dialog scrolling, council single-map export, and successful 3× PNG download.
- Latest runtime/cache revision: `20261030-export-layout-v15`.
- Published public commit: `2891d930dae8ce001971aded7413e15d328c74cd` (`Improve map exports and legislative coloring`).
- GitHub Pages workflow run `41085276149` (#42) completed successfully.
- Live QA passed: legislative free-color maps render regional (73 paths), party-list (368 township/district paths), plains minority (368) and mountain minority (368) as four independently colorable panels with one used-party legend; the page note contains no `全国` wording.
- Council export menu passed live with all-three, regional-only, plains-minority-only and mountain-minority-only choices. Single-map SVG and 3× PNG exports completed successfully with the matching legend, scale bar and north arrow.
- Candidate-directory sticky filters passed live with an opaque overscan header; scrolled candidate content no longer shows above the filter area.
- Final screenshot: `/workspace/scratch/taiwan-map-v15-live.jpg`.
- In progress: none. Pending: none for this request.

## 2026-10-31 mayor party legends and complete winner tables (v16)

- Baseline: deployed public commit `2891d930dae8ce001971aded7413e15d328c74cd`; retained v15 export scopes, map furniture, three-times PNG rendering, and independent legislative fills.
- County/city mayor legends aggregate parties and seats in district overview, including vote-gradient displays; township-detail legends retain the correct `区` / `乡镇市` unit. Township-chief candidate/party legends remain available.
- Exported winner rows include district, ballot number, candidate name, gender, party with embedded emblem, and tri-state incumbent status (`是` / `否` / `待核`).
- Column widths depend on the actual contents, centered short fields have fixed widths, and long names/party names wrap completely without ellipses. Latin words stay together where possible. Multiple-block large tables expand the export canvas rather than shrinking text.
- Forecast legends also retain represented parties missing from an imported project's palette, without adding unused parties to the initial palette.
- Validation: browser PNG exports succeeded for 22 county/city mayors (3600 × 5801) and 61 Taipei council seats (3600 × 5661); embedded emblems, all six columns, wrapped names and shared map furniture were visually checked. Behavioral regressions cover full field preservation, tri-state incumbency, unfinished-district exclusion, layouts up to 910 winner rows, mayor legend units and imported-party completeness.
- Latest runtime/cache revision: `20261031-complete-winners-v16`.
- In progress: final source packaging and publication to the original GitHub Pages site; then verify deployed revision.


## 2026-11-01 功能审计修复

- 手选当选人/乡镇胜出者与得票独立保存；历史浏览的自动保存与JSON仍指向用户方案。
- 历史结果统一编号和身份键，并用实际乡镇集合核对身份选区范围；主图和导出放大图共用配色。
- 恢复未来/历史选区表的搜索和CSV下载，修正历史CSV换行；CSV导入新增变更预览及空白保留策略。
- 全台县市主图补齐22个名称或编号；增加避让后的外置数字引线，提高并列地图字号。
- 增加完整/紧凑导出预览、像素尺寸和得票表；手机保留SVG。县市长最终图例统一政党＋席次。
- 修复基础地图缓存命中早于后续脚本初始化的竞态，等待DOMContentLoaded后首次渲染。
- 本地58项计算/回归检查通过；新增7项独立浏览器流程测试供CI执行。地图分片重建与现有几何、顺序一致。
- 将旧source.zip明确移为archive/build-inputs-20261030.zip，恢复公开构建脚本、审计输入恢复器和数据校验清单；当前源码以主分支为准。
- 未改变候选人ID、号次、性别及地图原始几何；数据核验日期仍为2026-10-30。


### 2026-11-01 密集区域与缺失编号修复
- 议员及区域立法机构民代选区保留实际号次；同字号区内放置失败后使用有序外置标注。
- 乡镇参考编号按地理次序生成；两侧按纬度排列并避让，沿当前区域纬度带寻找外侧边缘，减少长引线。
- 全国选区总览随缩放重算编号；不改选区号次、地图资料或用户预测。
- 屏幕及导出的数字对照表改到图下，避免遮挡外置编号；修正议员乡镇模式被误当选区编号的问题。
- 增加布局回归用例与22县市、全国缩放、密集乡镇导出、手机布局浏览器检查。

## 2026-11-01 navigation and remaining nationwide numbers (v77)
- Live audit of v76 found 163 labels for 221 council regions. Added non-overlapping panel gutter slots after local callouts are exhausted; retain official numbers and font sizes.
- Coalesce SVG viewport writes per animation frame; defer council/legislative/village label collision layout until 160 ms after navigation stops. County/town labels reuse their existing SVG during navigation.
- Flush pending viewport before wheel anchor conversion; fit and full renders cancel obsolete label jobs.
- Local calculation/layout/navigation regression checks: 66 passed. Browser workflows run through existing GitHub Actions after publication.
- Preview verification: nationwide council 221/221 labels at fit and after zoom; Kaohsiung council 15/15. Found and filled the remaining Qianjin township name (38/38 Kaohsiung labels).
- Removed workspace-ui.js's secondary applyView wrapper, which had queued another full label layout every frame despite the main navigation scheduler.
- Direct main publication was blocked by automatic approval review; preparing a review branch without changing the public site.
- CI verified exports with embedded emblems and incumbency, historical switching, CSV flows, all county council/legislative labels, national zoom, and mobile names. Remaining routing assertions initially rejected excessively bent grid routes; added obstacle-checked shortcutting. Updated the route validator's minimum from three segments to one, because a straight horizontal callout is also valid orthogonal routing; the seven-segment limit remains.

## 2026-11-02 administrative number keys (v90)
- Unified administrative name placement for county, township, village, prediction and identity-panel views: full names must fit inside the polygon; overflow uses geographic reference numbers with a complete lookup.
- The lookup card is positioned above the legend, with a dedicated map margin and scrolling for long on-screen lists. Official electoral district numbers keep their existing values.
- SVG/PNG export expands every lookup row and places the legend beneath the key; keyed areas no longer trigger redundant export enlargement panels.
- Updated regression and browser workflows to verify the new user-requested name-or-number contract instead of requiring external full-name leaders.
- Local regression checks: 73 pass; preview verified Kaohsiung 38 labels, 29 number/key pairs, and the key above the legend.

## 2026-11-02 island labels and inset barriers (v91)
- Referenced Esri's island-label examples and Taiwan election-map inset layouts. Renamed the reference card/export heading to 行政区索引.
- Mainland external-number columns reject both text rectangles and leader segments entering offshore inset frames; local/gutter fallbacks retain frame avoidance.
- Offshore county features always use full county names centred at the bottom inside their inset frames, without reference digits.
- Scoped Kinmen/Lienchiang/Penghu township maps omit inset frames. Names that cannot fit inside are placed nearby with short, obstacle-checked leaders that cannot cross another township; reference digits remain the fallback.
- Local preview verified all six Kinmen townships (including Wuqiu), four Lienchiang townships and six Penghu townships, plus all 22 nationwide county labels and Hsinchu City's frame clearance.
- Added browser checks for inset title placement, mainland frame barriers, offshore township names and matching exports; 73 local regression checks pass.

## 2026-11-02 interactive administrative index and island captions (v92)
- Index entries retain their exact displayed feature, including identity-panel and township prediction features. Hover/focus highlights the same polygon; clicking or keyboard activation performs the same action as clicking that polygon.
- Polygon/name hover and focus highlight the matching index row without changing saved party fills. Index actions use accessible buttons and keyboard focus styles.
- Green Island and Orchid Island (Taitung) and Liuqiu (Pingtung) always use full-name captions centred immediately below their island extents, with bottom fitting room reserved for captions and export parity.
- Added behavioural checks for index interaction and the three island captions. Local regression checks: 74 pass. Preview confirmed index click opens the matching Keelung prediction dialog and both Taitung captions are below their islands.

## 2026-11-03 township election coverage (v93)
- Township-chief election maps use a neutral grey for administrative areas without a corresponding township-chief election district. Eligible but unpredicted districts retain the existing pale fill, including municipal indigenous district-chief elections.
- The coverage mask applies to prediction and manual party-colouring modes within this election view, with explicit tooltip/click feedback and a grey legend entry. Grey areas are excluded from election-area counts and gradient missing-result status.
- The same fill and legend are included in exports; switching to free colouring, mayor/council maps or historical views does not apply this mask.
- Added real-dataset unit coverage and browser export/mode-switch regression checks; 75 local regression checks pass. Preview confirms national urban areas are grey while eligible mountainous districts remain available.

## 2026-11-03 township county navigation and council overview (v94)
- Areas without township-chief elections use white instead of grey, retaining the coverage explanation and protected election editing.
- National township-chief maps drill into the clicked county before any prediction action. All 22 counties are available as map scopes; county township-chief views show a return-to-Taiwan button. Navigation preserves entered forecasts and fills.
- National council panels retain electoral geometry and colours but use full county names instead of district numbers. County-scoped maps retain official district labels. Exports follow the same county-name overview without adding redundant per-district coverage appendices.
- Updated browser checks for national council names, white unsupported areas and township county drilldown/return; 75 local regression checks pass. Preview verified Taipei can be entered without a prediction dialog and council national labels are all county names.


## 2026-11-03 v95 议员全台入口
- 议员预测全台地图合并为一张县市地图，完整标出22县市名称，不再按身份分三张。
- 点击县市进入县市议员预测，县市图及乡镇预测图均可返回全台；导航不改变预测。
- 全台入口隐藏身份筛选与乡镇层级，县市内部保留选区类别与预测功能。
- 75项本地检查通过；预览验证高雄市点击进入和返回。


## 2026-11-03 v96 议员胜负预测与县市席次颜色
- 议员仅保留手动选择当选者，隐藏票数/得票率及乡镇得票预测入口；已有数据保留。
- 全台按各县市三类身份选区中已选当选者合计席次着色，最多政党色、并列灰、未填浅色；图例汇总全国席次。
- 议员CSV模板与导出仅含当选列，拒绝导入新的议员票数/得票率。
- 76项本地检查通过，新增跨身份、部分填写、并列、空白聚合验证及浏览器保存导航测试。


## 2026-11-03 v97 议员席次圆圈与党徽
- 县市议员预测改为每席一个固定大小符号：未预测空心圆，已预测党徽，独立/无党徽实心灰圆；同党集中排列。
- 县市地图放大，区域图为主、平地/山地在右侧上下排列；拥挤选区采用带编号和引线的就近席次组。
- 点击席次组可编辑预测，屏幕与SVG/PNG导出共用布局；全台保留县市席次最多政党填色。
- 预览检查22县市符号无画布裁切，新增全县市席次/党徽/灰圆/导出回归。


## 2026-11-03 v98 席次框归属与无党籍标识
- 无党籍席次使用现有“無”标识，与图例一致；其他无党徽政党继续灰圆。
- 区内席次框检查完整矩形与边界，外置框必须完全避开所有选区；空间不足时自动留出地图外围空间。
- 席次框显式接收鼠标事件，框内留白也可悬停/点击；框和地图双向高亮，支持键盘聚焦。
- 引线绘于席次框后方；屏幕及导出共享位置。新增全县市边界归属和真实悬停/聚焦回归。


## 2026-11-03 v99 席次框就近引线
- 外置席次框按与对应选区的距离、紧凑程度共同择位，减少远距离连接。
- 引线采用县市长地图同款绿灰细线、白色描边与选区内圆点；直角折线接至框边，优先避开其他框和既有引线。
- 新增圆点位于对应选区、线点连接、折线路由与避框测试；屏幕和导出共用同一逻辑。


## 2026-11-03 v100 自由填色界面与导航
- 删除村里入口及四个图层按钮下的小字，四个简洁按钮始终可见，分行政区/选区排列。旧村里方案进入自由模式时转到乡镇图，保留已保存数据。
- 乡镇、议员、立法机构民代全台图统一按县市显示，点击进入县市填色；县市图均可返回全台，县市图层仍直接填色。
- 全台颜色按各县市已填区域最多政党汇总，保留底层颜色、撤销/重做、图例及导出；图例汇总实际已填区域。
- 乡镇名称布局沿用2026规则；议员县市图采用放大的区域主图与两类少数民族副图，立法机构民代保留四类地图。
- 新增四入口、无副标题、逐层导航、返回与填色保留回归。


## 2026-11-03 v102 自由填色区域民代地图
- 图层入口改为“议员”“立法机构区域民代”。
- 立法机构区域民代仅显示区域选区，移除其他三类分图与分图外框、标题；沿用县市导航与返回。
- 图例显示当前范围区域选区数量；全台73区，县市按实际数量。资料表、全台颜色汇总与导出同步仅取区域选区，已有其他类别数据保留但不参与显示。
- 新增单图、无分图框/标题、73/8选区数量和导出回归。

## 2026-11-10 历史数据第一阶段

- 将2022县市长、县市议员、乡镇市区长整合为统一历史工作台，新增年份、选举类型、县市、地图层级和指标筛选，以及结果地图、候选人结果、选举概况三个视图。
- 2022快照升级为版本2实体模型：3场选举、441个选举区、2280条候选记录，并保留旧版兼容行、稳定ID、官方当选标记、原始名称、来源网址和SHA256校验信息。
- 县市议员采用中性底图与党徽/席次数徽章，区域、平地少数民族、山地少数民族可分别查看；全部类型概况不合并投票率。
- 候选人表支持搜索与政党筛选，当选仅使用官方标记图片；县市长可下钻查看乡镇市区得票领先分布，避免把地区领先写成当选。
- 历史SVG/PNG文件名包含年份、类别、范围和指标；CSV同时输出规范名称与官方原始名称，并防止表格公式注入。进入、退出历史模式不改动预测与自由填色方案。
- 数据快照、几何拓扑和108项Node回归检查全部通过。当前执行环境缺少Playwright且限制Chromium进程套接字，新增浏览器断言已提交，待CI或具备浏览器权限的环境执行。

## 2026-11-16 质量审计与自动化更新
- 官方2026候选人公告监测/只读比对：scripts/audit_2026_official.py、tests/test_official_2026_audit.py、official-2026-candidates.yml，来源白名单与跨轮监测状态缓存，官方证据确认前不更改候选人与预测。
- 1992—2004边界审计：history-legislative.js记录精度及来源，scripts/audit_legacy_legislative_boundaries.cjs验证所有142个选区，1992参考年份为1995；缺少当年地籍图不假定轮廓精确。
- 视觉回归：tests/visual-regression.mjs及visual-regression.yml，比对上一版与新版的桌面、移动端与SVG导出像素，并生成Artif​​act差异截图。详细流程见docs/audits/2026-candidates-boundaries-visual-qa.md。

## 2026-11-16 资格审定与正式结果接入

- 中选会10月16日资格审定复核：县市长81/81逐人匹配，直辖市议员605、县市议员887人与中选会合格人数对账，10名审定资格不符的议员ID均排除，独立CI通过。
- 2026开票结果导入器已就绪：2051名候选人空白号次与票数模板、447个选区的席次/候选人对账、乡镇得票与总票对账、正式来源/日期校验、妇保异常警告、投票日前禁止发布、正式认证状态保护；生成的数据仅在--publish时写入历史数据文件。
- 历史数据在manifest标注published且载入的2026数据结构完全有效时才会显示2026，当前仍为awaiting_results；2022与用户保存的预测不受影响。
- 2026年11月17日议员、县市长正式名单公告之前，不能将10月16日资格审定和第三方号次视为已逐人核实。


## 2026-11-16 forecast archiving and final election preparation

- Created separate archive model/UI, local snapshot storage and JSON import/export; editable forecasts are preserved unless a user confirms restoring a snapshot. Source-gated official outcome comparisons will export JSON and PNG reports when results exist.
- Added source-backed 2051-candidate blank official review CSV to CEC monitoring workflow. Qualification review remains distinct from November 17 candidate and ballot-number announcements.
- Added verified mayoral ward/town turnout CSV ingestion with candidate-vote and ballot reconciliations. Unavailable local turnout is not inferred.
- The 2026 historical result publication manifest remains awaiting_results; existing owner-only history permission and user predictions remain unchanged.

## 2026-11-27：v128 折线图图例与交互
- 图例增加可键盘操作的勾选框及显式勾选状态；同组历史县市子图联动。
- 全站折线共用纵轴缩放、拖动、复位和悬停突出逻辑，覆盖得票率、得票数和指定政党席次。计数默认上限留白并保留整数刻度。
- 导出保留当前显隐与勾选状态，移除临时悬停淡化及加粗。

## 2026-11-27：1994年议员县级统计独立核验与身份口径修复
- 从花莲县官方统计年报（表3-9）核验第十三届议员：选民238,125、投票151,724、有效148,031、无效3,693、候选人84（男70/女14）、当选33（男27/女6）。与仓库10个选区所有同口径字段逐一相符。
- 从原台南县《99年统计要览》表3-9核验第十三届议员：选民707,461、投票566,668、有效556,192、无效10,476、候选人97（男83/女14）、当选50（男43/女7）。与仓库10个选区所有同口径字段逐一相符。
- 来源证据单独保存于 sources/history-1994-hualien-council-profile.json、sources/history-1994-tainan-county-council-profile.json；合并进入1994议员资料的 verified_county_profiles，并新增逐区数字、候选人性别及当选身份合计一致性检查。
- 修复1994年基隆市混合区域/平地少数民族选区的县级投票率不应统一归为“区域议员”的问题；彰化县8个纯区域选区的官方县级补全逻辑保持不变。
- 本次为独立来源核验，不将已经存在的逐区数字计入新增缺口填补数量，不擅自把县级合计分摊到未公开逐选区资料。1994乡镇市长及金门县议员逐人结果仍需持续核查。


## 2026-12-05 花莲县1990议员续接
- 补入县级四项投票统计及候选/当选男女合计，见 `sources/history-expansion/hualien-1990-council-profile-review.json`；原图、逐人及分区票仍待补。5项数据算术检查通过；新增2项回归，待CI。未改变地图、其他届次或现有缺口分母。


### 2026-12-05 南投、云林1990原始档案整合
- 整合蛋卷PR #49研究证据：南投37名当届议员姓名、原印性别和7区分组；云林43名当届议员姓名（含正副议长）；口湖乡四项投票统计、公布投票率、当选杨保雄及候选人数汇总。口湖原年报文本再次核对，截图未取得；不作县级统计或完整候选票表。四个1990议员非当批投票地区改为不适用，保留1989/1994任务。
- 接入数据完整度详情与来源链接，保留原始研究JSON/CSV、哈希、页码及原名，不改地图和候选结果计数。六组结构与数值检查通过，新增4项回归。详见 [专项审计](reports/history-expansion-1990-nantou-yunlin-integration.json)、[扩展任务补充](reports/history-expansion-1990-task-supplement.json)。1990扩展资料单独列账，未重算原有定期选举审计分母。待全站CI验收及部署。


### 2026-12-05 1989年两市议员档案
整合研究PR #51/#53：原高雄市6区94人原印票表及43名当选姓名独立核验；保留两处姓名和两处票数异文。台北市5区51名市志当选人、6妇保席、16旧行政区、北投四项统计；100候选人二手票表未升格，投票总量差38保留。新增1989完整度选项及原始证据详情，未开放未核地图。审计 `reports/history-expansion-1989-municipal-council-integration.json`，27项续核任务 `reports/history-expansion-1989-municipal-council-tasks.json`。原图复核接口失败，保留交接原图哈希。新增2项专项回归，待CI。另：PR #52已经全部回归通过并合并37c70c6f；原始研究PR #49成果保留。


### 2026-12-05 原桃园县1989–1990早期选举
整合蛋卷PR #54：1989县长、1990议员、1990乡镇市长三份县级四项统计（12值）及候选男女汇总，县长已有四人票合574198；省议员132个印刷比例（66格与旧票对账、66格新增比例）独立显示，不反算绝对票。1989增额民代新八票种县内统计保留研究档，九类与原合计闭合，区域四项与旧表相符，不计为新增重复数据，不把各票种合计称为去重人数。暂不接入增额民代地图或主工作台。详见 `reports/history-expansion-taoyuan-1989-1990-integration.json`、`reports/history-expansion-taoyuan-1989-1990-tasks.json`；原始图像哈希保留。3项回归新增，待CI。该分支继承1989两市议员PR #55，须按依赖验收后合并。

### 2026-12-05 原台中县、市及花莲早期档案续接
整合蛋卷 #56/#58/#61：原台中县三场县级四项统计12值，原县55名、原市43名届期议员名册分列；清水、龙井、大里、西螺、光复五地乡镇长当选线索，清水5名候选姓名与当选人20,218票。花莲1990既有12项统计补原图复核，新增10区33名正式当选人姓名及性别、17条明确推荐（非全体候选票表）。1989花莲增额民代合计证据保留，不重录旧票数。原台中乡镇长日期原印2月20日，依中选会及地方志采用1月20日；台中和西螺年报原图未取得。统一早期地方选举网页与自动审计加载器，修复审计漏载花莲、南投、云林、桃园及1989两市议员；新增字段任务，未开放未核地图。详见 `reports/history-expansion-central-1989-1990-integration.json`。

### 2026-12-05 花莲县1994正式当选名册独立复核
整合蛋卷 #62。议事录印17–20页33名当选者与现行84候选人、33当选档案核对，32人姓名/选区/性别/正式当选相符；第5区原印曾玉蘭与现档2号曾玉霞（1,618票）异文保留，待当届选委会登记及票表裁定。新增逐人独立核验与来源冲突任务，不修改生产票数、姓名或席次，不把当选名册视为全体候选票表或把党籍视为推荐。见 `sources/history-expansion/research/1994-hualien-council-roster-check/reconciliation.json`。

### 2026-12-05 花莲县志及台东县六乡原表续接
整合蛋卷 #64/#66：新增1989花莲县长、1990乡镇市长县级四项统计8值；县志明确陈清水谋求连任。台东东河、海端、金峰、太麻里、大武、鹿野六乡四项统计24值；前三乡一名候选人且当选名与县志一致，分别可归属4,266、1,253、1,276票及男性。鹿野县志龚有恆与乡年报李仁生异文保留，4,156有效票不归个人；兰屿异文也进入独立任务。东河原印49.06%与实投49.05%分开。1998花莲区域民代13乡镇78票格和52统计格加入现行数据独立出版物核验；原印107995与闭合107994并存，不覆写票数。1989省议员、1991/1996区域代表已有四项对账和日期异文保留研究档，不重复入库。县级/分乡数据分别显示，未开放未核地图。大武、鹿野原图未取，其他原件哈希继承研究交接。新增3项回归，详见 `reports/history-expansion-east-1989-1998-integration.json`。

### 2026-12-05 台东市、关山镇1990及1994统计
整合蛋卷 #68：1990台东市及关山镇四项统计8值、1994关山镇四项4值，合计12值；原有四条当选姓名增加年报同名证据，不重复名录。保留台东市原印65.51%／实投65.50%、关山镇原印61.35%／实投62.77%。1994台东市数字仍缺；关山1994仅补部分档案，候选票、号次、推荐、现任仍待核。1994来源与运行时部分档案同步，关山镇任务索引与覆盖计数更新，223个缺完整候选票表不变。详见 `sources/history-expansion/research/1990-1994-taitung-city-guanshan/municipal-township-statistics.json`；新增2项回归。

### 2026-12-05 澎湖1990同期刊物逐人票表
整合蛋卷 #69：县议员六区29名、乡市长六区13名（共42人）的同期刊物逐人姓名、号次、得票、当选标记；25名当选人与原县志吻合，41名无异文性别，吕春茶保留男／女异文。县议员六区42,785有效票与候选票全部闭合，裁定县级有效票42,785，保留县志原印24,868；七美两名候选人817及881票，与有效票1,698闭合，不沿用原志一名男性候选人。同期刊物非当届选委会认证清册；党籍栏原字保留，正式推荐、当届现任及乡市长四项统计仍待核。网页数据完整度与统一审计共用档案，不重复累计原19+6当选人及12选区，不开放未经核实地图。新增3项回归。见 `sources/history-expansion/research/1990-penghu-period-election-tables/candidate-return-tables.json`。

### 2026-12-05 1991代表十县市公报及澎湖1993—1994同期核验
整合蛋卷 #71/#73/#74。1991代表十县市11区域选区68条、两类少数民族9条，共77条当届官方公报登记记录（10女67男），65条明确登记推荐、7条原印无／无党无派、5条空白；与既有二手暂存姓名、号次逐条匹配，不重复增候选或地方席次。许家琛国民党推荐／二手无党籍与杨荆生刊后撤销资格线索待正式原件裁定；张有德两份公报空白／无并列。澎湖1991区域5个县级票值和2名当选报道独立核验。1993县长、1994省长和省议员共54个分乡票格，43相同、2逐所复算支持现值、9待裁定；9个县级票值均吻合，12个分乡选举人数中7同、5异文。1994乡市长四条明确连任报道和六人就任姓名增加出处，不重复入库既有结果。统一网页及审计保留未裁定异文，不改生产票数、不以投票前公报当作最终认证票表。原图哈希继承交接，本轮未重新下载。新增3项专项回归。详见 `reports/history-expansion-1991-1994-bulletin-crosscheck-integration.json`。


### 2026-12-05 1991代表苗栗、南投、云林公报续接
整合蛋卷 #75，三县6区43条当届登记证据：苗栗14、南投15、云林14；原印性别43条（12女31男）、明确推荐39条、原印空白4条。42条姓名号次与既有二手暂存相符，南投第1区6号朱柯銚／朱阿銚异文保留，进入统一冲突审计。与 #76 的77条分开计，不增加已有候选数、席次或正式票数，不推定投票日现任。来源图像哈希继承研究交接，未重新下载原图。接入网页完整度与统一审计，新增专项回归；正式结果与边界仍待核。详见 `reports/history-expansion-1991-central-three-bulletins-integration.json`。本批测试部署以实际CI为准。


### 2026-12-05 1991代表原台中市县、桃园、彰化公报续接
整合蛋卷 #77/#79：15区99条公报登记记录，原台中市17、原台中县28、桃园26、彰化28，姓名号次与旧暂存全符。原印性别99条（10女89男）、明确推荐92条、原印无2条、空白5条。台中市县6区29个乡镇市区当届文字范围与既有参照逐项相符；原台中县4区应选4、2、4、3名共13席，原市两区不推名额。文字范围不是历史测绘几何；原图哈希继承研究，未重新下载。独立公报证据接入网页完整度与统一审计，保留生产票数、当选、现任、原跨届参照和地图不变。详见 `reports/history-expansion-1991-west-bulletins-integration.json`；验收部署以CI实际结果为准。


### 2026-12-05 1991代表原台南市县公报续接
整合蛋卷 #81：原台南市17、原台南县20，共4区37条公报登记证据；34条姓名号次一致，37条原印性别（5女32男），34条明确推荐、2条原印无、1条空白。涂韶芳／凃韶芳、涂昇佐／凃昇佐、宋照光／宋煦光三处保留两值，后者有后期官方履历支持，待当届最终清册裁定。原台南市两区7个行政区范围成员吻合，二区排列次序不同，不认作几何冲突。原图哈希沿用研究档案，未重取原图；不改变正式结果、票数、现任、席次或地图。网页与统一审计共用证据；详见 `reports/history-expansion-1991-tainan-bulletins-integration.json`。


### 2026-12-05 1991代表屏东及原高雄市公报续接
整合蛋卷 #82：屏东20、原高雄市30，共4区50条登记证据；49条姓名号次一致、50条原印性别（5女45男）、42条明确推荐、3条原印无、5条空白。屏东第2区8号曹啓鴻／曹啟鴻保留两值，现用字有后期官方履历支持；原高雄市第1、第2区原称北区、南区，名称不当作边界。原图哈希沿用研究档案，未重取原图；不改变正式结果、票数、现任、席次或地图。网页与统一审计共用证据；详见 `reports/history-expansion-1991-pingtung-kaohsiung-city-bulletins-integration.json`。


### 2026-12-05 1994省议员原件身份裁定及新竹市少数民族分区票
整合蛋卷 #92/#93/#94，正式生效采用当届公报纠错：周清玉、郑锦绒性别男→女；邱茂男、邱镜淳、谢三升、刘文雄、张温鹰现任否→是。原镜像与政大逐人表原值不覆盖；独立正式裁定资产经统一加载器生效，同步候选及所有重复层级行。区域女性29→31、当选15→16；全票种现任标记34→39，原12处任期冲突余7。新增新竹市三行政区两类少数民族21笔候选票（1原印0），合计173及131，原表下注误引保留；不推断选民、实投、无效票或地图边界，不将地方票计作额外席次。附原件链接、哈希、证据及回归；本轮未重取原图。详见 `assets/history-provincial-council-1994-adjudications.json`。部署以实际CI为准。


### 2026-12-05 1989新竹市省议员与1996代表政大分乡票
整合 #95 新竹市志两类少数民族市级7个候选票格、8个投票统计字段，另核区域3人票数及10条原印性别；市级地方报告不产生额外法定席次，保留空白推荐栏及现任待核，无三行政区票表。整合 #89/#90/#91 分乡票部分，56区369个报告地区2726个已刊政大票格与既有镜像完全一致，屏东3格两来源未刊，保留独立核验任务，不当作原印零票；原地名映射不改。三PR的身份、现任及法定范围其他证据仍待正式裁定，不重复核验已完成分乡票。新增正式专项结构化资料、统一覆盖和审计、专项回归；原图与网页哈希沿用研究，未重新取得所有原件。详见 `sources/history-expansion/provincial-council-1989-hsinchu-city-reporting.json` 及 `reports/history-expansion-1996-assembly-nccu-town-verification.json`。上线以实际CI为准。


### 2026-12-05 新竹市1989／1993市长原表补录
整合 #100：1989市志转录当届选务实录，4号次、4性别、2明确推荐、3明确落选、有效135070及无效4270；已录选民198937、实投139340、四人得票与童胜男当选不重复入库。保留原二手施姬美／莊姬美异文，市志支持前者；两处推荐空白、现任待核，不使用1990年后三区拆分。1993童胜男登记职业市长且投票日处于第三届任期，政大典藏交叉佐证，正式现任否→是；同步县级及三区四条票行，票数、席次和其他候选人不变。保留市志正文投票率误引及原值，依据原始整数复算。资料原图哈希沿用研究，未重取选务实录原件。正式裁定资产 `sources/history-expansion/mayor-hsinchu-1989-1993-adjudications.json`；缓存、网页完整度与回归同步。部署以实际CI为准。



### 2026-12-05 新竹市1990议员完整票表与1996代表山地性别裁定
整合蛋卷 #101/#106：1990新竹市五区49人（24名新姓名、25名原当届名册补逐人票），135,786有效票、3,017无效票，五区四项统计与法定8/4/3/6/4席、妇保1/0/0/1/0。23项明示推荐，26项待核，49项投票日现任待核；市志转录原印异文保留，郑万信依专门当选表及法定席次裁定未当选，第3区／全市选民裁定25,769／199,271。姓名异体沿用原名，未重取底本。网页完整度及统一审计共用五区票表，不开放未核历史地图。1996代表山地5号冯宝成据当届公报、政大原表性别女→男，原镜像原值保留，正式加载器同步候选及票行；12人逐票、6当选标记独立核验，14个地方链接无资料不填零，山地现任冲突不裁定。研究原档及哈希随提交，新增专项回归，发布以实际CI为准。


### 2026-12-05 1991／1996代表法定妇保共享组
整合蛋卷 #109/#110：按1991及1994公布的当届法条、既有逐区席次交叉对账。1996年25县市56区228席依法计算20名区域共享妇保；名单按党和票种计算不分区7、侨选2，会议原件2组，其他保留独立配额原件核验。1991年四县17区原件席次支持6名；其余21组39区暂算13名，全域19暂算，名单不分区8、侨选2暂算，均不冒充最终原件。两届平地山地均不适用，未知不填0。县市共享值不复制到分区，正式当选及历史地图不改；完整度、结构化记录、任务库同源，保留原始研究文件及哈希。见 `reports/history-expansion-assembly-legal-quota-integration.json`。以全站CI及发布实际状态为准。


### 2026-12-05 1994省长、省议员政大直接核验与1996平地南区补选
整合 #104/#107：1994省长21县市336乡镇1677原印票格、五人总表，另新竹市志20票格16统计字段；3未印零保留既有官方来证，澎湖白沙68/65异文继续待核。1994省议员176人得票当选、3156原印分乡票、1342原印统计格，12未印零与2未印无效票分开，7项旧性别／现任异文不恢复。以上是独立直接来源核验，不重复增加票数。新增1996-05-12省议员平地南区补选（林正二当选、郑玉昌落选、44,337选民、16,507实投），官方会议证实，未知票数/身份/有效无效/范围保持null，通函九县市不当作地方法定选区或额外席次。专项补选审计独立于四类补选目录与定期选举，保留1998宜兰。沿用研究原件链接和哈希，未重取全部原图；新增专项回归，测试后发布。



### 2026-12-05 新竹市1994议员选区范围与四人现任
整合蛋卷 #102。市志印895页转录1993-11-29省选委会公告，五区历史范围、26席与两席妇保对账；补前四区文字范围，保留其为东区或北区的部分，`scope_names` 不填整个行政区，不作测绘几何或里级票图。四人许文河、黄鸿铭、方应臣、何明辉当届登记职业明印市议员，正式现任空→是；李黄锦燕原值不改，另外六人仍未知。26名当选者票数与已有档相符，三地四项统计为既有分区合计、不计新原始票表。原始档不覆盖，加载器按号次、姓名、票数、席次和旧值检查后应用，统一完整度同时识别文字范围而不冒充完整乡镇票。原图哈希继承研究、未重取底本；详见 `sources/history-expansion/research/1994-hsinchu-city-council-scope-incumbents/`。上线以实际CI为准。

### 2026-12-06 四届立法机构民代现任裁定
验收蛋卷 #205；1995、1998、2001、2004四届1,570名候选人原档同源对账（姓名、推荐、性别、当选一致），不重复导入 #203。2001年8项现任否→是（区域1、平地3、山地4），采用当届原档Y及第4届实际任职证据；7人直接复阅个人页，杨仁福采用官方检索快照和国图连续任期佐证。5项冲突、2项原码0保留，7项来源任务仍开放。统一候选元数据和缓存版本同步，票数及席次不改；原ZIP未重取，新增运行时回归。详见 [reports/research-handoffs/20261206-legislative-incumbency-acceptance.json](reports/research-handoffs/20261206-legislative-incumbency-acceptance.json)。

## 2026-12-06 第二批研究验收（#207、#208、#209）
- 1995/2001 五项投票日现任修正，两项原档0维持原值而不将0解释为否；保留公报、任期、原值和裁定。五项精确候选键核对，候选票和当选标记不改。
- 原高雄市五届十个选区的55项书面行政归属和1998年25人原票表，原高雄县2001年112项统计及84票格补证；434人总票对账去重，#203的39格非正式运行缺口，不重复录入。书面范围不是矢量认证。
- 本轮主聊天直接复阅1998原高雄市一区扫描、蔡式渊官方经历与叶耀鹏大事纪文本；若干原公报截图失败，沿用蛋卷逐页指纹和原件读值，未重新下载官方ZIP。完整来源任务仍保持开放。定期选举与补选分开。下一轮优先复核1996代表名单及早期地方完整票表。

## 2026-12-06 续批验收（#210、#212）
- #211首轮CI：1050项测试1049通过，唯一失败为新测试错误对比底层郭素春32138与正式运行32155。改为独立进程恢复前值并比较同一运行管道的全部候选票与当选标记；不覆盖历史票数。
- #210：1995/1998原高雄县56个县乡报告行、224项四项统计，逐地票合计闭合；证据已纳入四个任务，其中两项为广义地理核验，不认证矢量。
- #212：1994连江县四乡议员选举人2000/711/394/423，全县3528；另票种乡长3514。9名当选原印票数补证；旧交接3588的误读已在原交接后段纠正，不重复修改正确的正式值。五个任务补证，实投、无效及落选名录仍开放。
- 本轮未重新取得报纸及两届纸本原件，保留研究原件链接、页码、指纹、逐行转录和验收脚本。只有CI实际通过后才宣布采用及上线。

## 2026-12-06 南投县政府统计年报整合（#213、#214）
- 三组县级统计：1989县长4项、1990议员4项、1994议员3项（有效票原有七区合计独立复核）。1994县级profile按现有接口纳入，21个选区字段不分摊。1990当选男女28/9与任期名册29/8的冲突明列；无新逐人票。
- 50组已有统计、200项对账证据归档，其中定期41组、补选9组，分别记载，不重复录入。1995年区域民代年表日期原印12-03，正式投票日12-02；保留原印异文，按既有场次比对。研究脚本使用官方XLS指纹；本轮主聊天未重新取得RAR原件，不宣称独立重读。
- 研究台账、运行接口、缓存及专项回归更新，待CI通过后合并并触发统一审计与任务库自动刷新。下一批#185、#191及其他早期选举证据。

## 2026-12-06 南投2005议员证据验收（#215）
- 主库66名参选者、37名当选者；县刊转录37名当选者按选区及原文姓名逐键匹配，性别、票数及18项明印推荐无差异；现任29、当选现任22一致。19项未印推荐不作认定，姓名异文不改。
- 七区现有运行时妇保2/2/1/1/2/0/0已正确：区域五区按法定规则，两个山地区已有零名额共享组。因此新增生产数值0项，新增书面范围与核验证据；不把原始分片null误判为运行缺口。三项任务仅补证、保留未核维度；原县刊PDF本轮打开失败，采用蛋卷原件转录与指纹，不宣称独立重阅。主聊天直接核对2002年中选会函释。

## 2026-12-06：2009/2010议员选举证据验收（#217—#219）
- 2009年17县市144区、592席与102席妇保；2010年五市69区、314席与58席妇保。213个文字范围一致；新竹市五区120条里名归属复核；共享妇保按组去重，不重复补值。
- 2009年935名正式候选人、592名初始当选人、598项明确推荐逐键复核，144区票数闭合；2010年314名初始当选者及269项明印推荐相符。桃园与新竹三个无姓名留号空栏不计入正式候选人数。无生产数值变化。
- 66个县级边界、来源与地理任务追加分维度证据，仍保留未核维度；不把书面范围等同于矢量核验。直接查阅两份法规库公告；原扫描页码和指纹沿用蛋卷。三个研究包及复算脚本随本批保存，新增专项回归验证三个脚本。统一审计与任务库由合并后流程刷新。

## 2026-12-06：1996年代表台北市现任与名单回述验收（#185、#191）
- 政大逐人表直查，台北市第一选区3号蔡重吉、5号曾宪棨、第三选区2号吴茂雄三项原否裁定为是；6项反向冲突保留原镜像并显示待核，刘正文原是补证。原值、来源和导出行同步保留；原始汇总不反推个人。
- 中选会第254次会议印20–21页直读，四组83席、16人（含12名女性）原始当选回述对账；第225次印12–13页另证王智初始当选及一审，终审未取，不改当选结果。只增加证据，不重复席次；完整正式公告仍待核。主聊天打开一、三区公报截图，细字采用蛋卷转录；会议PDF截图失败，以可提取正文核验。


## 2026-12-06：2010新北、高雄市议员候选原表验收
- #228/#229：两市27区276名候选人、177项明确推荐；现有候选票、性别及区内有效票复算，保留原印空栏、字形异文。高雄第9区15号苏炎城原始当选经2010-12-06市议会当选公告复阅确认，维持正式数据，不误采地方实录否值。
- 只补独立来源证据，不重复录入得票、名额或候选人。不将此证据视为现任、分乡明细、几何或补选核验。原件页码与哈希沿用研究转录，主聊天未重新取得原扫描；新增2项专项CI，正式采用以CI为准。


## 2026-12-06：2010台中、台北、新北分行政区票表验收
- #222/#223/#224：议员210组分行政区小计、1481条候选票及840项统计；新北市长29组58条候选票、116项统计。台北103名候选人原始清册及台中137人选区回加另核。台中资格撤销按实际参选名册处理，五都48组性别与推荐聚合不作为个人现任认证。
- 不重复增加正式数值；只追加来源证据和任务台账。原件指纹及页码继承研究，未重新取得原件。三项专项测试纳入CI；发布以实际CI为准。


## 2026-12-06：2009县市长乡镇市长、2010台南议员高雄市长原表验收
- #220/#226/#227：2009年228场选举524名候选人、62名签章公告当选人、31组县级统计、96组现任汇总；2010台南18区130名议员候选人及74项明印推荐，高雄市长38区114条票和152项统计，议员市级两项统计8值。2009恒春撤销两号不当作零票候选人，台南山地第18区误植不覆盖正式值。
- 只增加来源证据，不重复录入；现任汇总不代替逐人身份、县级不代替乡镇级、文字范围不代替几何；定期选举与补选分开。保留原件指纹及页码，主聊天未重取原件。三项专项复算并入CI，发布以实际结果为准。


## 2026-12-06：2010地方选举待核实维度专项结案
- #230/#233/#234/#235研究包并入；结合已验收#218/#222—#229，拟结案11项独立核验任务：台北、新北、台南、高雄议员4项候选来源；台北、新北、台中、高雄议员4项地理票表；新北、台南、高雄市长3项地理票表。未核几何及个人现任不随之结案；台南议员分区票及台中议员原候选全字段仍开放。2009原台北县不借用2010数据。
- 新增四项原始票表复算及核验维度合同测试；独立证据见 `reports/research-handoffs/20261206-2010-verification-dimensions.json`。主聊天未重取全部原扫描；不重复改写正式数值。实际发布以CI和主分支审计为准。


## 2026-12-06：2009定期选举原始候选来源专项核验
- #219/#220 原表合计935名议员、54名县市长、470名乡镇市长候选人，372场/区，48个县市类别来源核验任务。完整原表号次、姓名、性别、票数及当选对账已通过；拟结案44项候选来源，保留南投/苗栗议员、云林/嘉义乡镇市长4项现任或资格异文。不推定地理票表、个人现任和历史几何，不混补选。
- 独立候选键与原始清册严格匹配；原件页码、指纹、政大异文与任务ID详见 `reports/research-handoffs/20261206-2009-original-source-acceptance.json`。未重新下载所有原件；正式结案以实际CI及主分支自动审计为准。

## 2026-12-06：2009来源验收与2010核验状态修复
- #239 全套CI通过并合并；自动审计确认44项来源核验任务退出活跃队列，待核实4564、总任务6258（原4608、6302）。4项保留，未核现任/地理/边界不扩大。
- #237的11项证据已归档但运行矩阵仍未生效：合并届次同时含市长与议员，2010匹配仅按年份筛选，混入另一类选举。改按实际年份及office精确筛选；新增真实 loadCycle→prepareOptions→analyze→matrixEntry 端到端回归。不得直接改生成任务数；以CI及重新生成报告确认实际结案。

### 2026-12-06 嘉义县2005定期选举独立核验
整合研究 #240/#241：乡镇市长34名及议员56名候选人原始票表，18名及37名签章公告当选人；18乡镇72项及七选区28项必需统计与现库复算。仅拟结案乡镇市长来源/地理、议员来源三个维度，另三个任务保持开放；不认证空白推荐、个人现任、议员分乡镇票或历史矢量。原PDF本轮访问失败，沿用研究转录、页码和指纹。新增真实运行回归，CI及自动审计通过后确认实际结案。

### 2026-12-06 嘉义县2005议员分乡镇原表验收
整合 #244/#245：区域六区及山地第七区覆盖全部七区，独立核对216个候选人票格、144项必需统计；175个山地投开票所复算支持既有行政代码校正，37个未经校正票格存在错置，不重复修改正式票数。将议员地理票表维度纳入精确届次/名录核验，新增两份逐格复算回归；原PDF本轮未重新取得，历史几何及个人现任仍未独立核实。实际结案以CI及自动审计为准。

### 2026-12-06 嘉义县长2005原始票表独立核验
研究 #246：2005-12-03嘉义县长两名候选、18乡镇36个候选票格及72项必需统计与正式库相符；467投票所汇总与小计闭合。采用独立原件转录和指纹，新增实际届次及精确候选键核验；仅来源及地理票表两个维度拟结案，历史矢量、个人现任仍待核。原PDF本轮未重新取得，实际状态以测试和自动审计为准。

### 2026-12-06 澎湖性别裁定及云林四乡档案验收
研究 #236/#238：1990澎湖第1区12号吕春茶性别采用女，保留登记转载男、选后简介女及2005公报身份连结；县志两组性别汇总闭合，仍未取得当届正式清册。云林四湖乡新增四项统计（22221／12550／11713／837）及四湖、褒忠、莿桐、麦寮当选姓名，三乡统计继续留缺，林内任职不认作当选。保留口湖既有记录；原件本轮未重新下载。实际运行回归及自动审计通过后确认结案，不手改任务计数。

### 2026-12-06 原台中市2007议员补选共同汇报裁定
研究 #249：第7区平地少数民族补选，12月18日原公告列中区14、西区83名选举人；第1所共同票表97人、实投13、两候选11／2票，保留原印“中西區”与共同汇报，不拆票、不映射为单一行政区。七组分区楊壽推荐口径继承同场既有未获政党推荐裁定；不判断个人党籍。原件转录与指纹归档，原PDF本轮未重新取得。正式采用以回归及自动审计为准，补选与定期任务分开统计。

### 2026-12-06 原高雄市1991／1996代表原表验收
研究 #180：本轮重新打开《高雄市选举史》印刷134–137页及台湾省选务实录267页扫描。两届59候选票、29当选标记复算，1991第一选区黄丁全35155／39155异文维持正式公告39155；两区统计与11行政区文字范围一致。新增1991平地、山地市内8项必需统计及2项领票未投，独立展示不计席次。1996两区8＋7席、共享妇保1席原表证据；不关闭个人现任或历史几何。专项回归和自动审计决定正式结案；原高雄县不重复录入。


### 2026-12-06 宜兰原始票表与1994省议员同期当选证据验收
整合 #197/#198/#253/#183。宜兰1997县长2人及24乡镇票格、1998乡镇市长31人、1998议员69人、2005议员57人，共159人及37个选区/场次逐键对账；1998及2005议员各12区文字范围一致。1997县长及1998乡镇市长来源核验拟结案；1998议员第10区5号林正标4269票原册当选/政大未当选，6号陈正男4250票原册未当选/政大当选，原值及两源并存；未找到首次签章公告和后续裁定，不改标记、不关闭冲突。2005第8区5人原始当选及递补经第375次会议正文确认，其余索引转录不算完整原件。1994省议员同期图录79名当选者、24区应选数复核，非正式公告，不核落选者、个人身份或妇保。1997县长原页截图取得，其余PDF截图失败，采用可读文本与研究转录；省议员原扫描本轮未重取。只追加证据及两个来源维度，不改票数、不把递补当补选。详见 `reports/research-handoffs/20261206-yilan-local-provincial-winner-acceptance.json`。实际CI和自动审计决定结案。下一轮查1998宜兰第10区首次正式公告及2005完整签章原表。


### 2026-12-06 宜兰原件增量续批
蛋卷 #255/#257 新取得2001县长、2005县长及乡镇市长原件；增量37名候选、14场/区、84个分乡候选票格与生产库逐键核对通过。#257重复102名候选及24个票格不重复计入。#255取得2005县议员完整官方PDF、复核既有57名与12区范围，原先索引留存的证据升级（不再重复计57人）；本轮主聊天直接复阅三个首长选举PDF共六页截图，2005议员原PDF访问失败、依研究指纹及复核，不宣称重新下载。合计196名不同候选、51个场/区、108个分乡票格、1994省议员79当选者与24席次组，拟关闭6项来源维度；1998议员当选异文保留，独立投票统计、历史矢量及个人现任不扩大。须全套CI及自动审计通过后采用。

### 2026-12-06 宜兰2002两类定期选举原表验收（#259）
议员12区65人34当选、乡镇市长12场33人12当选逐键与main一致。原清册正文重新打开；乡镇市长第1页截图确认罗东镇陈淑暖号次空栏（保留现3号），其余截图访问失败，沿用研究指纹。议员第8区陈慧珠妇保标注及12区书面范围原表确认，非全区法定妇保或历史几何。只拟关闭议员来源维度；乡镇号次、个人现任、地理票表及独立投票统计不结案。正式状态以自动审计及全套CI为准。

### 2026-12-06 屏东1998／2002议员原表及政大交叉核验（#261/#262/#265/#266）
两届32选区198组乡镇、1305个候选分乡票格对账；792项乡镇统计789项相符。2002第9区地门乡正名为三地门乡，范围、票表、统计同步，票数不变；快照SHA-256及两份趋势来源指纹同步。#266追加核验1998年133名候选、16区64项和38组152项统计全部相符，10处纸本异文保留原值并按政大维持现行值。政大原页本轮重取失败，沿用蛋卷转录及指纹；原PDF此前正文可读、关键截图未得。不重复录入、不认证未获法定妇保及历史矢量。保留原研究包、专项报告与回归；CI及自动审计通过前不合并。接续：2005屏东#268/#270–273。

### 2026-12-06 宜兰头城2004年议员缺额补选入库（#259）
2004-02-21宜兰县第15届第2选区，曹乾舜4620、吴淑贞4042、林张秀娥3998票；唯一原表当选者曹乾舜。原清册PDF第1页正文已复阅，截图未取；沿用研究原件指纹。候选票合计12660非独立投票统计，首位推荐栏空白保留缺项；补选现任按项目补缺席位定义记否而非个人履历。法定名额公告、独立四项统计、正式推荐和历史矢量待核。新增唯一场次，写入可重建gazette原始资产；使用仓库实际共享审计与任务生成器重建JSON/CSV，保持其他场次不变。审计与部署以CI实际结果为准。

### 2026-12-06 屏东2005三类地方选举批量验收（#268/#270/#271/#272/#273）
2005-12-03实际投票，县长/议员归并2006批次。189名不重复候选（93+92+4），议员480及县长132分乡候选票格，728项四项统计与现值逐键相符；95条登记公报与已有记录重叠不重复计。38份研究文件、原表来源与指纹留档。乡镇首长620所明细7处差异和玛家乡古／胡异文保留；县长620所汇总闭合、余票.77异文留档。原乡长第1页图像及两PDF正文复阅，其他截图、政大原网页本轮未取，公报原图未重新下载。只验已核来源/分乡票与统计，不认证历史矢量、法定妇保或乡镇首长明细争议。正式票数不变，审计及发布以CI为准。

### 2026-12-07 1996年“国大代表”现任身份批量裁定（#279–284）
34名、16个当时县市、22份公报来源，逐区码、号次、姓名及原值核对；原始镜像false保留，展示、候选人及分乡行采用逐人证据裁定值true，其他票数、政党、性别、当选及选区不变。保留吴国重待核、原台北县汇总13与逐人12的差额；不关闭整县冲突或其他维度。六批原证据索引、转录及指纹归档于 `reports/research-handoffs/20261207-assembly96-incumbency-34.json`。本轮沿用蛋卷原件转录，政大逐人原网页及多数公报未重取，未独立复跑原件脚本。专项回归及审计按实际裁定人数计算，合并与发布以CI为准。接续 #274/#275/#277 屏东历届票表、#285–290 登记名录、#291–302 增额民代研究。

### 2026-12-07 屏东1993／1997／2001县长及1998／2002乡镇市长票表验收（#274/#275/#277）
五批共181名候选、69个法定场次、330个分乡候选票格、672项投票统计（含12项县级），全部逐键吻合。县长10人登记姓名号次性别与公报一致；乡镇首长171人政大逐人字段、66场概况复算相符。原始资料转录、页码、指纹、研究脚本保留于 `reports/research-handoffs/20261207-pingtung-five-returns-acceptance.json`；未重新下载原件，沿用蛋卷证据，非第二次核图。正式票数不变；按实际年份与审计合并批次区别接入，运行时精确绑定键值，乡镇长不重复拆分，不认证正式当选公告、历史矢量或县长现任及正式推荐。专项回归、生成审计及发布以CI为准。接续 #285–290 代表登记证据及 #291–302 增额民代研究。

### 2026-12-07 1996年“国大代表”独立登记名录验收（#285–290）
六批196名当届登记、35区，加原台北县既有33名当选，16县市229名候选成员逐键覆盖完整；拟关闭16项独立名录维度，不关闭票表来源、当届现任、正式推荐、历史边界及宜兰张庆文性别异文。原印30处空白保留，無黨無派原字保留；本轮复用原件转录与指纹，未重取全部PDF。见 `reports/research-handoffs/20261207-assembly96-registration-285-290.json`；实际CI及审计通过后确认结案。

### 2026-12-07 十二场区域民代补选逐所及正式公告验收（#325/#326/#327/#329）
四批2655所、1503村里分组、815项选区与分乡核心值逐级复算一致；2009云林、2013台中范围及当选公告，2015同日五场正式当选公告均对账；金门82所及屏东17乡镇和全区200项男女登记原值不当实投。保留跨村组及大里部分范围；南投同件不算独立来源。未重取原件，不重复录入正式票数、不改变核心缺口或几何。证据见 `reports/research-handoffs/20261207-byelection-325-326-327-329-acceptance.json`，CI和部署以实际结果为准。

## 2026-12-14 主 Chat / 蛋卷协作 v2（正式发布候选）
#896 已合并 main 85cd1448b198c6e72cd2ccea4ca6fb607c28b547，release-ready、compare-visuals、verify-live（49138363630 精确公开文件与实际浏览器）及性能核验成功；#893/#894 已关闭，研究#885/#882剩余原图、准确边界及范围核验仍开放。本次只校准两个台账发布状态，不增加票格。
#900 已并入唯一 release/20261214-collaboration-v2，候选固定 db7ef79894e1307738e755351eac4eab877a4719，专项CI 49139081509 成功；非release对main的旧release-ready失败为预期拒绝。新协议、研究包模板、状态事件校验、积压检测、原件SHA比对、只读计划、批准后隔离生成候选文件、Git冲突预检、精确证据blob检查、效率统计和可信基线轻量研究检查已提交。共享控制台#901。444个开放PR快照（423标题为研究，非任务数），采用stop_new优先消积压。#641/#642已有证据JSON精确一致，补归档4个原交接及验证脚本blob；不重复计算此前正式入库的八项统计，不关完整票表缺口。
正式 release-ready、compare-visuals、Pages和线上核验尚需实际检查；Main Release Protection 不改，不开启auto-merge。原件抽取自动重放及大规模专用导入器、全部legacy PR任务键/证据迁移、真实采纳率和验收时间样本仍待完善。


## 2026-12-14 四市议员逐所原件独立复放与正式发布候选

基线 a272adc0；#895 629aaa2、#897 0291468、#898 a188ce7、#899 0a021ee 固定数据包，#903 和 #899 最新三市复放交接用于交叉核查。生成器重新取同一中选会ZIP并校验指纹，逐格与候选ID、原件行列、乡镇小计、最新上级票表及既有区域村里核对；通过才生成正式发布分支逐所文件和独立审计。实际两次原件复放及独立审计均通过（run 49190177884），正式发布分支生成提交 3b3ea968；116,408票格、20,276条所×票种记录；台中第4区160所1,440格仍隔离，#819重合范围不重复计。各票种现有村里统计、映射、准确边界均不改变。正式发布须生成器、最新head全量CI及线上核验均成功，未通过不计线上增量。


## 2026-12-14 #904 正式发布回执及高雄追加

#904 merge 595d304863c979d0d446ab2e885d4c3e0b757838；release-ready 49190475699、compare-visuals 49190475704、verify-live 49191541377 均成功，12/12公开文件一致且线上浏览器通过。实际新增线上逐所候选票格116,408、逐所四项记录20,276，村里票格/新映射/准确边界新增0；台中第4区1,440格160所继续隔离。#895/#897/#898/#899 的固定数据头、正式档案及复放凭证已吸收；#903 的候选产出由正式文件接替。研究未核范围仍按原任务追踪。

#819 高雄剩余固定 d787a3a，主 Chat 独立工作簿复放、确定性复验 run 49191520595 成功。新 release/20261214-kaohsiung-precinct-intake 基于595d3048，已生成29,653新增票格及6,267分票种所记录（run 49191972365，生成提交117aa4f2），旧四市记录逐值校验不变。不得在第二批发布成功前计为线上增量。#786/#831台北及#803高雄村里级缺口继续独立验收。


## 2026-12-14 三县市少数民族议员原印统计候选

#907合并43d2de0及线上49208949290精确24/24成功。#912独立复放通过，固定artifact16716335171生成896组无旧部分差异、3584四项统计，8组旧部分值差异保留，不覆盖；44组旧冲突仍隔离。489组无旧部分值、407组同值，不重复计作研究增量。独立补充层不增加村里票格、映射或准确边界，六个县市票种任务继续pending。正式发布前须运行全部门槛及线上核验。


## 2026高雄少数民族议员原印统计候选

#914 独立复放49210665670，固定artifact16716337759：589组/2356字段、1363所、1538候选票控制；190组无旧部分值、399组旧值相同；保留168组原印零与25组跨里。依赖#913候选版本，只追加两份统计分片，不改前六份及8组隔离记录，不增加逐所票、法定辖里或准确地图；221组未接入（含0635），两个正式村里任务仍待补。待最新main合并并统一发布。
