# 1992—2005 年部分历史村里参考图核查（2026-12-22）

基于 #1287 的 c3b3571。以下统计是本地候选结果，不代表正式上线。按年份、类别、票别、县市计数，不能当成独立选举数。沿用 #1285 嘉义市 2020 和 2024 两种票别的区合计处理，这四份不列入下表。

## 范围与限制

75 份无可用图层的县市票表中，53 份可以显示部分或全部原表范围。原表共 10,296 行，关联 1,740 行，仍有 8,556 行未关联。311 个不同图形可跨届复用，关联次数并非独立边界数。1,727 行按单村里、4 行按合报、9 行按全乡。基隆两份各覆盖 144 行，2001 年连江县县长只收录一行东引乡，不能据此称全县完整。其余 50 份仅局部可画。

**精度** 采用较晚的历史底图与分里记录反推。不能排除同名里边界微调、底图简化等误差。没有把任何一份升级为投票日原图，也没有改动票数、行政代码、选区或官方证据状态。空白处不是零票。不能据此消除其他已有参考图的原图缺口。

## 证据与处理

- [主计部门 86.5—87.4](https://www.dgbas.gov.tw/public/data/dgbas03/bs1/%E8%A1%8C%E6%94%BF%E5%8D%80%E5%9F%9F%E5%8F%8A%E6%9D%91%E9%87%8C%E4%BB%A3%E7%A2%BC/510310472471.pdf)、[91 年](https://www.dgbas.gov.tw/public/data/dgbas03/bs1/%E8%A1%8C%E6%94%BF%E5%8D%80%E5%9F%9F%E5%8F%8A%E6%9D%91%E9%87%8C%E4%BB%A3%E7%A2%BC/510310482571.pdf)、[95 年](https://www.dgbas.gov.tw/public/data/dgbas03/bs1/%E8%A1%8C%E6%94%BF%E5%8D%80%E5%9F%9F%E5%8F%8A%E6%9D%91%E9%87%8C%E4%BB%A3%E7%A2%BC/66301462271.pdf)增删修订表。按下列来源核对分里前后的成员，分里树详见 [构建脚本](../scripts/build-reverse-splits.py)。底图采用仓库 2011-01-01 的 SEGIS 转制参考层（[上游](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012)），连江用 2015-10-01 村里界。逐文件摘要、原始成员 ID 和票表关联见[图形清单](../assets/reverse-split-references.json)。
- 基隆 1998-01-24 早于[新丰里从碧砂里分出](https://www.klzz.klcg.gov.tw/tw/klzz/971-99477.html)，[新富里又从新丰里分出](https://www.klzz.klcg.gov.tw/tw/klzz/971-99478.html)。同理追溯孝深里。按三期表将七区 157 里还原为 144 个统计范围。另核[仁爱区](https://www.klra.klcg.gov.tw/tw/klra/895-94935.html)、[和庆里](https://www.kljs.klcg.gov.tw/tw/kljs/748-94861.html)、[长安里](https://www.klct.klcg.gov.tw/tw/klct/805-100684.html)。
- 苗栗县仅[南庄乡九村](https://www.hakka.gov.tw/File/Attach/38903/File_73092.pdf#page=137)成套匹配。保留原表东村和西村的排版空格，只在匹配时处理这两个名称。[乡公所资料](https://www.nanchuang.gov.tw/News_Content.aspx?n=3436&s=133436)。
- 桃园县限[大溪](https://www.tycg.gov.tw/cp.aspx?n=38&s=475)及[平镇](https://www.pingzhen-hro.tycg.gov.tw/cp.aspx?n=12706)，新竹市限北区、香山区。原台中市仅西屯区，按 2002 年 14 个新增里反推。原台南市安南区仅处理理想里和分出国安、安富之前的溪东里。
- [东引](https://www.dongyin.gov.tw/chhtml/Detail/2536?mcid=97211)只有一条原表且与乡级对账，按乡显示，不能解释为单独中柳村得票。[莒光](https://etravel.matsu.gov.tw/trip/9b59097b-0a48-434f-bf7d-8ff6aaf924b2)只处理原表明确联列的两组村。
- 运行 python scripts/build-reverse-splits.py（Shapely 2）复建并校验并集、面积和重叠。node --test tests/reverse-split.test.cjs 检查原件摘要、归属、重复、票表及对账。4,867 项对账检查，另留 212 项未知记录。设置 MAP_TEST_URL 后运行 node --test tests/reverse-split-browser.mjs 比对页面实际图形。

## 逐表关联

|原表标识|投票日|关联行|原表行|未关联|
|---|---|---:|---:|---:|
|1992-legislative-regional-10003|1992-12-19|63|309|246|
|1992-legislative-regional-10018|1992-12-19|23|110|87|
|1992-legislative-regional-10019|1992-12-19|25|176|151|
|1992-legislative-regional-10021|1992-12-19|2|249|247|
|1994-governor-regional-10003|1994-12-03|63|369|306|
|1994-governor-regional-10018|1994-12-03|64|115|51|
|1994-governor-regional-10019|1994-12-03|25|197|172|
|1994-governor-regional-10021|1994-12-03|2|252|250|
|1994-provincial-council-regional-10003|1994-12-03|63|369|306|
|1994-provincial-council-regional-10018|1994-12-03|64|114|50|
|1994-provincial-council-regional-10019|1994-12-03|25|197|172|
|1994-provincial-council-regional-10021|1994-12-03|2|252|250|
|1995-legislative-regional-09007|1995-12-02|1|7|6|
|1995-legislative-regional-10003|1995-12-02|63|368|305|
|1995-legislative-regional-10018|1995-12-02|64|115|51|
|1995-legislative-regional-10019|1995-12-02|25|197|172|
|1995-legislative-regional-10021|1995-12-02|2|251|249|
|1996-national-assembly-regional-09007|1996-03-23|1|7|6|
|1996-national-assembly-regional-10003|1996-03-23|63|368|305|
|1996-national-assembly-regional-10018|1996-03-23|64|114|50|
|1996-national-assembly-regional-10019|1996-03-23|25|198|173|
|1996-national-assembly-regional-10021|1996-03-23|2|252|250|
|1996-president-regional-09007|1996-03-23|1|7|6|
|1996-president-regional-10003|1996-03-23|63|369|306|
|1996-president-regional-10018|1996-03-23|64|115|51|
|1996-president-regional-10019|1996-03-23|25|198|173|
|1996-president-regional-10021|1996-03-23|2|252|250|
|1997-mayor-regional-09007|1997-11-29|1|7|6|
|1997-mayor-regional-10003|1997-11-29|63|369|306|
|1997-mayor-regional-10018|1997-11-29|64|115|51|
|1997-mayor-regional-10021|1997-11-29|2|252|250|
|1998-council-mountain-10003|1998-01-24|63|369|306|
|1998-council-plains-10003|1998-01-24|63|369|306|
|1998-council-plains-10005|1998-01-24|9|132|123|
|1998-council-plains-10017|1998-01-24|144|144|0|
|1998-council-regional-09007|1998-01-24|1|8|7|
|1998-council-regional-10003|1998-01-24|63|313|250|
|1998-council-regional-10017|1998-01-24|144|144|0|
|1998-council-regional-10018|1998-01-24|64|115|51|
|1998-council-regional-10019|1998-01-24|25|196|171|
|1998-council-regional-10021|1998-01-24|2|252|250|
|1998-legislative-regional-09007|1998-12-05|3|8|5|
|1998-legislative-regional-10019|1998-12-05|25|197|172|
|1998-legislative-regional-10021|1998-12-05|1|262|261|
|1998-township-regional-10003|1998-01-24|63|369|306|
|2000-president-regional-10019|2000-03-18|24|196|172|
|2000-president-regional-10021|2000-03-18|1|262|261|
|2001-legislative-regional-10019|2001-12-01|24|195|171|
|2001-legislative-regional-10021|2001-12-01|1|260|259|
|2001-mayor-regional-09007|2001-12-01|1|1|0|
|2001-mayor-regional-10021|2001-12-01|1|220|219|
|2002-township-regional-09007|2002-01-26|1|6|5|
|2005-township-regional-09007|2005-12-03|1|8|7|

## 仍整份缺图的 22 份嘉义市原表

2010 年由 108 里调整为 84 里，涉及跨界调整。未取得可逐里配准的调整前图形，不能套用调整后的界线。

- 1992-legislative-regional（109 行）
- 1994-governor-regional（110 行）
- 1994-provincial-council-regional（110 行）
- 1995-legislative-regional（109 行）
- 1996-national-assembly-regional（110 行）
- 1996-president-regional（110 行）
- 1997-mayor-regional（110 行）
- 1998-council-regional（110 行）
- 1998-legislative-regional（110 行）
- 2000-president-regional（108 行）
- 2001-legislative-regional（108 行）
- 2001-mayor-regional（108 行）
- 2004-legislative-regional（108 行）
- 2005-mayor-regional（108 行）
- 2005-national-assembly-party（108 行）
- 2008-legislative-mountain（110 行）
- 2008-legislative-party（110 行）
- 2008-legislative-plains（110 行）
- 2008-legislative-regional（110 行）
- 2008-president-regional（108 行）
- 2009-council-regional（108 行）
- 2009-mayor-regional（108 行）
