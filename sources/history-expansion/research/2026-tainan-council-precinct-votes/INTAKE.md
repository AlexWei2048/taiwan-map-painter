# PR #898 · 2026-11-28 台南议员逐所票候选入库

沿用既有研究 PR，基线 main `85cd1448b198c6e72cd2ccea4ca6fb607c28b547`。只提供候选数据并等待主 Chat 独立验收，无生产文件或部署改动。

- 区域 1–11 区 12,557 格；平地第 12 区与山地第 13 区各 3,126 格。1,563 个实体投开票所。4,689 行逐所四项统计用于连接和对账，不算新增票。区域票经 main 的 `web_rows` 实际读取并与 650 里既有村里键对应。
- 原表两类各 47 个有选民的合报所保留原印续行；票种辖里另参考已签章设所公告和对应票种查询。麻豆 0423 所山地原表标签分列，设所公告第 43 页与票种查询均为中兴、兴农两里，3 张有效票保留原组、不拆票，状态仍待核。两类原住民票均不填生产村里键；7 类造字、13 所原印标签仍在 CSV 及区域核验记录。
- `cec-67000-council.xls.gz` 解压为官方 XLS，原 ZIP、成员 SHA-256、固定输入及导出指纹见 `intake-manifest.json`。候选票源是中选会原表，未查询其他两源的逐所表，未声称独立三源一致。
- 按原 README 命令运行 `verify-regional.py` 和 `verify-special.py`，与 PR 的两份原 CSV 解压后字节一致。然后按机器清单准备输入并运行 `python build-intake.py INPUT OUT`；`python check-reader.py MAIN/scripts/build_village_2026_precincts.py OUT/intake-csv.tar.gz`。候选包生成两次字节一致。协作 v2 `validate` 通过；`plan` 无标量补丁，大型分片由项目导入器单独验收。
- `research-package.json` 对应 39 个现有任务键，仅关联逐所候选票范围，不结案其中的地图边界、代码、村里统计口径或其他仍待核字段。
