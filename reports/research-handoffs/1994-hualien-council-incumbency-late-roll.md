# 1994 年花莲县议员：13 名候选人的投票日现任证据

基准 `a4a51d6d1433830b15556739b43a1f11a819f53d`。1994-01-29 投票。由 [花莲县议会议事录档案](https://hlcc.digital.th.gov.tw/index.php)取得第十二届期末同卷的三张原扫描：1993-10-04 至 10-08 [出席登记表印第975页](https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-12-09/024c-12-09-1062.jpg)、[第976页](https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-12-09/024c-12-09-1063.jpg)，及 1994-02-02 [第二十次临时大会预备会议印第979页](https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-12-09/024c-12-09-1072.jpg)，后者典藏号 `024c-12-09-020100-0706`。逐页目视核对，投票前后两份 33 人名单完全相同。高淑惠在前份名册注明请假，后份明确实到。13 位身份都以 1990 年正式当选名册同名同区作交叉核对，连续在任的证据不是拿上一届当选结果直接推投票日。

建议填入 **13 条原为缺失的现任值 true**：1区杨清风、蔡文景、魏东河、蒋顺荣；2区郭顺雄；3区邵金凤、张怀文、吴胜复、徐光荣；4区阎廷相、涂丁财、高淑惠、林信成。13 人含两位本届落选者；不以当选反推现任。已核实的曾玉霞、张政治等未重复纳入，也不把名单外的人判为非现任。并非取得 1 月 29 日的逐人任职表；建议裁定的依据是同一任期内、选前选后名单一致和身份交叉证据。

逐条任务 ID、号次、现库票数和当选值、原件 SHA-256、双期名单转录见 `sources/history-expansion/research/1994-hualien-council-incumbency-late-roll/evidence.json`；`python sources/history-expansion/research/1994-hualien-council-incumbency-late-roll/verify.py [原扫描目录]` 已核对四区有效票与席次、13 条确实仍缺及原件哈希。票数、当选、党籍、正式数据和审计均未修改；各区分乡镇票仍待同届选委会原件。

## 2026-12-15 采纳验证与原件归档

正式基线 `be4315cd4097d9183b57b0d6af0ab0f1e3f6a853` 与实取Pages分别运行 `loadCycle(1994,'council')`，13个现任及原名、票数、当选、原始研究证据引用全相符。三张议事档案原扫描已重取同旧SHA，收入 `raw/`。新的 `replay-adoption.py REPO_OR_MIRROR_DIR` 核对正选运行结果和两个时点的资料，不再把正式已填补值当成旧空值，也不改旧版复跑脚本。`adoption-receipt.json` 是已采用回执，不是入库补丁；正式新增字段0。建议主Chat补齐证据归档后按13项研究范围结案。没有从议会名册反推名单外非现任、投票日准确任免日或花莲历史边界。
