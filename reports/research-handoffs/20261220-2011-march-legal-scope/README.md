# 2011-03-05 法定范围 / 2020 澎湖实际计票证据复放

2011 暂为候选：只补台南及高雄两个 stable `actual_scope`，不改票值。高雄另从正式设所表页2–14辖里栏提取204所、72村里键，与已验收票表完全同范围。名录代码和当届边界未证；不着色，不解决高雄性别分项差1，不批准 #335 自动结案。

- 高雄地图准备：获取 `scope.pdf` 为 [设所原件](https://web.cec.gov.tw/api/file/441811e8-6284-4bc9-9280-5f8d6b95be42.pdf)；`kh.json` 为 manifest 中高雄票表，运行 `python3 kh-scope-pdf.py <dir>`。
- 澎湖：`penghu-book.pdf` 为[官方实录](https://web.cec.gov.tw/api/file/824f0a13-ec77-4a72-8c96-203106158e90.pdf)；`peng-candidate.json` 为 [#379 前一工作点](https://github.com/AlexWei2048/taiwan-map-painter/commit/836fc5d5e6621e309d48cec3b832c72299633a38) 中的结构化文件；执行 `python3 penghu-final-replay.py <dir>`。实录 B05-2 物理页201–205 对95+1＝96村里、119所标签、288票格、384四项统计均无差。与先前签署设所公告及开票夜票表作互证，不宣称独立机构来源。实录内设所章节的发文年份与附件标题有排版差异，保留签署公告为准，只用实录正式票表逐行复验。票表可备正式入库、几何仍待核。
