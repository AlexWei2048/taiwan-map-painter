# 云林后续之外：#873 剩余22组同粒度对账和四县逐所候选

基线 `e5075ea29c4636b4f74dba2bddf9b41c517a038c`；窗口仅 2026-11-28 新竹县12/14区、南投6/7/8区、嘉义县7区及基隆8/9区。没有把新竹县13区、其他未出现的票种或云林普通票混入。与 #822/#823/#824/#825 已开展的村里统计研究不同层级，不重导这些村里字段。

- 实取[中选会全国开票档](https://vote.cec.gov.tw/home/assets/all.zip)：SHA-256 `29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d`，四个 XLS 成员逐件校验。复演 #873 余22组、101个互异所×票种，逐个核 XLS 工作表物理行、续行、原印标签、候选票和四统计，组汇总均同既有对账。目前34组已分批完成**证据复放**（云林12+本批22），不等于正式逐所或合报层已经发布。
- 8区候选共 2,743 所×票种、5,673 个候选票格、10,972 项核心统计；77个原表乡镇小计和8个正式选区合计全闭合。1,117条明确零选民，128条跨村里所行按原文保留（和上面的22组是不同统计单位，不相加）。候选全留空生产村里归属；嘉义东石原合报并不覆盖单独正式组，不把零改成合报数。不给出法定村界，三源同粒度并未确认。
- 原候选通过“正式逐所已存在则拒绝”守卫；当时 main 与实际 Pages 的历史底表、两票种逐所正式表完全同字节。两套输入产生相同候选 SHA-256 `5a3720ea2102ad9170b980f011dbd6ae621c6e935b09bd38a11382c4539622d9`。本次不写生产数据、无发布；暂留待主 Chat 后续另批验收，不混入已认领的云林普通票。

复放：在仓库外准备 `inputs`，从本目录的 `additional-sources.json` 取 `metrics-10004.json`、`metrics-10008.json`、`metrics-10010.json`、`metrics-10017.json` 四个固定链接原文件；加上本目录的 `additional-sources.json`、`additional-counties.ndjson`、`final-counties.ndjson`、`remaining-reporting-layer-receipt.json.gz`。使用 `xlrd`。脚本不自动访问网络、不写生产文件，可选 `--receipt` 仅输出回执。

```bash
python stage-four-county-indigenous.py /tmp/returns.zip /path/to/pinned-main /tmp/inputs > /tmp/four-county-candidate.json
```
