# 高雄凤山 2026 年 7 月 1 日里邻改编证据

- 对应既有行政事件 `kaohsiung-2026-07-01-reorganization`，研究记录 `2026-kaohsiung-fongshan-official-neighborhood-crosswalk`。选举参考：2026-11-28 高雄市长；2024-01-13 领导人票仅供旧里标签定位。基线 6ed5ae4e350cc8154a275ffd0fd78c9d148b1b0a；避开 #810/#840 的参考图及 #841/#842 其他分区。
- [凤山户政生效公告](https://fongshan-house.kcg.gov.tw/News_Content.aspx?n=D0DA505FC068C576&s=13F067C5AD4C5A18&sms=0BC7A7031A1ACB64)与[永安区公所总索引](https://yongan.kcg.gov.tw/News_Content.aspx?n=38D0A74068A87ABC&s=CBB67DC8200210FF&sms=AD99DD8E0286DA69)附件字节相同，属同源。19 页逐页核日期、页码、调前后栏；去重 17 组。縣口里 10 邻转成功里；成功里还有 7 组里内邻号调整。主库已有里级合并事件，本批仅提交首次取得的较细邻级证据。
- 可验收：原件支持的「所列门牌范围」旧→新里邻关系及物理页码。仅参考：选举票表标签索引。待核：当届精确几何及各票种投所辖区。无拆票、无跨届等界推断；无门牌行输出。
- 复现：运行 `bash fetch-inputs.sh`、`python verify-kh.py` 后，对比 `results-fongshan/*.json` 与本目录三个对应 JSON；`metrics.json` 载输入指纹。生产数据、审计和上线不在本 PR。
