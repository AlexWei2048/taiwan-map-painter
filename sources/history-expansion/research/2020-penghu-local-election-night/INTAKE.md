# #379：2020-01-11 澎湖县逐所验收候选

正式基线：`2c396d394eab4ea375094b10cec26cb37dc7d641`。原两份县选委会计票参考原件附于 original/，第1页是全县与六乡镇，第2–7页为逐所。原 PDF 由上轮实际重取，重取字节等于旧转录所记 SHA-256，本轮直接复用；`verify.py` 以两份原件分别对固定正式和实际 Pages 上级文件复放，产物逐字节相同。

- **领导人不再导入。** 正式 manifest 已接线：10016 县分片、2020-president-regional 逐所文件。两侧公开文件字节相同，119 所、96 个已有统计单元、357候选票格、476统计字段全相符；96 单元另与实际村里分片对账。
- **区域民代专用导入候选。** 119所、357候选票格、476四项，正式标识直接取固定 main 的 2020 澎湖第01选区及3个 candidacy_id。正式 manifest 尚无该届立法机构民代逐所数据集；现有6乡及1区四项由既有 turnout overlay 提供，不能因 contest 行的同名字段为空而重复导入。候选不填 productionVillageId，不认定法定逐邻辖区或准确历史边界，不派生新村里票表。
- 中选会镜像（已用固定版本再次取得同指纹）逐所的3候选票、四项、当届原印村里名称均与县选委会参考 PDF 逐键相同。审计不把中央文件和地方参考表宣传为非选务机关的独立第三方。政大/TaiwanVotes 同粒度尚未查询；不能将其称为无资料。马公0029 另列一张已领未投，不计入实投。其它立委票种不在本包。
- #384/#401 仅作既有上级来源核验线索，相关研究文件不要覆盖整个生产 loader；本次使用 #379 的原分支，新增仅区域逐所候选；不关已记录的广义来源或边界缺口。

## 复放

原 `verify.py` 从仓库根运行，先重取县原正文或使用本包 original/，其 `assets/history-{president,legislative}-2020.json` 及 `assets/history-legislative-turnout-2020.json` 从正式版本分别取 main/Pages。固定 CEC 镜像 `e1ddf82858b64ab41572e7dece0119d528d0c858` 的 `voteData/2020總統立委/區域立委/` 仅下载 elbase、elprof、elctks 三件；字节 SHA 见回执。不要下载候选人履历原档。把三份上级 JSON、领导人逐所、10016县分片和村里 manifest 分别置于 main 和 live 快照同名文件，运行：

```sh
python reconcile-intake.py evidence.json pinned-cec/ main/ live/ output/
```

结果为候选及机器回执；通用 JSON-pointer 无补丁，须由主 Chat 接专用导入、检查加载器并复验。研究包维持 researching，不代表已验收入库。
