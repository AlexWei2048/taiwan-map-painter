# 线西、斗六与柳营：补选职务核验

基准 main `71e1f314a7f6cdf71aab918b825d3d37ccd7dabd`。只交研究证据，不改正式数据。

- **2000-03-18 线西乡**：在已采纳的性别证据之外，[彰化地院判决](https://laws.gov.taipei/law/Judge/JudgeContent/I%2C89%2C%E5%9C%8B%2C1%2C001)明确记载黄正义死亡后由李武雄代理，黄汉铅补选后接任；[县议会沿革](https://www.chcc.gov.tw/content/index.aspx?Parser=1%2C4%2C28)亦记当选后4月1日才就职。建议补黄汉铅投票日非现任。旧留言经核读明确称选前只有一人、黄汉铅1号；证据仅为线索，不补正式号次、候选总数、政党、票数。
- **2008-01-26 斗六市**：[云林县选委会监察小组96年第6次会议记录](https://web.cec.gov.tw/api/file/6deeb555-2f45-4630-a9f6-b93f199ca32e.pdf#page=1)明确出缺市长张和平自2007-11-16辞职；判决的停职及代理记载、县府履历和当日四人名单相互吻合。此批仅补投票日同一职务身份：高孟定、周秀月、陈庆兴均不是出缺的市长，现任字段可为false。张和平已核，不重复；正式票表、投票数和无效票仍缺。
- **2007-12-01 柳营乡**：选委会进度、选后回顾已在库。新增[2008-05-09金门日报同期报道（县府索引载文）](https://kmfinance.kinmen.gov.tw/News.aspx?PageSize=20&n=55FDE4EAE7CDA1E6&page=20921&sms=4FEFD09995C4BB81)，写吴金松经选举回任；2005定期选举实际当选者为黄国安，与「2005连任」解释不符。历任表也将吴金松列作第15届补选。此为较强胜者线索，非正式公告；先交待裁定，不补正式当选标记、票数、号次或推荐。可继续找96年12月3日抽签期限后的县选委会审定文件或12月公告。
- 另查1998新竹宝山：资料中的6名选举人、7票实投冲突未获原始清册裁定。不因算术异常擅填分母。

验证命令：`python sources/history-expansion/research/local-by-election-tenure-2000-2008/verify.py assets/history-by-elections.json reports/by-election-backfill-queue.json assets/history-local-2005.json`。
