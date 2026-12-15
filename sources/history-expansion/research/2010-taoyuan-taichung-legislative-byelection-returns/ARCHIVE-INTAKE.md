# #314：三场2010补选逐所档案引用候选
固定基线 `2c396d394eab4ea375094b10cec26cb37dc7d641`，原研究 `b36a3e6d47f6bb49211faf6bb27e397c24fd85aa`。两份公开选务原件重新取得且同旧SHA；固定原程序重新生成三份 CSV，全部逐字节相同。主线和实际 Pages 的 505 所正式已公开研究回执逐字节一致，505 个所号、1503 候选票格、2020 四项、附加领发余票、原印标签、页码、7个上级统计单元和三场合计相符。236组是原表读取后的归组，不建立村里代码或精确边界。

正式范围已由 #318 整合 #313/#314 的证据。中壢73里与大里25里已保留；不重复登记；2010-01-09 台东168所不属于本批。现行两正式镜像的三个场次均无独立 `precinctReturnEvidence` 字段。按已发布 #952 的证据挂接方式交 **只读引用候选**，只指向已经公开的 `reports/research-handoffs/20261207-2010-byelection-505-returns-acceptance.json`，以记录内 `contest_id` 过滤，不再写505行、新正式数据增量为0。用户实际界面接线仍待主Chat专项验收。

原件仅引用可公开下载的完整字节：
- 桃园县选委会实录 https://web.cec.gov.tw/api/file/bf2ad3fb-c7b3-4f00-bba5-6d6019a6910b.pdf ，PDF 77–82、193–197；SHA c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e。
- 原台中县表8 https://web.cec.gov.tw/api/file/88cfa0a3-5e66-4f94-be57-c053a3a33b77.pdf ，PDF 1–8；SHA c230aad44e40869ab6197dd7b298bd9bc345a68711d266f9dbe60e7d987dc625。
- PDF 实取 + 原 `verify.py` 复放；`python preview-505-evidence.py precinct-returns.csv formal.json live.json gazette.json archived.json archived-live.json output.json` 逐键与正式及实际Pages核对，错改一票会拒绝。旧正式专项测试通过。三主要来源之外未重新扩大研究，不把不同机构转呈同一原表当作独立来源。