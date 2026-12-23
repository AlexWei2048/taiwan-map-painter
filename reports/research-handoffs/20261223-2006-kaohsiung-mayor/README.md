# 2006-12-09 高雄市长村里原始开票（非验票后）
官方29页原印PDF： https://web.cec.gov.tw/api/file/265720de-f897-4000-96e1-87ad5d7e8797.pdf （SHA256见 proof.json）
839所均在原印表明确列行政区及里别，五候选票与四统计逐行对账。依印明里名汇总，不以投票所地址推测里别。457/459里政大、TaiwanVotes、CEC L及固定电子原档逐值一致；哨船頭原印省略「里」，电子、同日市议员名册证据一致。左营131/132原印「ㄅㄨ、南里/北里」与同日电子/议员名册对应票数交叉相反，保留原印两行，不拆分、推估或着色；城内11区全部原印含两行与正式父项闭合。CEC D部分乡父项四统计与原印不同，不作为裁定依据。验票后下级票表未取得，不将市级司法验票差额倒推下级。

同日市议员正式原印区里名、原报告编码与镇码逐项匹配，200个已验收2011参考图形复用；剩余257里不着色。非当届法定界。

重放：将 proof.json 的 sourcePins 中所有 [文件名, URL, SHA256, 旧获取SHA256] 下载到同一目录并逐个校验，保存 pins.json 为 sourcePins；pdftotext -layout official.pdf official.txt；运行 reconcile.py。运行 materialize.py 还需固定本轮底稿 dc5f324f638f1e3ca36c8d851dec2e3aedb272a4 的 assets/village-elections/manifest.json、assets/village-geography.json。材料只生成候选，须通过保护检查及上线核验。脚本输出的初始核验引用与正式候选 proof.json 对照。
