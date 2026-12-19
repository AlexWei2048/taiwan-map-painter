# 左营自助、埤东：10页3条里内邻级对应
- 研究ID `2026-kaohsiung-zuoying-zizhu-pidong-neighborhood-crosswalk`，对应2026-07-01改编号、2026-11-28选举与既有高雄行政事件 `kaohsiung-2026-07-01-reorganization`。不与#847、#848、#850已交审册重复。
- [左营户政调整资料目录](https://zuoying-house.kcg.gov.tw/News2.aspx?n=ED2666FB876F4E37&sms=326D6EFD8D6DDF84)中自助里8页均显示旧22到新24；埤東里2页显示由旧10、16到新12。记录物理页、原件指纹；只转录原件页首，不输出地址。
- 可验收：原件所列部分的里内改编关系。不能由同名里断言当届精确边界相同，也不能把全旧邻或票数全部改挂到新邻。暂不确认投开票所分票种的辖邻。仅研究，未合并、未部署。
- 复验 `bash fetch-inputs.sh; python verify.py`，人工只截里邻栏 `pdftoppm -r 200 -x 1350 -y 309 -W 640 -H 98 -png <PDF> header`。结构化输出重复生成一致。
