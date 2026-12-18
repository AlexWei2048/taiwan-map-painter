# 高雄桃源区长：选举人数直接来源候选

延续 #887 高雄附件，与同 PR 的台中重计区分。重新取得[中选会全国工作簿](https://vote.cec.gov.tw/home/assets/all.zip)、[三区正式当选公告](https://web.cec.gov.tw/api/file/9bfabcc5-1446-4426-8e46-9e058454504c.pdf#page=3)和[桥头地院新闻稿](https://www.judicial.gov.tw/tw/cp-1888-1662820-66d0a-1.html)。ZIP、工作簿、签章 PDF 指纹与原研究相同。法院动态网页字节指纹改变，但从第三、四段重提的四名候选人票数、无效票等与原研究一致；记录两种字节指纹，不称整个页面一致。

县表3-3「桃源區」N6直接印3,377名选举人，与主库差额推导及男女分项加总一致。机器候选只建议将来源指向原表，保留旧推导证据；无新增或修正票数，也不把法院全区结果冒充逐所重计。三区15所、六名候选人和三名正式当选者对账结果不变。正式公告仅引用选举适用字段，不重存含个人资料的整本附件。

复现：取得上述原件为 all.zip、winner-notice.pdf、court.html，再从清单 verifiedMain 下载 assets/history-2026.json、reports/village-backfill-queue.json。执行：

```sh
python build-taoyuan-register-evidence.py RESEARCH_DIR all.zip winner-notice.pdf court.html history-2026.json village-backfill-queue.json MAIN_SHA candidate.json
```

RESEARCH_DIR 指原 PR 中包含 verify-kaohsiung.py、kaohsiung-source-review.json 的目录。用 Python 3（xlrd）。法院正文可能再改动；应核对时点指纹及复验结果，不能把不同字节视为同一原件。Main Chat 验收时用 contest_id 重新定位正式记录，检查旧值和实际加载逻辑。仅候选、未入库或部署。
