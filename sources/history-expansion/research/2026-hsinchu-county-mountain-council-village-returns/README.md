# 2026-11-28 新竹县山地议员第13、14区逐所、村里票研究

任务 `village-scope:council:2026:新竹县`／`2026-council-mountain:10004`，基线 `08207e7dad862cd39f1d7fdfa4b82b3429a114d5`。不重复 #773–775 一般票种及 #776 平地第12区，不修改正式资料、审计或界面，不合并、不部署。

- **新增逐所原表**：两区覆盖全县492个实体所，第13区349所、第14区143所；1,968项四统计；385所有选举人，候选人票表1,679格；另107所原表四项均零，候选票未抓取故保持 null。每所四项、票和、印载率，13乡镇小计及两区汇总均复验通过。
- **新增村里候选票**：[TaiwanVotes 山地原住民议员专档](https://www.taiwanvotes.tw/download/)有186个原列统计单元（含7个跨村里组合）、806个候选票格。按13乡镇、各区号次汇总与中选会开票表一致。该档是中选会资料的同源分发，不是第三方独立计票；四项统计未随村里表提供，不填0，不拆分组合。政大公开县市议员目录本次检查仅列至2022。
- **法定范围与正式当选**：[选举公告第7至8页](https://info.cec.gov.tw/vote2026/static/file/2074fdd683844689b5bbdfe0e3ac48b3.pdf#page=7)各1席、妇保0。第13区尖石等7乡市：8,213选民、5,741实投、5,619有效、122无效。第14区五峰等6乡镇：6,037选民、3,869实投、3,761有效、108无效。[正式当选公告第17页](https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf#page=17)为曾國大 Masaw．Moto 1,848、張益生2,092；中选会网页曾國大原值为 `Masaw･Moto`，保留两种点号形式，项目值只对照不改。以当届区号和号次绑定候选ID，不能用ID末码或村里领先判断正式当选。
- **地图与范围待核**：[当届初版设所PDF](https://web.cec.gov.tw/api/file/c5a7f6ba-2d08-4b58-9ea4-7fe941286b3f.pdf)给出各所的原住民辖邻和异动。官方02票种JSON省略竹北市，不能当作无该票选举人；不借一般选民范围代替。保留原印一般／原住民栏与页码；两来源票种专属村里名称相合的所可算研究小计，但不等于完整村里值，不直接用于地图或分票。注明“排除山地议员”的标签不参与山地获配范围；出现跨村／跨里时按原列合集保留。11/19变更公告只取得索引，附件仍待查。193个一般名录代码与项目2026-11-26参考图ID闭合，代码仅作定位，既不称已核实当届边界，也不证明跨年一致。
- **交接建议**：逐所数据可独立审核，村里原列候选票可按原刊范围审核；村里四项统计、缺失或冲突的投票所映射及当届几何仍保持待核。两类文件不能重复累计。各区定量缺口、原列标签比较见 `summary.json`。

## 文件与复验
`d13/`、`d14/` 分别保留原票数据、标注待核的研究小计、原列村里候选票、原件URL和SHA-256。`original-web-inputs.tar.gz` 归档网页、官方JSON及公开CSV；三个PDF从来源清单原链接下载并检查SHA-256。保存原始路由所号及票种，从空目录重放：

```bash
mkdir raw
tar -xzf original-web-inputs.tar.gz -C raw
# 按任一区 sources.json 补回 initial.pdf、legal.pdf、winners.pdf
for d in 13 14; do
  python verify.py raw MAIN/assets/history-2026.json "replay/d$d" MAIN/assets/map-villages-current-4.json "$d"
done
python check_bundle.py replay raw > replay/summary.json
```

`replay` 父目录需预先创建。原件为中央选举委员会当届开票及设所系统、新竹县选举委员会设所文件及 Taiwan Votes 的同源整理版（资料版本 20261204，2026-12-13 取用）。依[政府资料开放授权条款第1版](https://data.gov.tw/license)及[整理层 CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)注明来源。
