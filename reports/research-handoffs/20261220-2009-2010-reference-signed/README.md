# 2009 云林第2区及 2010 嘉义第2区补选已有票表的地图接入

- 前者为 2009-09-26，[当届公告](https://web.cec.gov.tw/api/file/798cdeb8-7f69-4d66-a590-cdbd8dbe0e19.pdf#page=1) 九乡镇市，复用 #325；后者为 2010-02-27，[当届公告](https://web.cec.gov.tw/api/file/32c54c92-2207-4097-91b0-9f4eebdb8bdd.pdf#page=1) 十乡镇，复用 #320。票表仍为已核原表，选区候选人票数、四项投票统计逐项闭合；嘉义并逐乡镇对照 [中选会表2](https://web.cec.gov.tw/api/file/da4e4cbd-5702-42e8-bdbf-0eaae041a4fb.pdf#page=1)。
- 几何沿用 [2011 年 12 月参考版](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012)，每场 178 个村里，不视为投票日法定界线或跨年范围证明。只部署用于显示的简化形状；不改原票、统计、候选人或稳定任务键。
- 五个造字及异体对应须同时命中当届前后中选会名册、固定乡镇、固定户政代码和地理键。分别保留原票表写法及图资原名。两个公舘里不得跨乡镇串接，不使用模糊名称匹配。2026 户政文件只确认代码和异体写法，不提供历史范围证据。
- 复验：另建输入目录，放上述两个公告（yunlin-legal.pdf、chiayi-scope.pdf）、嘉义表2（chiayi-parent.pdf），以 pdftotext -layout 转嘉义两件；放固定图资的 towns.json、villages/10009.json、villages/10010.json，以及中选会公开批量档 2009-12-05 县市长 elbase.csv（dec2009-elbase.csv），并从[户政司](https://www.ris.gov.tw/documents/data/5/1/11509VillageUTF8.txt)取得稳定码表（ris-2026.txt）。在输入目录运行 `/usr/bin/python3 /path/to/replay-2009-2010-maps.py /path/to/repository`，比对 proof 的指纹与输出；云林公告为扫描件，以其首面印章、文号和九乡镇的人工逐字复核为法定范围证据。

另复用 #325 南投第1区原件。鱼池乡 326 所在中选会公开档明确是共和村、新城村整组合报，对原表第8页 [表8](https://web.cec.gov.tw/api/file/a1722429-0ff2-46d3-ac5e-352df199f886.pdf#page=8) 与官方档原印小计：194/160，选举536、实投369、有效354、无效15；不拆分、不着色，不与117条原列村里结果重算或重复计数。重放合报：`python replay-combined-with-nantou.py REPO CEC_ZIP OUT`，验证之前三场字节内容未改变。
