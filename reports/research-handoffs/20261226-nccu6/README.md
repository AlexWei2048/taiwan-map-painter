# 2024 年台湾地区领导人选举六县市村里核验及合报提示

基线 d339e86。仅供 #901 统一发布者在最新主线复放。候选分支不覆盖正式文件。

从仓库根目录运行，先核对输出，再写入。若断言或锚点失败，请检查差异，保留主线变更。

```sh
D=reports/research-handoffs/20261226-nccu6
python "$D/replay.py"
python "$D/replay.py" --apply
python "$D/map.py"
node --check history-villages.js
node --check history-loader.js
# 另开本地静态服务器并安装 Playwright 和 Chromium
MAP_TEST_URL=http://127.0.0.1:8765/ node "$D/browser.cjs"
```

政大选研中心原页归档 nccu.tar.gz 内附 urls.json。SHA256 为 8d1c4c9f65d5878282328c038d5a441983adc96f92a35ba192b951442db605b0。五处异名见 replay.py 的 aliases，仅用于对应原表。基隆、新竹市、嘉义市、金门、连江、南投共 35 乡镇市区、675 个原统计单元（含 11 个合报）。三渠道逐项核对 2025 项得票，渠道可能同源。政大与中选会核对 2700 项统计，其中 18 项政大无效票为双横线，按投票数减有效票复算并对照中选会明确记录。逐乡及县市核总。仅修改 verification，不改变边界、票数、名录或合报关系。

map.py 只运行一次。鱼池乡新城村、共和村另计合报有效票，领导人 339、区域民代 330、政党票 331。嘉义市东、西区领导人选举另计 286、220。按票种和范围显示，不拆票。请统一刷新审计、任务库及相关清单，核验正式分片仅 verification 变更，完成发布检查及线上复测后回执。
