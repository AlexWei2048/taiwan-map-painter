# 2026 县市议员原表定位

在最新发布工作树中执行，先处理前三批，再执行此批。需要 Python xlrd。原始压缩包为中选会公开的 https://vote.cec.gov.tw/home/assets/all.zip ，SHA256 29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d。检验以原始县表3-2、选区工作表、乡镇、原单元全名及现有投开票所清单为准。原始工作簿的换行合报只在续行无数值时拼接，保留合报。13处私用字按县市、选区、乡镇、投开票所和原字限定。候选人按号次列核对。未新增投开票所对应关系，未拆分、填补或修改选举结果。仅恢复原表链接，来源相同，不计新增独立来源。已有直接链接优先保留。

在应用链接修正前生成当前缺少来源的单元清单。若计数已变，先排查其他新发布的来源更新，不以旧文件覆盖。

```sh
D=reports/research-handoffs/20261226-council-rows
node "$D/missing.cjs" > /tmp/links-before.json
curl -fsSL https://vote.cec.gov.tw/home/assets/all.zip -o /tmp/all26.zip
python "$D/check.py" /tmp/all26.zip /tmp/links-before.json --apply
python "$D/links.py"
node --check history-villages.js
node "$D/missing.cjs"
MAP_TEST_URL=http://127.0.0.1:8765/ node "$D/browser.cjs"
```

预期 14 县市 27 份县市票种，6316 个原始单元，20717 个候选人票格、25264 个统计字段，缺链接复扫输出空对象。核对所有变化分片删除新增的 councilWorkbook2026 后与原始 JSON 完全一致。发布方需重新生成清单和审计，并执行完整回归及线上核验。
