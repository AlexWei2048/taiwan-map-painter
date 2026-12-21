# 台南平地原住民议员原印零选民组：生产差集预核（候选，不发布）
基线 f48515b413c12e39f53a468b3af8bc7fa72f6341；票种 council:67000:12，#798 和 #871 证据分开保留。脚本输入：candidate.json 是 8a877db9000636039697872e90eaf75fbf5d8a04 本目录 tainan-zero-candidate-replay.json；formal.json、printed.json、geom.json 分别从固定主分支取 assets/village-elections/2026-council-plains/67000.json、assets/village-precincts/2026-council-reporting-67000-plains-expanded.json、assets/map-villages-current-2.json。脚本首先验证四份固定指纹，再计算差集。
- 110 个原印零选民组、34 区、160 个不重叠的所号；和 468 个线上票表单元（含合报）、已经上图的 421 个单村里图形都不重叠。110 个代码在现有 2026-11-26 参考图层均唯一，行政区前缀一致，有闭合路径和有效包围框。不是重新验证投票日法定边界。
- 159 所直接有零选民标签；龍崎石𥕢里第1561所的原印字在旧编码用私用区字符，来自 #871 专项，不能写成按常规辖里标记自动归属。数值均为原表零。没有填缺失为零，没有新票，不自动着色、不更动 421 个既有图形或正式审计。
- 可考虑单列显示这些已在原表的零选民组，标注“原报表明确为零”的来源并与未知缺失区分；验收前不得把参考代码或合计守恒当作当届辖区证据。#798 仍含山地与合报未解决范围，不关单。
