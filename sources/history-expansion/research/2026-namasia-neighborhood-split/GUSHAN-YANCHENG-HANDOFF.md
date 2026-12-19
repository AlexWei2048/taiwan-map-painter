# 同批补充：鼓山、盐埕 2026-07-01 邻级调整原件

任务 `village-geography:2026:64000:gushan-yancheng:2026-07-01`。两份政府户政 PDF 的物理页与单页页脚编号一一核实；脚本只提取行政区划前后表头、邻号和页码范围，**不保存街路门牌或住户字段**。相同的高雄 7 区调整批次，与那玛夏成果同行交审；不重复历史测绘目录、既有的投开票所或候选人票表。

- [鼓山龙水里](https://gushan-house.kcg.gov.tw/News_Content.aspx?n=6D06657E7BD15092&s=4E92F82DA194481D&sms=6B318E6C2997DF20)：465页，35个旧邻对应北美术馆里、南美术馆里43个列入对照的新邻，52条不同关系。旧14个邻对应多个新邻，其中第6、7邻的表列范围分别跨到两个新里；9个新邻涉及多个旧邻。不能拿原邻号或地址比例拆票。
- [盐埕慈爱、博爱里](https://gushan-house.kcg.gov.tw/News_Content.aspx?n=6D06657E7BD15092&s=80EFEAF552AFDD94&sms=6B318E6C2997DF20)：15页、13条不同的邻级关系；只证实所列部分调整至北端里，不能仅凭这份门牌原表判定未列范围或法定地界。
- 项目固定基线 `543cf6c1d99db264e580a6683e42df8df3ea1b08` 的 2024 领导人及2026市长、区域议员共9条既有选举记录，按当届区、里名称严格定位；相应票表的有效/无效及候选人票和复算通过。选举数据行的引用为审核导航，不是跨年一对一可比关系。6个2026分片引用保留原有地图参考代码，不把参考几何升级为投票日精确边界。
- 后续可扩充左营、楠梓、仁武、凤山的法定文件及邻级关系；本轮不改生产、地图、审计或线上资产。

复验：根据 `gushan-yancheng-relations.json` 链接下载两份 PDF（检查各自 SHA-256），取同一固定提交的 `assets/village-elections/{2024-president,2026-mayor,2026-council}-regional/64000.json` 各为 `<目录名>.json`，运行 `python verify-gushan-yancheng.py gushan.pdf yancheng.pdf <分片所在目录> > check.json && cmp gushan-yancheng-relations.json check.json`。需要 Python 3 和 Poppler；不必 OCR 或保存原始门牌文本。
