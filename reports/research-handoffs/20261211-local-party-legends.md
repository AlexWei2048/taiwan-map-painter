# 区域统计图政党与图例修复

- 用户任务：所有在该区域取得过正式席次的政党均单列；其他政党汇总；更名沿用一个熟悉名称；图例从文字末端计算间距。
- 起点：main a13289563c48c5589f574ead389407f8a287c6dd，已发布且Pages成功。开放PR中没有此项修复，不覆盖其他PR。
- 改动：history-trends.js、history-trends-ui.js、history-loader.js及两入口版本；比较届次以外的历史仅用于地方获席身份，保留原比较范围。历史县市分图各自归类；不把全区名单或少数民族席次分摊到县市。
- 名称：复用HistoryCore.partyIdentity的既有核实别名；台湾团结联盟、绿党、台湾基进、台湾双语无法党等沿用单一系列。保留源档当届名称与独立选举联盟。
- 验证：本地 node --test test-ui-contract.cjs test-history-legislative-party.cjs tests/*.test.cjs 为1355通过；python3 tests/test_official_2026_contract.py为7通过。浏览器新增Local party legends用例；本地浏览器未运行，系统chromium实际二进制缺失，下载受403限制，等待GitHub现有CI。
- 选举票数、身份、当选标记、法定名额、审计任务与来源未修改，无新增数据量。只修展示及加载范围。
- 待办：检查全套CI及专项截图，成功后按最新main合并并核对Pages发布。
