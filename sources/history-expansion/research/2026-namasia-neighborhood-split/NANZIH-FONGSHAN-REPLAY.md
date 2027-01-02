# #889 楠梓、凤山候选关系复验补件

从中选会重新下载[设所公告 ODS](https://web.cec.gov.tw/api/file/f32a6a13-5c30-4943-84b6-e88a99ea9047.ods)，文件指纹与 main 高雄市长研究归档的同名原件一致。第1表 XML 物理第535行，楠梓0472所一般选举人栏为「2,25」，第26邻的「空邻」在备注栏，不是该所辖邻。第1661行凤山1526所一般栏为「全里」，和中选会线上「成功里」口径相容，没有逐邻分项。清丰新26邻不填所号，凤山17组继续只做里级，不借用其他票种或投票点地址。两处旧 PDF 链接本轮均为404，复验改用可取得的官方 ODS，并保留旧链接。

复验新增取得此前未完整复放的宏毅17页册（nz3.pdf），保留旧宏南23邻两个去向，原票不分摊。凤山19页重新提取行政标题并核对结果；其他扫描册仅通过原件字节指纹约束已有转录，不宣称重新 OCR。每件文件和每组关系当轮复放范围以机器清单为准；未取得完整字节的旧证据不删除，也不标复放通过。

当届名录和一般辖区重新下载并核对。三个既有选举分片 main 与线上字节一致，12条（2024旧里4条、2026市长和区域议员各4条）候选票/四项统计、村里键与当届所号通过。没有新增票格或精确几何，也不修改公共审计或主库。

## 复现
使用 `nanzih-fongshan-relations.json` 的官方 URL 分别下载七件户政原档和当届中选会两份 JSON；按既有 NANZIH-FONGSHAN-HANDOFF.md 保存三套基线和线上分片（本脚本文件名为 base-/live-）；另外保存 main 与线上 assets/village-geography.json 为 main-geography.json 和 live-geography.json。从 main 研究归档的 original-scope-and-csv.tar.gz 取出 notice.ods 为 archived-notice.ods，从公告 URL 独立下载为 new-notice.ods。不需提交含地址的原始 PDF/ODS。

`python replay-nanzih-fongshan-candidate.py ORIGINALS RESEARCH_DIRECTORY MAIN_VILLAGE_QUEUE_JSON OUTPUT_JSON --main 85cd1448b198c6e72cd2ccea4ca6fb607c28b547`

需 Poppler。OUTPUT_JSON 按实际取得的完整原件反映当轮覆盖；比对时同时检查原件集合。脚本仅输出行政关系、所别、定位及文件指纹。此为预处理补证，不宣称整个 #889 通过 v2 原件覆盖或正式验收。
