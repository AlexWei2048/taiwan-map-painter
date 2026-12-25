# 屏东 2009 县长瓦磘村、山腳里：历史参考候选

Base 296bced5997e5cd45706c12cf554029bcba4ae1c. 新增两个地图对应，既有正式票表、县内其他票种、已显示的 436 单村和 11 整组不改。不是投票日法定界线。霧臺、三和不纳入本批。

- 当届原表：https://web.cec.gov.tw/api/file/1ac8f193-df04-4a11-9f09-a961cdb0449d.pdf ，新园乡 462、463 所，同一单村；曹 506+375＝881、周 225+228＝453、有效 1334，与已入库原票逐值相同。
- 同届乡长公开原表 https://web.cec.gov.tw/api/file/22ce92e3-da49-4565-b2c8-cc4a8cfee881.pdf#page=42 及议员 https://web.cec.gov.tw/api/file/c9cc78e4-010f-42f1-86a4-9d1d05829115.pdf 格式中同列新园乡 462、463；PDF 文字抽取的罕见字不作名称裁定。
- 选前 2006 屏东县选委会 https://web.cec.gov.tw/api/file/61285505-315c-4348-9168-85f0f36551ba.pdf#page=32 、后续 2014 正式名册 https://web.cec.gov.tw/api/file/49c0cb9c-825e-4e1e-aa8d-e6a3537a3bb9.pdf#page=23 均为「新園鄉瓦磘村」；官方代码表 https://build.fhir.org/ig/fhir-nidrs/nidrs/CodeSystem-cdc-village-code.html 对应 10013170001。
- 沿用已收录 SEGIS 2011-01 历史参考源 `reports/research-handoffs/20261224-pingtung2009-whole-groups/source-2011-10013.topo.json`（SHA256 d5dd7d04bbf054d7ec0879df6a606cb9a8f7ccfd9ce66578ab74adecdbe4ecd1），该编码唯一，原拓扑名称「瓦瑤村」保留于几何 nameOfficial，使用规范票表显示；不做通用异体名替换。OGR/GEOS 验证几何有效，按 EPSG:3826 与同源其他多边形无 >0.01 m² 重叠。投影沿用现有旋转 Mercator，仅新增显示几何。

同样证据链新增恆春鎮山腳里：同一县长原表 198、199、200 所票分别为 318/317、270/237、305/267，严格重放为 893/821；同日乡长原表第12页及议员第58页均有三所同列。2006 縣選委會同一本里長原票表的恆春鎮条目列「山腳里」各三所，2014 选委会正式公告同名 https://web.cec.gov.tw/api/file/0c41166a-0a5e-4077-b02c-160cc2592c5b.pdf#page=15 。同一历史拓扑仅 10013040004 为该镇山腳里，几何有效且基于原拓扑与其他村不重叠；保留正式票表原样「山脚里」及原图字形「山腳里」。

## 行政身份连续性：八版内政部户役政村里代码名册

内政部[历史村里代码下载页](https://www.ris.gov.tw/documents/html/5/1/558.html)；复放仓库已保存原件 `sources/history-expansion/research/2009-taoyuan-roster-reference/official-ris-rosters.tar.gz`，归档 SHA256 `29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215`。以下以 CP950 原样解码；「■」确为瓦磘村历史 Big5 资料的原始占位字元，非更名。两村都是 2009 投票日与历史图档之间同代码的独立行政单位；仅证明身份连续，不证明边界未变，更不等同 2009 投票日法定边界。2011 图源异体字保留，不用现代同名猜测。

| 民国版本及原档 | 压缩原件 SHA256 | 两村原印字段 |
|---|---|---|
| [98-06.zip](https://www.ris.gov.tw/documents/data/5/1/433161de-9ff1-4f0a-9b47-e329ddef8c90.zip) | `4b6e4d8dba87ee315f2211583a93341b5b9566b1eea367832da1db0fd7abf7c2` | `10013040004,山腳里　,`；`10013170001,瓦■村　,` |
| [98-12.zip](https://www.ris.gov.tw/documents/data/5/1/96de188f-8da4-4390-a402-fc0a70f1e047.zip) | `492facf39fae0e4f9ce4705b59ef6a96d3926a21babe99ab5c2f3e5233f4bb88` | `10013040004,山腳里　,`；`10013170001,瓦■村　,` |
| [99-03.zip](https://www.ris.gov.tw/documents/data/5/1/22d950e3-a002-4c9e-8d1d-3105d69b8397.zip) | `949d7b91de0c96846348b3dd2739723f84d33cf95970c6ab06651e7f3b032dd5` | `10013040004,山腳里　,`；`10013170001,瓦■村　,` |
| [99-06.zip](https://www.ris.gov.tw/documents/data/5/1/83bb16ac-ebcf-44cb-9431-4103afda0ee0.zip) | `a1daba08b3184467c79fa53bf8cd8fc4990e0557776723add19c41383e694de9` | `10013040004,山腳里　,`；`10013170001,瓦■村　,` |
| [99-07.zip](https://www.ris.gov.tw/documents/data/5/1/52c823b0-63f5-4c8b-8727-cfc8771eba4e.zip) | `15af20482b8d624d4a73ce155eefcad15ab29c0b81d994d133fe9eef0e74972a` | `10013040004,山腳里　,`；`10013170001,瓦■村　,` |
| [99-10.zip](https://www.ris.gov.tw/documents/data/5/1/35540a0a-6864-4dac-8354-9732eef57e26.zip) | `3105dec6a59bc22b48eb85cfe732c413e141ef0701b4325c163220b1b59b798e` | `10013040004,山腳里　,`；`10013170001,瓦■村　,` |
| [99-11.zip](https://www.ris.gov.tw/documents/data/5/1/79be09c2-b143-4406-90f9-ac748d6bc8a5.zip) | `8830cbe98893cf60ea72ff45655f1f37c43b30b25cf0682545c348b8339d8d36` | `10013040004,山腳里　,`；`10013170001,瓦■村　,` |
| [101-12.zip](https://www.ris.gov.tw/documents/data/5/1/76c9617d-1d89-4f06-937f-f660e05103fe.zip) | `eb1e4992f4cec6058657317d73d8b9e3b58cdb58c5d75d3f8ccebba8e5e0db44` | `10013040004,10013040,山腳里　,`；`10013170001,10013170,瓦■村　,` |
