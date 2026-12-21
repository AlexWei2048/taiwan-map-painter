# 2020 台中区域民代：只接 4、5、6 区的当年参考图

[中选会 1083150480](https://web.cec.gov.tw/api/file/7cd04cb7-f961-48b3-a62d-44241fec9b38.pdf) 原 PDF 已下载核对，SHA-256 `64ca7a6aeef4887d23385009a45285dbaa7a9f24b8b1b9a6442c07a95a0c888f`。物理第8页载第4区西屯、南屯；第9页载第5区北屯、北区及第6区西、中、东、南。固定使用 2019-11-21 参考村里图，分别 64、78、72 个原图，按公告 2/2/4 个完整乡镇市区并集。三组合计 214 个村里原图。不更新任何原始选票或投票统计，不把参考图当成投票日法定边界。

以 GDAL/GEOS 重建三个并集，与既有八区研究相应图逐面比较，面积差小于 1e-8 SVG²；与台中其余区间也无正面积重叠。五个县的所有参考村范围框均和这三个城区的并集范围框不交叉，包含之前排除的六个无效图形。不因此认证其余五区；第1、2、3、7、8区仅保留原有示意。没用更晚的村里图或任意裁剪。

复放：从固定 `0c94b97a167dd1994e0063fe73b949493fb499a3` 的 `reports/research-handoffs/20261221-national-2020-scope/scope-reference-screen.json` 下载作 `national-proof.json`；从固定 `21ab04e61ed2049d495ae0696c92cccf9f04cb5f` 的 `reports/research-handoffs/20261221-taichung-2020-topology/66000.json` 下载作 `eight-seats.json`。运行系统 Python3（osgeo/OGR）`verify-core.py 仓库绝对路径 放置复放文件的绝对路径`，生成 `safe-central.json` 并逐字节核对正式候选文件。
