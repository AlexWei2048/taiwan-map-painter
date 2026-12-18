# 宜兰、台东两票种原印统计候选

基线 `0d95edd83047a4998d5fd401f8c6cf4339037c4e`，复用 #820。宜兰第11区平地132组，第12–13区山地123组；台东第7–11区平地139组、第12–16区山地139组。共533组2,132项四项统计；21组原印明确零、11组合报不拆，报告单元涉及939所×票种。44,262有效票只用于对账，不计新票。宜兰193组同值不重提、3组差异及32组仅原表继续隔离。采用原印统计层，不证明完整当届法定辖内、坐标或有效边界；已知主库同县票种分片不存在于上述基线，不将研究文件存在误作正式入库，验收阶段须重查正式及在途分片。

两份 CEC XLS 原件在包中归档，ZIP及工作簿原件哈希见清单。参考 #806/#807 的已有研究，TaiwanVotes 标签与逐候选票可对账，但不保证资料独立，不代替四项或法定地理证据；政大同口径未核。隔离目录执行 `bash fetch-inputs.sh && python verify-county-scratch.py 10002 10014 && python eastern-reconcile.py`，复放1,344所×票种并对照旧六文件。以同一main的 `reports/village-backfill-queue.json` 与 `assets/village-precincts/2026-council-reporting-intake.json` 为只读输入，再运行 `python prepare-intake.py <main SHA> <基线目录> <输出目录>`。两次候选生成字节一致、v2结构校验通过，等待主Chat独立复验及正式导入。