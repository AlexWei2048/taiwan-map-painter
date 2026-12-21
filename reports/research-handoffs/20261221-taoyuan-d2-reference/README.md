# 2010 年 1 月 9 日桃园县第 2 选区：历史参考地图
当届[中选会总报告 PDF 第 37 页](https://web.cec.gov.tw/api/file/bf2ad3fb-c7b3-4f00-bba5-6d6019a6910b.pdf#page=37)列楊梅鎮、大園鄉、新屋鄉、觀音鄉。票表文件不变；仅绘制已经独立核实的 93 个村里（依序 29、18、23、23）。不得推定其他村里为零票。
 
[楊梅公所](https://www.yangmei.tycg.gov.tw/cp.aspx?n=6741)记录 2010-01-01 六里分设、2010-08-01 改称楊梅市。原票表保留当届楊梅鎮；参考图明确为 2011 年 12 月，不是当届法定线，也不主张跨年完全同界。
 
用[内政部新旧代码表](https://ws.moi.gov.tw/Download.ashx?icon=.pdf&n=KDEwNTA3MTLmm7TmlrAp5qGD5ZyS5biCLeWNgOmHjOWQjeeoseS7o%2BeivOaUueWItuWJjeW%2BjOWwjeeFp%2BihqC5wZGY%3D&u=LzAwMS9VcGxvYWQvT2xkRmlsZS9zaXRlX25vZGVfZmlsZS80NDYyLygxMDUwNzEy5pu05pawKeahg%2BWckuW4gi3ljYDph4zlkI3nqLHku6PnorzmlLnliLbliY3lvozlsI3nhafooagucGRm)逐行同时验证旧码、参考资料打包所使用的新码、乡镇与村里名称，未按前缀或地址推定。原始向量为固定[2011-12 参考版本](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012)的 `villages/68000.json`（atlas.json）及 `towns.json`。与中选会原 PDF（cec.pdf）、内政部对照表（moi.pdf）、正式场次票表（votes.json）在同目录，由 `/usr/bin/python3 taoyuan-2010-d2-reference.py` 重放。93 个原始及展示形状通过拓扑检验，无修补，项目既有第 3 选区图层不变。
