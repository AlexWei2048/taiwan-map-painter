# 高雄15选区候选包（#819 原研究续交）
基线 main 85cd1448b198c6e72cd2ccea4ca6fb607c28b547。2026-11-28，高雄市（64000）议员。四市重复票格依同 PR 去重记录处理；本包仅含高雄，不重新提交四市或已正式采用的村里票。

- 重新取得[中选会全国原ZIP](https://vote.cec.gov.tw/home/assets/all.zip)，运行本目录原 `verify-council.py 64000`：15张逐所表与既有归档 Git blob 全同，114项乡镇小计和101名候选人选区总票闭合。ZIP、工作簿、各衍生输入与输出的指纹见清单；每个票格有工作表、行、列、显式候选ID。
- 区域11区2,089所18,794格：上溯现行主库893村里（既有逐所归属，未生成新边界），票数和四项已逐里核对；使用未修改的 main `web_rows` 读取成功。
- 平地第12区6,267格，山地第13–15区4,592格，均为**所级候选输入**。不要生成村里ID或用共有所号套用区域票辖里。保留158条原表接续行（不是158个唯一组合），随包附既有辖里核验状态仅供参考。#862 更正与 #829 原报表单元的范围差异本包不裁定；崇德、后金、内兴仍不据此分票。总计6,267所×票种四项统计与 #803/#804 逐所表一致，均为对账控制，不计新增。
- 主 Chat 仍须审阅并正式接入显式候选ID、继续与实际采用数据去重。基线公开逐所审计未列本场次高雄议员批次；这不等于证明所有历史材料都未存在。未修改生产、公共审计、main 或发布。清单是候选交接，不把本包标为统一流程下已验收。

## 在隔离目录复现
1. 从基线取 `assets/history-2026.json` 和 `assets/village-elections/2026-council-regional/64000.json`，保留在 `main/` 对应路径。将 `scripts/build_village_2026_precincts.py` 复制为 `inputs/reader.py`，`reports/village-2026-precincts.json` 复制为 `inputs/current-audit.json`。
2. 将 #804 固定 `0c2996460d5f4c3637757c374cbf05910676a052` 的 `2026-kaohsiung-regional-council-village-returns/station-statistics.json.gz` 复制为 `inputs/old-general.gz`；#803 固定 `facf1fb060fdb848ecea84e56e612ff4a3b379ca` 的 `2026-kaohsiung-indigenous-council-village-returns/station-ballot-statistics.json.gz` 复制为 `inputs/old-special.gz`。两者位于仓库研究目录。
3. 保存 ZIP 为 `inputs/all-home.zip`，把同一基线 history 文件复制为 `inputs/history-2026.json`。在 `inputs/` 中执行 `python verify-council.py 64000`（Python 3 和 xlrd）；再从外层执行 `python build-kaohsiung-intake.py inputs main stage-replay`，对比清单和三份压缩包字节。
