# 历史参考图接入候选

基线 c8b3a3a。由唯一发布执行者串行验收，发布分支须在最新 main 重新生成审计，保留最新加载器版本与并行改动。此处数据只表示参考几何，投票日准确界线增量为零。

|选举|几何参考版|原单村匹配|候选单村匹配|
|---|---|---:|---:|
|2014 县市长花莲|2014-07|176|177|
|2016 地区领导人|2015-10|7579|7794|
|2020 地区领导人|2019-11-21|7665|7706|
|2022 县市长（含嘉义市重行选举）|2022-11-18|7711|7724|
|2022 乡镇市区长|2022-11-18|3218|3219|

另有 2026 年 15 条括注字形关联，合并单元整组可展示净增 23。无单村里退化，不拆票。2016 官田东庄、西庄与关庙龟洞使用当届原表所对应代码。屏东玛家三和村为附图，不能覆盖邻村。图形经简化、投影与量化，跨县接缝不能当作法律界址。2014、2016 日期为月精度，首日仅作索引。2020 的宜兰、花莲沿用既有同版转制文件。2015 年 12 月和 2014 年 9 月 SEGIS 目录的底层图分别为 2015 年 10 月和 2014 年 7 月。

图资出自内政部 SEGIS、[地政司历史图资](https://data.gov.tw/dataset/130549)，取用 [Kaz9487/tw-election-atlas 固定版](https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo) 的 10309、10412、108、111 版 TopoJSON，按[政府资料开放授权条款第1版](https://data.gov.tw/license)注明来源。仅取几何与地名。解码共享弧、修复无效面，按 build_current_villages.py 的投影和外岛插图坐标转为 SVG。各县原图、转制文件散列见 assets/village-geography.json。少数丢字按当届具名票表、同域唯一编码恢复显示，保留原图名与记录键。

复验使用 node scripts/audit_village_elections.cjs、node scripts/audit_legacy_legislative_boundaries.cjs、node --test tests/*boundary*.test.cjs tests/*village*.test.cjs tests/history-geography*.test.cjs tests/history-legislative-split*.test.cjs 以及 tests/village-browser.mjs 的历史图层、嘉义重选、移动与桌面用例。村里审计 23 套、96,142 单元、596,618 票格，零读取错误。审计、任务库与部署核验由当前发布分支统一生成。

早期范围待核包括 1987/1988 屏东补选、1990 原台中县市及花莲澎湖、1994 新竹市分里原始线位与八个少数民族区。1989 区域民代、1991/1996 国大代表和 1992—2004 区域民代的文字归属与当届测绘几何分别记录。不得因本批替换参考图关闭上述任务。

## 新竹市第四届议员

重新取得[续修新竹市志第895页图版](https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/069cf396-5b46-463d-9b7c-ed8e661e2c6d/84e7118c-6f05-43db-b411-3b76ff4e869e.jpg)，SHA-256 8a0e5d92a97190cd177e221a4c65dfa742a0c7b96946772dde257240c9fc1221，与档案一致。表5-6转录省选委会公告，逐栏核对 33、14、12、27、23 里，109 个里名无重复。1994 年选区表显示全部里名，原字保留 printed_villages。前四区各占东或北区的一部分，不能整区填色。四条 district_scope 缺失改为四条 historical_boundary 待核，票数不变。全量数据审计无读取错误，缺失 952→948，待核 827→831。发布日期由主线验收确认。
