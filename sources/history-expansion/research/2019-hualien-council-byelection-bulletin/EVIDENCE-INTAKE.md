# 2019 花莲第8区：辖区证据导入预检
基线 `2c396d394eab4ea375094b10cec26cb37dc7d641`。当届有明确逐所辖村栏，并不是凭地址推断。官方公报2页、既有转录两次复放同字节；28所、5乡市、103条原印所与村里关系（94个乡镇内唯一名称）；10所跨村合设不拆，18所单村。公布用印本已由原#539证据入库，实取SHA、日期、发文字号、当选人、票数均与主线相同；仅确认不再录入。结果清册为整选区，候选得票2730/3308、选举人数15693、实投6098、有效6038、无效60与正式同值，不能按28所分票。

候选仅明确辖区证据挂接，不建议套用 precinctReturnEvidence，不产生票数或四项、不关闭 `#town` 或村里票表任务，不判断法定村里代码或历史边界。已核机关原件；政大及 TaiwanVotes 逐所粒度未核，不把同机关多个文档当三源。

复现：固定两原PR的源文件分别放入工作目录 365/、337/，正式/实取Pages放于 assets/、live/、sources/、reports/（路径见脚本）。公开原件本路径名：bulletin.pdf（a35c21d9-0dc6-4ee6-abea-0055f49b73d1）、results.pdf（03a08e80-bb30-4451-bfe3-374ea9c7af79）、winner-signed.pdf（fc37aafe-1c62-4815-90c7-a0b82197ec36）、qingshui.pdf（c18c374c-dfba-43ce-9d9b-fd0e3f3d16cd），均在 https://web.cec.gov.tw/api/file/ 下，以 .pdf 结尾。执行 `python 365/extract-village-scope.py bulletin.pdf --out fresh.json` 后运行 `python build-candidates.py .`，只输出两份候选。清水扫描先目视结果表，不能把哈希比对当成OCR。