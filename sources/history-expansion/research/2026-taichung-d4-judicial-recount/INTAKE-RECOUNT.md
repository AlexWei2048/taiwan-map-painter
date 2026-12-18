# 台中市议员第4区：候选入库材料（两版本，不替换）
任务 `research:recount:council:2026:66000:04` · 研究 PR #887 · 关联 #899（初次开票逐所）。基线 `85cd1448b198c6e72cd2ccea4ca6fb607c28b547`。保留现有研究，不另开 PR。针对主 Chat 预验收中 PDF 未完成字节复验的缺口，本次重取法院 PDF 和中选会 ZIP，核对指纹，并用基线实际历史数据复放，结果与原 evidence.json 字节一致。

- [法院115-61新闻稿](https://www.judicial.gov.tw/tw/cp-1888-1665964-d2623-1.html) / [两页PDF](https://www.judicial.gov.tw/tw/dl-280296-d2f4bc81eb57409a81a5ba14933cbb98.html)：第1页为1号票数，第2页为其余8人以及无效票。`court-115-61.pdf` 是本次独立下载原件；SHA-256 见候选文件。
- [中选会全国原ZIP](https://vote.cec.gov.tw/home/assets/all.zip)：成员及指纹在候选文件，`縣表3-2-66000`「第4選舉區」两乡镇小计第6、48行；0428–0587共160所原开票和54个原印里标签闭合。ZIP不重复归档；#899 的同指纹工作簿为同源，可用于定位而非独立重计证据。
- 九人票及1,806无效票为法院直接公布。候选票合计116,833、加无效为118,639，均为派生值；后者不是法院直接公布的投票人数，比初次开票118,624多15，原因未明。禁止替换初次票、实投、投票率、村里票或分摊差值。名次不变不用于另推当选资格。若审核采用，独立存放为选区级第二版本；目前无逐所、村里重计数据，不计完整度或正式增量。
- 政大、TaiwanVotes 对本次司法重计仍标未查，不标无记录；法院附件是直接重计证据，中选会原表只代表原开票。高雄对照包原样保留，不纳入本批复验。

复放（Python 3、xlrd、Poppler）：

```sh
python verify.py all.zip court-115-61.pdf main-history.json > replay.json
cmp evidence.json replay.json
python build-recount-candidate.py all.zip court-115-61.pdf main-history.json \
  --baseline-commit 85cd1448b198c6e72cd2ccea4ca6fb607c28b547 > candidate.json
cmp recount-candidate.json candidate.json
```
