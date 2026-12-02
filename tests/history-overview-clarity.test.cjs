'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8'),history=read('history-2022.js'),workspace=read('history-workspace.js');
test('Historical overview distinguishes record totals and separately reported ballot groups',()=>{
 for(const path of ['index.html','map-v60.html','history-workspace.js']){
  assert.match(read(path),/未跨类别去重.*可能被重复计入.*分别统计，不合并/);
 }
 assert.doesNotMatch(workspace,/关键指标为各选举类别合计，图表保留分类统计/);
});
test('Historical results no longer calculate or expose the obsolete personal forecast comparison',()=>{
 for(const path of ['index.html','map-v60.html'])assert.doesNotMatch(read(path),/id="historyCompare"/);
 assert.match(read('index.html'),/id="historyCompareOpen"/);
 assert.doesNotMatch(history,/showComparison\(result\)|historyCompareRows/);
 assert.match(read('plan-ui.js'),/MapPlanStore\.capture/);
});
