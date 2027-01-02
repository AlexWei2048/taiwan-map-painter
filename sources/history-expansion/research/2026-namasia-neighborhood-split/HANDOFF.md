# 高雄那玛夏 2026 分里：旧邻切分原证和既有票表关联

任务 `village-geography:2026:64000:380:2026-07-01`。不同于原有全国 NLSC 代码目录与 #801/#804/#805 票表研究：本批新增分里后的逐页邻级对照，只补地理证据，不重录、不拆分选票。

旗山户政所[生效公告](https://cishan-house.kcg.gov.tw/News_Content.aspx?n=4EAE6D6C2DD314EA&s=B21346E26F606739&sms=0269B6C93E109CA8)明确 2026-07-01 的旧達卡努瓦里分为達卡努瓦里及瑪星哈蘭里。[所附 11 页对照原表](https://orgws.kcg.gov.tw/001/KcgOrgUploadFiles/49/RelFile/9915/528842/02f116fa-1893-4c96-9fef-d63ebfc382aa.pdf)以页首登记范围为准，按邻级去重成8条，涉及6个旧邻；旧第3邻、第8邻各有两个去向，不按多对一或全邻转置处理。**未列出的门牌与旧第1、2邻不得从本表推断；不提交门牌行。**

- 旧制：项目 2024 领导人票表有分里前達卡努瓦里（1,328选民、726有效票）；旧票整个保留。
- 新制：公告有效后，2026 中选会现行名录那瑪夏区 380：達卡努瓦里001，瑪星哈蘭里004。逐项回查中选会原表 0009、0010 对应项目已收录的三票种、两里共六条，并对账各候选票和四项统计。玛星哈兰里有效票：市长417、区域议员21、区长391；与同名旧里的任何历史票不直接比较。票种辖区只在核实的三个票种内有效，不套用平地／山地议员票。
- 只证明行政变更及所列门牌的原表邻关系。参考地图编码不是当届精确几何；不以地址或同名同码画界、不按邻号比例分票。

## 复验

下载公告附件 `nam.pdf`、中选会[全台原表](https://vote.cec.gov.tw/home/assets/all.zip) `cec.zip`、[当届县市名录](https://info.cec.gov.tw/vote2026/static/json/dist/64000_deptLi.json) `directory.json`，以及固定基线 `c3cf04b3cd67ba14bf21cceaafc710b6b0b611e4` 仓库 `assets/village-elections/{2024-president,2026-mayor,2026-council,2026-township}-regional/64000.json`，分别保存为 `<对应目录名>.json`。逐页表头转录另存 `page-headers.json`，可用 PDF 渲染重核（原件比对 SHA-256）。
```sh
python verify.py nam.pdf cec.zip directory.json . > check.json
cmp evidence.json check.json
```
研究复验：蛋卷，2026-12-13。独立分支审核；不直接变更地图、网页或公开审计。
