# #923 已采用范围回执

本补件只对照正式合并 87abf89 与此前 78c81da，不重跑原件抽取，不新增入库候选。原工作簿成员、指纹与逐所复放见 EIGHT-REPORTING-SCOPES.md。主 Chat 的 verify-live 49239346556 成功，实际日志 17/17 公开文件匹配和浏览器通过。复跑 verify-scope-release.py 另外直接下载并核对四个公开分片，全部与合并树逐字节同值。#830 桃园 267→269 组、#832 彰化 402→408 组；旧组逐条与前版无改动。#828 的台南227组属于先前#913，不计本轮增量。

本批为8组原印统计、32字段。8组工作簿指纹、原印所、四项和候选向量与 #828 证据匹配。旧部分统计和历史隔离文件完整保留；两份正式逐所票档 SHA 未变。芬园合报只含0237，0236仍不并入。既有四个研究任务键见机器回执，不将“原印统计已发布”表述为法定辖区、乡村有效票地理分配或边界已定；苗栗西湖是独立待核项。

离线重跑：输入目录下的 78c81da、87abf89 子目录对应机器回执给定的确切 Git SHA。把回执 files 内四个 JSON 从对应版本下载到各目录，简名保留县市码及票种，如 10007-plains.json；从真实 Pages 下载相同版本的四档放到 live 子目录。从两树取得回执 unchangedFormalInputs 的三个文件，用其原文件名（held 在 sources/villages，其余在 assets/village-precincts）。把发布树 sources/villages/2026-council-reporting-scope-resolution-candidate.json 和 assets/village-precincts/2026-council-reporting-intake.json 用原文件名放输入根目录。运行 python verify-scope-release.py <输入目录> <本研究目录> > out.json，逐字节比较 publication-receipt-923.json。线上以后若更新，先固定同版留档，不能将新版冒充本次线上快照。
