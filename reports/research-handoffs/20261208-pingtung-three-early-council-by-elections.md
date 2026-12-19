# 屏东 1987、1988、1997 年三场议员补选研究交接

主库已有三场、没有名单。依据[第11届议会概况](https://web.archive.org/web/20220621024806id_/https://www.ptcc.gov.tw/?Page=MakeThingDetail&Guid=30b6d2c3-7f3f-800a-dbaf-46cbc6f563a5)、[第13届议会概况](https://web.archive.org/web/20220621024757id_/https://www.ptcc.gov.tw/?Page=MakeThingDetail&Guid=f28cae16-dcd0-465e-296a-278e286a53dd)及[中选会第227次会议](https://web.cec.gov.tw/api/file/36b35b04-49ac-47cb-80ca-f7fb1b5330fd.pdf#page=2)交叉核实，新增四名当选人。

- 1987-08-15，第5区：王啟敏、陳長源，1987-09-01 以补选议员身份宣誓。两人相同地区 2005 年正式候选资料证实性别；原议员身份仍不填。同页紧邻的陳淑玲解职属于第2区，不能配到第5区。
- 1988-08-06，第13区：柯炳炎。第14次临时会宣誓纪事写「炳」，第13区名录写「柄」，1994年同区候选记录写「炳」，故保留原异文，建议按「炳」录入。会议日期只能给出 08-27 至 09-02 的宣誓窗口。该席由翁玉華 05-10 解职出缺。
- 1997-01-19，第16区：沙本賞。杜靜男 1996-11-20 去世；中选会纪事确认 1997-01-26 公告当选，县议会确认沙本賞 02-03 就职。同届 1994 定期数据确认姓名、性别及单席身份、霧臺鄉范围线索，不移植票数或党籍。
- 待查：吴天福于 1996-04-29 在第13区接替梅文龍，议会记实但不说明由补选还是其他方式取得，尚无确切投票日或正式选委会材料。仅记线索，不新增场次。

从 `evidence.json` 下载 `pt11.html`、`pt13.html`、`cec227.pdf`、`chronology.pdf`，取仓库的 `assets/history-by-elections.json`、`assets/history-local-1994-council.json`（保存为 `reg94.json`）、`assets/history-local-2005.json`（保存为 `reg05.json`），同目录运行 `python3 verify.py`。原始公告册、候选票表及投票统计尚未取得，保留任务开放，未更改正式库。
