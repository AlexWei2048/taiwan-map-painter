# 双北 2018 议员资料候选，未发布
基线 b863a026b7309cb4951c110c751661e32cd56fed（#1261 内容树；如已合并需重新核对最新 main）。
用 apply-two-city.py <clean-checkout> <this-folder> 生成五个候选分片和索引，应用 runtime-and-audit.patch，scope-index.json 放到 reports/research-handoffs/20261222-two-city-2018-council/，浏览器试验放 tests/ 目录。用实际最新版重新执行 release preparation，勿复制旧报告。
6候选原始电子分片为复验输入；明确排除 65000 regional（第4选区黄石里0897：表3/4与电子原档差异），仅其余5组进入候选。3,432单位、19,081票格、13,728统计、3,416历史参考几何关联。新北区域不混入，不更改已上线市长验票结果。
原件入口：https://web.cec.gov.tw/mect/article/26991 和 https://web.cec.gov.tw/tpcec/article/26837 ；指纹和票表证据见 evidence.json。地图证据复用既有 2018-11-30 文件，绝不是当届法定边界。

# 复验结果（同树基线 822b3f7fe0a22147f7161cf679a63a6c234406d0）
1828/1828 网站单测通过；31 数据集村里审计零错误；5/5 Chromium 对实际候选地图和明细表通过。没有开启正式发布、没有新定时任务。
