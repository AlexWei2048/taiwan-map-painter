# 高雄仁武、鼓山、盐埕：2026-07-01 的172条正式邻级对照

- 任务 `kaohsiung-2026-07-01-official-neighborhood-crosswalk-renwu-gushan-yancheng`，补主库已有行政事件的**邻级**证据，区别于 #838 测绘修订、#810 参考图、#801 逐所和村里票。本批不重交既有区划简介。
- [仁武户政所正式附件](https://renwu-house.kcg.gov.tw/News_Content.aspx?n=63FAEE3F773BB838&s=4CFE092C1983EA03&sms=08455563054532AD)347页、107条关系，23个旧邻有多个去向。除了八卦里，原表也列出大湾里、五和里的部分旧邻属转到八德里，以及赤山里的部分旧邻属转到八卦里。不能只按测绘清单里的两个目标旧新里名推断。
- [鼓山户政所正式附件](https://gushan-house.kcg.gov.tw/News_Content.aspx?n=6D06657E7BD15092&s=4E92F82DA194481D&sms=6B318E6C2997DF20)465页、52条，旧龙水里的原表范围分别对到北美术馆、南美术馆两里；14个旧邻有多个去向。[盐埕正式附件](https://gushan-house.kcg.gov.tw/News_Content.aspx?n=6D06657E7BD15092&s=80EFEAF552AFDD94&sms=6B318E6C2997DF20)15页、13条，从博爱8条、慈爱5条到北端里。
- 核验每页日期、连续页号和调整前后栏；保留每条关系的全部源页与 SHA-256。只保存行政单位、证据页码和选举分片对照，不导出门牌或住户字段。不将所列范围等同整邻，不用来分票、认证精确边界或直接跨年连线。
- 复现（Python + Poppler）：`bash fetch-inputs.sh`，再分别运行 `python verify-kh.py renwu`、`python verify-kh.py gushan`、`python verify-kh.py yancheng`，对照县区前缀的结果文件。2026高雄对照采用 #801 研究分片，不声称正式上线。那玛夏扫描件及其他选区还有待独立核验；本批不改正式数据、审计、地图或网站。
