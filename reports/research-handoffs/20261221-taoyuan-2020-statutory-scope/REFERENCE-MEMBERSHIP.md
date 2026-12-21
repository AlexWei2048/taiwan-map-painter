# 2020 桃园地区民代：公告范围与日期参考图

中选会[第1083150480号公告](https://web.cec.gov.tw/api/file/7cd04cb7-f961-48b3-a62d-44241fec9b38.pdf#page=7)逐区乡镇与村里归属和[2019-11-21 内政部村里参考图](https://github.com/AlexWei2048/taiwan-map-painter/blob/ed2d8237a61e98dcc89a6a4d219d22c4c51cc81d/assets/village-history/2019-11-21/68000.json)逐码、逐名同乡对账。六区参考几何分别 84、106、73、66、77、98，504 个图形唯一关联、零遗漏、零跨区重复。桃园与中坜的「青溪里」不会因同名跨乡合并。脚本固定 SHA-256、通过 pdftotext 重读公告，检查每个图形的包围框和封闭路径；并非权威边界测量，也未为全乡公告制造「公告逐村列名」证据。CSV 标明整乡适用与逐里列名。

政府开放平台[历史资料 114715](https://data.gov.tw/datasets/history/114715)可读，目录保留22县市旧分区数据端点，页面主要字段仅列 areaCode、areaName；它是选区目录的线索，不能作为几何档案。实测桃园、台北、连江旧端点为 HTTP 503；尚未取得中选会发布的投票日几何原件。已对账的2019-11-21图属历史参考，不标为投票日精确边界；本次仅保存可重放关联，没有改网站现行形状或票数，不收掉 #371。

复现：`python3 replay-reference-2020.py CEC.pdf 68000.json output.csv`；比对同目录 CSV。
