# 村里首批本地验收

- `node --test test-ui-contract.cjs test-history-legislative-party.cjs tests/*.test.cjs`：1369通过，0失败。
- `node --test tests/village-browser.mjs`：5通过，0失败；真实Chromium，桌面1440×1000、手机390×844，隔离浏览器资料。
- 场景：台北松山区33里与全市456里；连江复兴村/福沃村合并票表不拆分、不填图；缺年提示；三届分段点；四种民代票；金门、澎湖切换；上下级切换；浏览器刷新恢复；CSV/SVG/PNG实际下载、顶部导出预览使用当前村里统计图而非旧地图、代表点真实鼠标点击与键盘操作；页面无JS异常、移动端无水平溢出。
- 参考几何：2026-11-26现行官方图资；未认证当届边界。源统计与地图覆盖分别审计，所有当届准确边界和跨年关系仍待。
- 截图：desktop-statistics.png、mobile-map.png、mobile-observation.png。
- GitHub CI与发布尚待，按本轮PR实际结果验收；本文件只记录已执行的本地证据。

同步main 4fcea7a5后，补充全国/县市村里概览不触发村里碰撞布局的回归；乡镇村里继续合并延迟计算。导出预览新增村里筛选变化时作废旧预览测试。1369项全量Node复验通过。
