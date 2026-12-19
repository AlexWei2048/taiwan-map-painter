# 高雄那玛夏：2026-07-01 达卡努瓦、玛星哈兰的7条正式邻级对照

- 任务 `kaohsiung-namaxia-2026-07-01-official-neighborhood-crosswalk`，补 #838 测绘修订目录与 #805/#801 已有候选票研究的邻级证据。
- [旗山户政正式公告](https://cishan-house.kcg.gov.tw/News_Content.aspx?n=4EAE6D6C2DD314EA&s=B21346E26F606739&sms=0269B6C93E109CA8)及[扫描原件](https://orgws.kcg.gov.tw/001/KcgOrgUploadFiles/49/RelFile/9915/528842/02f116fa-1893-4c96-9fef-d63ebfc382aa.pdf)，11页前后栏人工逐页目核。7条局部关系覆盖6个旧邻与6个新邻：例如原达卡努瓦第3邻分别有部分列到玛星哈兰第4邻及达卡努瓦第4邻。留原件页码，不统计或提交门牌、住户字段。
- 2024原选举分片仅有达卡努瓦旧单位，2026研究分片增玛星哈兰。两者不能按同名或旧邻序号直接比较；此处既不核法定精确边界，也不将旧票分给新里。
- 复现：`bash fetch-inputs.sh && python verify-namaxia.py`（Python + Poppler）。程序核原文件指纹、页数和两届分片，扫描表头为人工核读而非OCR推断，按输出页码可逐页核对。不修改正式数据、审计、地图或网站。
