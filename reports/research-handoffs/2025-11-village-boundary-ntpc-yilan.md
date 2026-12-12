# 历史村里边界：2025-11 官方异动清单及壯圍乡法定异动

研究键 `geography:2025-11:nlsc-village-revisions-ntpc-yilan`，核对基线 `351396ae68c283161c39b53e7def451df0353222`。只新增外部制度证据、研究交接和不可默认比较的名单；不修改地图、正式历史身份关系、核心审计或网站。

- 国土测绘中心 [114年11月成果公告](https://www.nlsc.gov.tw/NLSC_Content.aspx?n=11987&s=334823) 发布于 2025-11-28，附件[行政区界线异动清单](https://ws.moi.gov.tw/Download.ashx?n=MTE0IO%2BmjjExIOaciO%2BoiOaUv%2BWNgOeVjOe3mueVsOWLlea4heWWri5wZGY%3D&u=LzAwMS9VcGxvYWQvNDA3L3JlbGZpbGUvOTY4MC8zMzQ4MjMvNjJjZjdlNjUtMjdlZS00ZjUwLWEyMDQtYTE3NDk0ZmE5Y2MyLnBkZg%3D%3D) 19 页，SHA-256 `d112f49bbc8784e4ca74d34dbde2d72fa553c33d3195c99f0926fc92984da469`。保留735条记录原村里名、乡镇和测绘代码、异动类别、修正日期及页码：新北28区726里（不含乌来）、宜兰壮围9村。修正日期不是当然的行政生效日；也不把「釐整」自动认定为实质辖区变化。
- 与主库 2024 领导人选举的原始单村里标签交叉核对：「同乡镇代码＋正式原文名」无歧义匹配 727 条（新北721、壮围6），另8条保留未匹配。其中新北5条（五股陸㇐、树林[獇]寮、中和灰[磘]、瑞芳濂新及濂洞）未强制同名配对；壮围3条是 2025 年 12 月新设村。这是标签对照，不是矢量边界证据。两套代码分别保存，不用字符串变换把代码视为同一体系。
- [壮围乡公所正式公告及附图](https://ca.hl.gov.tw/Upload/202510280957060707701.pdf#page=1)，壯鄉民字第1140005436號，2025-05-01发文、2025-12-01生效，SHA-256 `a3b66f9e9f483698ae17ee2467eefd72ad1a69618b742c02b185fb4c730a1ce9`。忠孝村拆成壮六村、顺和村，旧村撤销；美城村拆出美间村，原名原码保留但边界改变。公告另明列复兴转入壮六、过岭及功劳部分转入顺和、古亭部分转入美城。故不能按同名连接美城的跨届票，也不能把忠孝票全分给某一新村，或擅按人口分摊。附图是原件证据，但本批没有从图上制造矢量或假精度。
- 2026-12-12（UTC+8）原件取得。国家开放资料 130549 的 111、112、113 年向量直链本终端本轮均 HTTP 503；[国土测绘历史图层目录](https://maps.nlsc.gov.tw/pro/013_42_layer.html)可读但不当作已经取得历史 SHP。下一步优先借可靠的原始矢量对照边界；不因下载失败宣告无资料，也不因只见同名推断其他里未变。
- 复现：`python verify.py nov2025.pdf zhuangwei.pdf cec-65000.json cec-10002.json changes.csv`，需要 Poppler；后两份是基线 `assets/village-elections/2024-president-regional/{65000,10002}.json`。核验 735 唯一记录、726+9 分布与原公告相符；法律关系文件对照原公告人工转录，非票表或独立地理矢量。
