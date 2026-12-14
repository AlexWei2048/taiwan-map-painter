# 1990 澎湖县议员及乡市长：明确推荐字样，供验收

任务 `b3c07713ada5e6dc976aaa84`（县议员）和 `7845e90495c0887831a87af8`（乡市长）；1990-01-20 定期选举。基线 `ce05b41c9fd753224091032fd65236642b3282a5`。

- 逐格复读[《建國日報》1990-01-21第2版](https://ens.phlib.nat.gov.tw/df_ufiles/paper/pb199001/pb19900121_02.jpg)的两份当选人简介。报纸明确区分「中國國民黨推薦」与只印「中國國民黨」。「推薦」有8名议员（马公第1区6名、湖西第2区1名、西屿第4区1名），另有白沙鄭武雄、西屿呂正黨两名乡长。
- 10项与《路與橋》第91期既有当选简表逐名、逐号相符；该研究仅保留原文，正式推荐字段仍为空。两种出版物可能同取自地方选务资料，不能视为两套独立官方文件。建议验收仅录明确印有「推薦」的10项；党名未带推荐、印「無」及留白不填，不改既有票数、当选或性别。
- 新增结构化证据：`sources/history-expansion/research/1990-penghu-explicit-party-recommendations/evidence.json`。验证：`python sources/history-expansion/research/1990-penghu-explicit-party-recommendations/verify.py BASELINE.json JAN21_PAGE2.jpg BACKFILL_TASKS.json`；原报图像字样已目读，脚本核对基线、号次、两任务及报纸文件指纹。
- 与 #607（选举人数）、#608/609（在任及实投）不重叠。不改生产、公共审计或网站。下一步仍追当届正式公报，补其余候选人推荐与四项统计。
