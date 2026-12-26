# 1994 雲林鄉鎮長：西螺同届征召证据、二仑身份对照

本研究以 main `71e1f314a7f6cdf71aab918b825d3d37ccd7dabd` 为基准，仅补研究证据，不改正式数据或审计。

- **西螺镇，任务 `8cad5a27f78ab6403a025796`**：[林中禮自述](https://alumnusntue.ntue.edu.tw/p/405-1020-11066,c1992.php?Lang=zh-tw)明确指第十二届镇长选举，且写明由民主进步党征召参选。现库同届该字段为空；可作为当届推荐的直接证据供主项目裁定，不冒称已核对选委会正式公告。公所年报的既有三人及总票不重复提交，缺另两名姓名、逐人得票及号次。
- **二仑乡，任务 `4b2dbeaafc156fd2b47da18d`**：[雲林縣選委會2026大同村公报（PDF2）](https://eebulletin.cec.gov.tw/115/11%E9%9B%B2%E6%9E%97%E7%B8%A3/05%E6%9D%91%E9%87%8C%E9%95%B7/%E4%BA%8C%E5%B4%99%E9%84%89/1118%E4%BA%8C%E5%B4%99-%E6%9D%91%E9%95%B7%20%E5%85%AC%E5%A0%B1.pdf#page=2)明确将鍾合郎与第十二届二仑乡长对应；性别男与现库一致。只用来核对身份，不把2026年的推荐、号次或得票用于1994。旧地方文献任期两栏日期重叠，不能用它填投票日现任。
- **仍待**：西螺与二仑完整原票表。西螺《镇志》公所链接403；苗栗《苗栗文献》第9期第27页只有公开著录、无可读原页。优先按届在地方馆藏找选委会结果清册和选举公报，避免再次用近届票数或县镇合计替代。

验证：`python sources/history-expansion/research/1994-yunlin-nomination-identity/verify.py assets/history-local-1994.json reports/backfill-task-library.json`。
