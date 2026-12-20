# 2015 屏东县第3选区补选：部分历史参考图

依据[县选委会选举公告（物理16页）](https://web.cec.gov.tw/api/file/6f3cb7f9-28fd-4f3f-889c-bb587c46f0da.pdf#page=16)的17乡镇法定范围、[独立按乡镇汇总（物理131页）](https://web.cec.gov.tw/api/file/6f3cb7f9-28fd-4f3f-889c-bb587c46f0da.pdf#page=131)和正式入库原表，核对13个完整涵盖乡镇、148条已有单列村里。同一正式票表的 SHA-256 不变；4候选得票合计 65,109 有效票，与13乡镇逐项相符。来义、春日、狮子、牡丹的27个参考形状全部不着色，147张有效票只在原统计层级保留，不将原表合报拆分或分配给任何单村。

使用[2014年9月历史参考底图](https://github.com/Kaz9487/tw-election-atlas/blob/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10309/villages/10013.json)。参考版私用区字「瓦村」仅凭相同官方稳定代码 10013170001 和当届原文裁定为「瓦磘村」，不推地界。投影图算无原形修补、舍入修补或遗失部件，不等于投票日法定界。选区总览标明四个不着色乡镇，各乡镇仍可显示确有证据的合报。

复算：准备 `ref.json`（上述几何）、同目录上级 `towns.json` 和官方 `scope.pdf`，分别用 `pdftotext -f 16 -l 16 -layout scope.pdf scope16.txt` 与 `pdftotext -f 131 -l 131 -layout scope.pdf totals.txt`，运行 `/usr/bin/python3 build_pingtung_2015.py <repo>`。公开说明、审计及地图独立核验；不新增任何票数或任务净减。
