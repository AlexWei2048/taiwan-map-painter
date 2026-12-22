# 2014年十三县普通乡镇市长村里正式候选

- 198个当届普通乡镇市长法定场次：3,225个原印村里统计单元（含9组合报）、7,652候选票格、12,900四统计；1,262项正式父级票数/投票统计对账全部一致。数据与2014直辖市山地区长票种分离。
- 中选会官网 D2 的26份直接票表及统计，与固定电子原表 0243e45e230e7434c47f895eddc4f4ef244e2912 下 elbase/elcand/elctks/elprof.csv 逐格、逐码全吻合；TaiwanVotes 13份同源票表7,584原字形、41格既有同码原字私用区显示别名、27格候选姓名尾空格差异；规范化仅用于显示/复核，所有7,652得票值及当届候选身份对应不变。
- 政大 H2014005.PDF 实际复取、SHA-256固定，13县52个明确原印有效票及党别票数全部闭合。政大同样注明中选会来源，不宣称统计独立。嘉义、屏东原印无党籍比例异值不导入。
- 2014年参考地图复用同届已验收的县市长审查图形，严格按原乡镇及村里官方代码和原名逐个匹配；3,187单村里关联，38原单元保留票表（9合报，29历史审查隔离/缺失，包括花莲凤林森荣旧隔离）。未匹配图形不着色，原合报不拆分。新参考范围不等于选举日法定边界。
- 原件保存在 sources/history-expansion/research/2014-ordinary-township-village-originals/：中选会直接JSON、官方电子CSV、同源TV CSV三独立压缩档，及政大原PDF。原始下载URL与SHA见 sources.json / archive-index.json / nccu-county-proof.json。原件字节可重放。
- 重放：在新临时目录解压三压缩档与PDF；复制本目录的 fetch.py、verify.py、nccu.py、materialize.py、patch.py、patch-nccu-proof.py及索引；设 ISLAND_ROOT 为候选父提交的校验工作目录；依次运行 verify.py、nccu.py、materialize.py、patch.py、patch-nccu-proof.py。不得对已经存在此数据集的工作树重复物化。核验结束后执行 scripts/audit_village_elections.cjs 和保护回归。
