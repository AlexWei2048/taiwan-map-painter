# 新竹县第13区逐所候选（仅研究）
- 任务：village-regular / `village:2026-council-mountain:10004` / `council:10004:13`；2026-11-28，山地原住民议员。原研究固定 3a8d650bd2bdce5905df9cada27149dcef99399a；正式比较基线 e5075ea29c4636b4f74dba2bddf9b41c517a038c。
- 本区不在 #873 上批新竹县第12、14区逐所范围；#822 同区117组已刊为原印合报层，不重导、不以其替代逐所。
- 全国原件 XLS 第13选举区：349所，1,745候选票格和1,396统计字段；7乡镇和区级全部闭合。旧 #777 同机关网页349所四项一致，网页提供的1,310票格逐格一致；其余435票格由XLS 87所明确印零取得，不补猜测零。TaiwanVotes存档124原列单元仅在7乡镇候选小计一致，不用来重建逐所，也不视为独立原件；政大同粒度未核验。3条跨里所保留原样，逐所 `unitId:null`，不写生产村里键。
- 实取当前正式 main 及 Pages 的10004分片、公开山地逐所和2026总表，三对文件同字节。该区未见正式逐所记录；已有合报不变。候选解压 SHA256 `7cff05878bc949534a5ad5dd434ca1a468059323ae1d51f429d2ca22dc706485`，gzip SHA256 `b547838d202755620d36aad1c088e58c54d6b86ade20e4ebc1888f506a506f7b`。
- 复放（xlrd 2.0.1）：从 https://vote.cec.gov.tw/home/assets/all.zip 读取原件，以 #822 固定 `e394922c629bc4ccb10bac650fe2d443d86239f7` 下同名研究目录的 `metrics-and-source.json` 为第四参。调用 `python d13/stage-d13.py all.zip /path/to/main /path/to/this-research-dir metrics-and-source.json > candidate.json` 对照 gzip 解压结果；脚本输出不写正式库。若该区已经正式挂载逐所则拒绝重新生成。
- 未正式审核，不证明分票种辖区或边界；11月19日辖区变更附件及跨里拆分仍不裁定。不插入 #979。
