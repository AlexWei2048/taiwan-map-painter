# 2026 花莲地方选举：344 所辖邻、泰昌里重列与吉昌村分设

- 日期：2026-11-28 定期地方选举。范围：县长、县议员、乡镇市长的设所证据；不新增村里长。基线 `351396ae68c283161c39b53e7def451df0353222`。与 #686（2022 县市长村里票）、#692（2026 苗栗选举人数）不重叠。
- 相关待核任务：议员 `dfb1158ba131fdf790698458`、县长 `0a98f0410e566b691bfad9fd`、乡镇市长 `24c59c9a2d5d408788f22f42`。本批提供地理证据，不关闭任务或修改正式数据。

## 2026 公告新增

花莲县选委会 [8 月 31 日公告](https://web.cec.gov.tw/hlec/article/64360)（花選一字第1153150189號），[原件物理页 2–21](https://web.cec.gov.tw/api/file/c842d6f6-3624-4d51-9935-d5cde9e36da5.pdf#page=2)：13乡镇市，344所，178个一般村里标签。90所明载整村里，254所明载邻别，共2,273个号码提及（2,272个不同的村里×邻号键）。两处合并单元格拆出的第二个原住民村里名属同一所，未另造站号：0247 长桥里／森荣里（p16），0323 东里村／万宁村（p20）；6条含山地原住民备注全部保留，不套用给其他票种，也不据此生成逐村得票。

泰昌里第14邻同时列于0304（原印 `1-10,14`）及0305（原印 `11-20`），[地方选举原件 p19](https://web.cec.gov.tw/api/file/c842d6f6-3624-4d51-9935-d5cde9e36da5.pdf#page=19)。[10 月 13 日同日公投公告 p21](https://web.cec.gov.tw/api/file/e2262925-0862-494c-b9f2-dd04091fca59.pdf#page=21) 仍双列；全344所乡镇、一般村里及邻别与地方选举公告一致，但属同一机关的另一程序，不能视为独立核验或选举更正。保留双列、禁止唯一归属和分票。此次检索未找到可裁定的地方选举更正，不等于更正不存在。

## 跨年核对

2024 领导人正式数据文件 `assets/village-elections/2024-president-regional/10015.json` 有177个单村里村名与本批对应；仅 2026 公告多出吉安乡吉昌村（0151、0152，p10）。[花莲县民政处公告](https://ca.hl.gov.tw/Detail_sp/9168049bedf440d584bd1b09a4fb2a81)确认北昌村自 **2025-07-01** 分为北昌村与吉昌村。[内政部村里界异动表 p1](https://ws.moi.gov.tw/Download.ashx?n=MTE05bm0NuaciO%2BoiOaUv%2BWNgOeVjOe3mueVsOWLlea4heWWri5wZGY%3D&u=LzAwMS9VcGxvYWQvNDA3L3JlbGZpbGUvOTY4MC8zMjkyMzEvZTg4ZDAxZTYtMjdkZS00MDcxLThlYjctOTVhZDE4YmU1ZmZiLnBkZg%3D%3D#page=1)列北昌 `10015050001`、吉昌 `10015050019`；图资修正日 2025-06-20 不是法律生效日。北昌名称和代码虽保留，跨年边界不视为相同。未绘历史边界或回拆2024票。

## 复现及交接

`assignments.json` 保存原印辖区、站号、备注和两份公告物理页码及 SHA-256。下载 JSON 中两份 PDF 后，运行 `python verify.py local.pdf referendum.pdf assignments.json <main>/assets/village-elections/2024-president-regional/10015.json`（依赖 pdfplumber）。不将政大、TaiwanVotes 未查误填为无记录。下一步优先补公开逐所开票结果及最终辖区公告，重点核查泰昌里第14邻；未得资料前仅使用公告版本作来源证据。未修改正式地图、票表、公共审计或部署。
