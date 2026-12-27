# 1996 国大代表区域票六处参考地图候选

本批补证 #1414 原留置的六村。仅供 2011 年历史参考，无投票日法定边界结论。未新增票数或投开票所对应关系。原表与逐乡闭合见 proof.json。

在隔离工作树核验，原始 history-village-core.js 的 Git blob 为 496627385307e56932876aa9fdc97bba4ce5f85a。若文件已变，先复核变更。runtime.patch 含地图匹配与四湖两处补图。埔心复用原有路径。保留原始统计代码和图层名称。只在依据、票数和图形都对应时补入，不改原始数据。

在临时副本根目录准备原始仓库的 assets 和 history-village-core.js，复制本目录 proof.json、replay.cjs、geometry.py、runtime.patch 至该目录。执行以下步骤。geometry.py 使用 Linux GEOS C 库。

```sh
cp history-village-core.js original.js
git apply --check runtime.patch
git apply runtime.patch
node replay.cjs
python geometry.py
```

独立测试结果为彰化 297 → 301，云林 192 → 194，既有定位标记 231 和 182 不变。六村票数篡改、图形修改及重复 ID 均拒绝。六个多边形有效，未检出正面积重叠。原始比对采用对应版本的登记项和两个县的图层。候选未修改生产分支，正式接入前需在最新版本重跑完整审计，核验缓存版本、地图显示、导出与部署。
