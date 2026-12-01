# 2001、2004年区域民代原始名录复核

- 两届均使用中选会原始候选人CSV公开镜像（elcand）和行政区代码表（elbase），选区号次连续，按原档当选标记计数。源链接、Git blob校验值及29选区、25县市独立计数存于 sources/history-legislative-2001-2004-original-roster-counts.json。
- 2001年434人、168席；2004年368人、168席。与站内既有县市汇总50组全部一致。2001台北县23+19+27=69人，叶宪修18号存在且未当选；政大68人的汇总为漏计。中选会逐人得票页 https://db.cec.gov.tw/ElecTable/Election/ElecTickets?areaCode=00&cityCode=001&dataLevel=A&dataType=tickets&deptCode=000&legisId=L1&liCode=0000&prvCode=03&subjectId=L0&themeId=dbf33acb7a3fdbef8add05a981734a75&typeId=ELC 亦支持其22,784票。
- 2001台北县、高雄市有效票的旧差异已有运行时修正（sources/history-legislative-2001-vote-reconciliation.json）；本轮未重复改票。新版审计已验证修正后的县级有效票。2004五市席次差异现在另获原始CSV支持。
- 100项县市候选人数及当选人数专项证据增强；不将汇总匹配视为逐人名录、投票统计或边界全量核验。未修改候选人结果。
