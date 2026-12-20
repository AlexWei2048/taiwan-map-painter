# 2015-02-07 苗栗县第2选区补选：部分历史参考地图

[当届苗栗县选委会选举公报](https://web.cec.gov.tw/api/file/d9414eb6-ecea-4ff9-b618-8f0ddf8f8b9f.pdf#page=1)列十乡镇市；物理2页第243所明确跨卓兰坪林里与西坪里。[当届中选会原表](https://web.cec.gov.tw/api/file/cd85decd-4598-42de-ac2c-9807501aee27.pdf#page=12)与已归档原始逐所键一致。独立下载[县级按乡镇汇总原表](https://web.cec.gov.tw/api/file/70941832-0d10-4ae0-91fc-b77d743d0fac.pdf#page=1)，140个原本独立村里票表，逐乡镇核对3人得票和4项投票统计；卓兰用未着色原组234／242／243仅用于补回上级账，绝不分配给单村里。第243组合报仍按原样独立显示。

固定[2014年9月参考底图](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10309)和辖镇，140个已有单列村里按乡镇及原印村名完全一一对应，拓扑与标签锚点验证通过；没有原始或投影几何修补。排除卓兰坪林、西坪两里，保留卓兰其余9个已核单列村里。着色为参考图、不是投票日法定界线或正式当选。票表与上级字段、研究结案和四库均不因此改变。

复放：在独立目录放置 `ref.json`（固定版 `10309/villages/10005.json`）、`towns.json`、`scope.pdf`、`totals.pdf`，先 `pdftotext -f 1 -l 1 -layout totals.pdf totals.txt`，后 `/usr/bin/python3 build_miaoli_2015.py REPO_ROOT`。输入及输出 SHA-256、覆盖和未着色标识见同目录证明。
