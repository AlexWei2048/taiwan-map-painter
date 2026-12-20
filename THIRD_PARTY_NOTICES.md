# 第三方来源与许可

## 选区定义与对应关系

议员和立委选区定义来自中央选举委员会公开数据，依政府资料开放授权条款第 1 版使用： https://data.gov.tw/license 。议员公告： https://www.cec.gov.tw/central/article/63625 ；立委范围： https://data.gov.tw/dataset/170247 。边界版本分别为 2026 年区域议员选区和第 11 届（2024 年）区域立委选区。

议员村里对应关系参考 kiang/db.cec.gov.tw，Copyright (c) 2021 Finjon Kiang，MIT 许可，许可原文保留在 assets/LICENSE-election-mapping.txt（源码包中位于 assets/）。选区划分仍以官方公告为准；此对应关系不包含当前候选人、真实得票或预测结果。

本项目原创网页代码采用 MIT 许可证。第三方资料与程序保留其原有许可，MIT 不取代第三方权利声明。

- 地图：内政部国土测绘中心开放行政区边界，经 dkaoster/taiwan-atlas 转换、简化和投影。项目 https://github.com/dkaoster/taiwan-atlas ，MIT 许可文本见 assets/LICENSE-taiwan-atlas.txt；原始政府数据的许可和说明以该项目列出的来源为准。
- 简繁转换：OpenCC-JS 1.0.5，https://github.com/nk2028/opencc-js ，许可见 assets/LICENSE-opencc-js.txt。
- 政党名称与十六进制色值：用户指定的维基百科《Template:中華民國政黨色彩/doc》，https://zh.wikipedia.org/wiki/Template:中華民國政黨色彩/doc ，核对日期为 2026-10-28。此处收录名称及色值事实，并提供来源链接；原页面说明文字未收录。预设目录包含历史政党，不表示当前登记状态。

地图仅供示意，行政区代码和几何数据来自上述地图源；离岛在部分视图中经过移位。用户填色数据不包含在本源码包内。

## 政党标志

按用户指定的维基百科政党标示模板核对 27 份原始图档。各自的作者、原图链接、来源及许可全文说明见 `assets/LICENSE-party-logos.txt` 与 `sources/party-logos/manifest.json`。图档的原有许可不由代码的 MIT 许可取代。预设中的历史政党名称与标志不表示其当前登记状态。

2026-10-30：社会民主党党徽使用用户上传的 `SDparty_logo.png`，作为政党识别图案。原图留存于源码包 `sources/party-logos/sdp.png`；权利归原权利人。本次补充的候选人号次参考用户指定的中文维基百科2026年议员及乡镇市区长选举列表，逐人来源与页面快照保存在 `sources/election-2026/wikipedia-20261030/`。

2026-10-30：司法改革党标章取自该党官网（https://jgm071023.wixsite.com/jrporg ）公开的“标章.jpg”，原图留存于 `sources/party-logos/jrp.jpg`；权利归原权利人，仅作政党识别。该党党章未规定官方代表色，网页使用标章中占比最高的蓝色 `#549DBF` 作为地图识别色，不表示该党正式指定了官方色彩。

## 地图几何运算

选区与乡镇市区图形求交使用 polygon-clipping v0.15.7（https://github.com/mfogel/polygon-clipping），MIT 许可；发行版自带依赖声明，完整许可见 `assets/LICENSE-polygon-clipping.txt`。不改变选区原始地理资料。

### 宜兰、花莲 2015／2019 历史村里参考图

数据提供：台湾内政部统计地理资讯服务平台 SEGIS（[2015 年版本表](https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482)）、台湾内政部地政司（[2019-11-21 村里界目录](https://data.gov.tw/dataset/130549)）。依据[政府资料开放授权条款第 1 版](https://data.gov.tw/license)使用。通过 [Kaz9487/tw-election-atlas 固定版本](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo)的简化边界转制，岛屿调色盘重新投影并与原始选举票表逐单元核对。未直接取得官方原始压缩包，不作为投票日法定界线；未引用该项目的得票数据。配对、文件指纹和显示限制见 `reports/research-handoffs/20261220-east-coast-reference-replay/`。

### 台北、南投、台中补选村里历史参考图

资料来源为地政司[村里界历史图资](https://data.gov.tw/dataset/130549)，采用 [Kaz9487/tw-election-atlas 固定版本](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo)的 111 年版（用于两场 2023 补选）与 110 年版（用于 2022 台中补选）简化转制。按[政府资料开放授权条款第 1 版](https://data.gov.tw/license)使用。按当届法定选区和原印票表逐村核对、投影并裁限显示范围；不把衍生边界作为投票日法定图，也不采用上游票数。核对和证据见 [逐村配对候选](https://github.com/AlexWei2048/taiwan-map-painter/commit/cc83583665c856ac9fbd955212262534eb67eff5)。

### 金门、台南 2019 补选村里历史参考图

数据同属内政部地政司[村里界历史图资](https://data.gov.tw/dataset/130549)，使用 [Kaz9487/tw-election-atlas 2018 年简化版](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/107)，依据[政府资料开放授权条款第 1 版](https://data.gov.tw/license)。逐村配对与投影指纹见 [验收前证据](https://github.com/AlexWei2048/taiwan-map-painter/commit/0b9733e335f4995d55037527a717fd1ee40b2bdd)；仅供参考，非法定界线。乌坵分图不改变统计范围和原始坐标，独立比例尺只用于查看。

### 新北、彰化、台北 2019 补选村里历史参考图

参考几何沿用台湾内政部村里界开放资料，经 [Kaz9487/tw-election-atlas 固定版本](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo)的 107 年简化版转制，适用[政府资料开放授权条款第 1 版](https://data.gov.tw/license)。本项目按当届官方公报逐村匹配中选会既有正式票表，并重新投影；未重用第三方票数，也未取得该版官方原始压缩包。参考图不是当届法定界线。新北第 3 区 103 个、彰化第 1 区 119 个、台北第 2 区 63 个村里，按场次绑定，不与台北 2023 年补选共用几何文件。出处、文件指纹和验证记录随候选保存。

### 2015 南投、彰化、台中补选村里历史参考图

采用 [Kaz9487/tw-election-atlas 固定版本 10309](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10309) 的 2014 年 9 月简化参考图资；[内政部统计地理资讯平台](https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482) 列有各版图资时序。政府地理资料依据[开放授权条款第 1 版](https://data.gov.tw/license)使用。依据 2014 年两份中选会公告确定 2015-02-07 补选范围，将简化参考图与三场已上线官方原表逐村核对、重新投影。南投竹山一处原图编码无法显示的硘磘里，仅凭当届公报及其 10008040005 官方代码复原图面名称；不改原票表、无村里归属推定。参考图不作为投票日法定界线，原始图资、匹配及再现说明见 `reports/research-handoffs/20261220-2015-three-by-election-reference/`。

### 2011 台南、高雄及 2013 台中补选村里历史参考图

参考几何取自 [Kaz9487/tw-election-atlas 的 10012 固定版本](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012)，依[政府资料开放授权条款第 1 版](https://data.gov.tw/license)。以三场正式票表及选区原公告限定对应范围，2013 台中大里区仅东湖里与西湖里；2011 台南采用原开票表已裁定的安平/南区归属。简化参考图有版本日期，不作为投票日法定界线；复现及校验记录见 `reports/research-handoffs/20261220-2011-2013-reference-and-combined/`。
