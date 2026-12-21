# 2020 年区域民代选区公告全国对账

来源：中选会第1083150480号公告 [PDF](https://web.cec.gov.tw/api/file/7cd04cb7-f961-48b3-a62d-44241fec9b38.pdf)，印页1–13之区域席次及范围。完整复放22县市、73直选区（每区1席），9个全县市选区，24个涉及分里的选区，涉及12个乡镇市区、846个公告明列里。逐区核对73个唯一现有网站区ID，按同县市同编号匹配，不作当届几何认证。公告有明确分里的仅按当届列名、检查原印数量与每乡跨区不重复，不能同名跨乡匹配。

对站内共用图层 `assets/map-legislative.json` 的原始范围文字，经过相同繁简及版式归一后70/73一致，三个实质差异仅桃园1、3、4，已在 #1205 通过2020当届文本覆盖。此项不证明其余70区的现用图形是真实的2020边界，不能据此关闭 #371 或改任一精度状态。#1205 仍只接入桃园六个有日期的参考图形，其余不改。可用本索引优先寻找12个跨里乡镇的当届或日期参考图，不从县级票推里。

复现：`python3 replay-2020-national-scope.py CEC.pdf assets/map-legislative.json scope-2020.json`；`node compare-2020-scope.cjs scope-2020.json assets/map-legislative.json /absolute/path/assets/opencc.js scope-compare-2020.json`。
