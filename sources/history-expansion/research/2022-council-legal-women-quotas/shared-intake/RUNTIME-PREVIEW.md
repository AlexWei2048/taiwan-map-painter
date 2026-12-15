# 2022 议员跨区共享妇保：只读接入预检

适用于 #157，正式基线 `3da8deacab881f4e97785583dd24d6fb378853a8`。不修改网页、正式资产或正式审计。不加入 #976。

## 模拟入口

1. 先走项目原有 `HistoryLocal.reconcile2022Council(raw,meta,norm)` 及 `correctElectionDates`。
2. 再以专包中的双镜像稳定 ID、县、票种、选区号、原有 0 占位、应选席与选举日期核对，给运行时两个副本分别附 `reserved_seats_group`／`womenReservedGroup`。不要把整组名额填到单区原字段。纯函数 `applyOverlay` 不写回输入。原片包含215区／910席，不变。
3. 现有表格、区票右侧与CSV三处使用相同的真实 `sharedWomenText`，在预检中定位到三个调用点并复算 21 个共享标签。14个零组成员显示 0 席，同时保留组 ID。预检没有打开浏览器或下载CSV，不宣称已通过端到端测试。
4. 聚合按组ID且筛选范围需覆盖整组才计一次；只选组内一员，应保留“组覆盖不完整”而非可解释为本区零名额。旧单区合计155、共享十组（其中6组为0）共6，整届控制161。这不是新设6个法定名额。可用 `summarize` 校验；正式统计与CSV汇总仍由主Chat接线。

## 复现

为 main 和实取 Pages 分别保留 `history-local.js`、`history-2022.js`、`history-query-cache.js`、`assets/opencc.js`、`assets/history-2022.json`、`assets/history-council-districts-2022.json`：

```sh
node preview-runtime-attachment.cjs /path/main /path/live
```

两个结果深度完全相同；移除本次仅附加的组元数据后恢复完整原快照，包括候选、票数和席次。拒绝重复成员、错票种、被拆分的名额、错席次、无效contestId和已有接线。配套 `runtime-attachment-receipt.json` 为脱离生产的可复放回执。来源层级和三源状态承原包（中选会当届公告；其余两源未宣称同口径可得）。
