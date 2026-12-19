# 2026-11-28 桃园市长逐所候选入库交接

延续 #815 的 13 区 1,479 所研究，不新开 PR。重新下载[中选会全国逐所 ZIP](https://vote.cec.gov.tw/home/assets/all.zip)，提取「縣表3-1-68000」原始 XLS，和 #815 已归档逐所网页转录对账：2,958 个候选票格、5,916 个投票统计格均一致。它们都是中选会资料，不计为两个独立来源。原表行、列、表头、原件指纹及原先逐所网页指纹均保留。

再按 main 已有分里表的站号成员关系，核对全部529里、13区的票数和四项统计，以及全市候选号次和票数。逐所候选 CSV 是给主 Chat 的候选入库文件；统计 CSV 和村里映射只用于验收，不作为新增统计或边界数据。延续 #787 的映射，不裁定邻界异文，不套用其他票种。此前邻级差异不影响本次里级对账。

复现：将原 ZIP 保存为 all-home.zip；从清单 verifiedMain 获取 assets/history-2026.json、assets/village-elections/2026-mayor-regional/68000.json 及 reports 下三个同名报告/任务库文件，均放入 BASE。PRIOR 指向本研究 PR 原有 13 个 precinct-votes-*.json.gz 所在目录。运行：

```sh
python build-taoyuan-intake.py BASE PRIOR NEW_OUTPUT 85cd1448b198c6e72cd2ccea4ca6fb607c28b547
```

Python 需 xlrd。比对 NEW_OUTPUT 中两个 CSV.gz 和清单指纹。县市代码、站号、选区代码及村里 ID 按字符串读取。主 Chat 接入前重新核查最新逐所清单；本包未写生产数据、未关闭村里任务、未入库或部署。
