# 2024 年民代村里票与屏东三和村附图

以 1c8a8e5a 为基线，与 e5e923f 的嘉义市范围修正一起测试。候选不包含覆盖式生产文件。2026-12-26 从 TaiwanVotes 获取原始 CSV，逐个 URL、SHA256 和范围见 pins.json。tv.tar.gz 的 SHA256 为 0b399e026f6b623850381bd640972de50de6ac5d80a0fff1ab42f29ec0d4beac。原中选会格式的 elcand、elprof、elctks 在 sources/villages/raw/2024 各票种目录。

排除已有核验记录的澎湖县。区域、平地、山地各 21 县市，共 23,076 个票种统计单元，242 个合报保留。以原始行政区、村里、候选人号次和姓名逐格对账，安南区两处原字形对照限定在原乡区。32,322、69,444、77,180 个票格分别与 TaiwanVotes 一致。四项统计只对中选会，未向 TaiwanVotes 归功。政大仍待查，分发渠道可能同源。仅写 verification，不改变票数、当选状态、名录、统计和原始范围。

玛家乡三和村只在 2024-01-13 单一票种和玛家乡范围、村代码和原表校验通过时显示。图形来自既有 20261222-majia-sanhe-map 目录的 2023-03-17 乡界附图飞地部分，未使用 2026 图，不叠加主图，不算新增法定村界。该附图与邻乡重叠。保留 35 个不同点及闭环，EPSG 3826 面积约 5332863 平方米。

在仓库根目录复放。若与上批合并，先应用上批，再执行本批。map 变更只应用一次。发布前重生审计、清单、任务库并检查保护测试和线上结果。

```sh
D=reports/research-handoffs/20261226-sanhe-tv63
TMP=$(mktemp -d)
tar -xzf "$D/tv.tar.gz" -C "$TMP"
python "$D/check.py" "$TMP"
python "$D/check.py" "$TMP" --apply
python "$D/sanhe.py"
node --check history-villages.js
# 在本地 HTTP 服务上运行
MAP_TEST_URL=http://127.0.0.1:8765/ node "$D/browser.cjs"
MAP_TEST_URL=http://127.0.0.1:8765/ node --test tests/sanhe-supplement-browser.mjs
```
