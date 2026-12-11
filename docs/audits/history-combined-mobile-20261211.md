# 窄屏全国历史组合地图留白优化（2026-12-11）
基线：a13289563c48c5589f574ead389407f8a287c6dd。检查上一轮 GitHub Actions 真实地图截图 history-2026-council-legend-mobile-after.png，390px 全国议员三联图上下有大量留白；SVG xMidYMid meet 已由屏幕宽度约束。生产 CSS 原规则 82dvh、min-height 650px。仅当 480px 以下、视口高至少600px、图鉴全国组合地图且图例已经外置时调整为 400—530px，排除县市、补选、分析、嵌入及独立席次地图；不改变 SVG viewBox、标注、政党配色、数据或导出代码。
局部 Chromium 最小布局 fixture：320/390/480px 旧 CSS 分别 692.08px，全部触发失败；修改后 400/438/528px，实际 SVG scale 和面板绘制高度完全相同；768/1440px、县市、分析、补选、嵌入、不外置图例均不受影响。fixture 用抽象面板验证尺寸，不是实际地图截图。新增真实站点三尺寸回归及320px视觉场景，待完整CI与真实图对比后合并。
