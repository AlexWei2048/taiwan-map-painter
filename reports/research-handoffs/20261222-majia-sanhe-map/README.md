# 屏东玛家三和村：独立参考附图候选（不改正式地图）

来源：[内政部国土测绘中心开放资料7441](https://data.gov.tw/dataset/7441?page=2)，政府资料开放授权第1版。按发布机关注明的[海外下载](https://maps.nlsc.gov.tw/download/%E9%84%89%E9%8E%AE%E5%B8%82%E5%8D%80%E7%95%8C%E7%B7%9A(TWD97%E7%B6%93%E7%B7%AF%E5%BA%A6).zip)取含 1120317 主档及 Town_Majia_Sanhe 附档的包，SHA256 e028e5a750eee48cf7913330655e5e5c5bb1f176868fbd0afdfc661fca60557c；附档 shp SHA256 17860cf05759054427c7f0b168929665563c06224287123a891b178cdaf741c6。

附档只有一笔乡镇代码，并非一张可整包当成三和村的图：EPSG:3824 → 3826 后 GEOS 合法，包含两块。第一块 61,676,674 平方米，和主档整个玛家乡的对称差约 1.28 平方米，绝不能整块着村票颜色。第二块 5,332,865 平方米，独立飞出主乡轮廓且符合官方所指附图，和同版长治、盐埔主图分别重叠约 2,563,767、841,772 平方米。以 EPSG:4326 GeoJSON 保存第二块的原点列（36环点含闭合）。它是测绘参考、不是投票日法定村界。2021公告有厘整，[历史工作报告图3-2](https://ws.moi.gov.tw/Download.ashx?icon=..pdf&n=QlI1NTE2NjAucGRm&u=LzAwMS9VcGxvYWQvT2xkRmlsZV9OTFNDL3VwbG9hZGZpbGUvQlI1NTE2NjAucGRm#page=130)明确存在多版争议；不倒用2016/2020，不改邻村统计、边界或地图命中。

复放：分别用 `ogr2ogr -s_srs EPSG:3824 -t_srs EPSG:3826` 将附档及主档存为 GeoPackage，再用 SQLite `ST_IsValid`、`ST_GeometryN(geom,2)`、`ST_SymDifference`、`ST_Intersection` 核面积。转换独立参考候选使用 `ogr2ogr -f GeoJSON -t_srs EPSG:4326 -lco RFC7946=YES ... -dialect sqlite -sql "SELECT ST_GeometryN(geom,2) geom FROM sanhe"`。标注村码 100132800006 由[主计总处名录](https://eng.dgbas.gov.tw/public/data/dgbas03/bs1/%E8%A1%8C%E6%94%BF%E5%8D%80%E5%9F%9F%E5%8F%8A%E6%9D%91%E9%87%8C%E4%BB%A3%E7%A2%BC/%E5%90%84%E7%B8%A3%E5%B8%82%E5%8F%8A%E7%9B%B4%E8%BD%84%E5%B8%82/%E6%9D%91%E9%87%8C-all.pdf#page=137)佐证；未据空间推票。

下一步：仅考虑独立参考图层/小地图（不得遮盖邻村，不改变原地图汇总，明确来源/版次/争议），结合当届票表及选委会法定范围手动验收桌面、手机、导出及点击。主图未着色仍按待核计，不把准备候选当上线。
