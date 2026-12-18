# 云林两类原住民议员逐所：原粒度候选，不入普通票批次

- 基线 main `e5075ea29c4636b4f74dba2bddf9b41c517a038c`。承接已归档 #700 固定 44ccd08e55cbdeb7d2d822fbae3058804d0fc12c、《县表3-2》；本包只研究 2026-11-28 10009 第7区平地、第8区山地。以 #873 固定 6312489a171404fc5f83a842dc8891149a918082 的12个云林待核原报组作对照。**不与主 Chat 已认领的县长、乡镇市长、区域议员1–6区候选混合。**
- 官方原 PDF 实际下载并按 #700 既有脚本复放整表，直接以物理第77–128页生成候选。记录每条所号、PDF首/统计页、正式选区及号次连接、候选票、四项统计；保留领发余票但不改定义。PDF 和 #873 原 XLS 有共同发布机关，不计独立三源。
- 平地/山地各638所，共1276所×票种、4466候选票格、5104统计字段。734条明确原印零选民（351/383；不是补零）；97条含合报范围（52/45），原标签不拆，不按普通票分配，所有生产村里键均留空。保留 #885 的0475镇东里＋文化里山地合报5有效票。逐所→乡镇→两法定选区通过；本包对 #873 已有12个云林组（54个互异所×票种）复算悉数相符，不因此断言合报层已上线，另22组未处理。
- 固定 main 和实取 Pages 的历史基表及两票种逐所既有资产同字节，现两正式逐所资产没有10009；两套只读输出逐字节相同、SHA-256 `72ce3545995b817439748cb7d74d30847def6052b4e87024a272589e3b8f4b56`。没有村里、地图、法定范围或正式值写入。
- 复放：从[县选委会](https://web.cec.gov.tw/api/file/38395c23-7329-43d1-a4ea-2d9740370e8d.pdf)下载同SHA原件。将下列输出写到仓库外，以免误作发布数据。加 `--receipt` 则只给出可机读回执而不输出候选大表；回执已随本分支保存。主 Chat 独立审核，且后续若逐所已发布须中止，不能重导。

```bash
python sources/history-expansion/research/2026-indigenous-cross-village-reporting-rollups/stage-yunlin-indigenous.py \
  /tmp/official.pdf sources/history-expansion/research/2026-yunlin-council-precincts \
  sources/history-expansion/research/2026-indigenous-cross-village-reporting-rollups/remaining-reporting-layer-receipt.json.gz \
  /path/to/pinned-main > /tmp/yunlin-indigenous-station-candidate.json
```
