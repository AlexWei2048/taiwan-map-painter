'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('Partial village coverage does not invent a national county denominator',()=>{
 const src=read('history-villages.js'),start=src.indexOf('function fullCountyCoverage(d)'),end=src.indexOf('function syncRangeChoices()',start);
 assert.ok(start>=0&&end>start);
 const notice=vm.runInNewContext(src.slice(start,end)+'\ncoverageNotice',{officeLabel:()=> '山地议员'});
 const base={office:'council',counties:[{name:'台东县',code:'10014'}]};
 for(const coverage of [{status:'partial',includedCounties:1},{status:'partial',includedCounties:1,expectedCounties:null},{status:'partial'}]){
  const short=notice({...base,coverage}),long=notice({...base,coverage},true);
  assert.equal(short,'仅已收录 1 县市，其他县市待核。');
  assert.ok(long.includes('台东县（1 县市）')&&long.includes('不代表全台完整结果'));
  assert.doesNotMatch(short+long,/undefined|null|NaN/);
 }
 const partial={...base,coverage:{status:'partial',includedCounties:1,expectedCounties:10}};
 assert.equal(notice(partial),'仅已收录 1/10 县市，其他县市待核。');
 assert.match(notice(partial,true),/1\/10 县市/);
 const full={...base,coverage:{status:'partial',includedCounties:1,expectedCounties:1}};
 assert.match(notice(full),/1\/1 县市 的村里资料/);
 assert.equal(notice(full,true),notice(full));
 assert.equal(notice({...base,coverage:{status:'complete',includedCounties:1,expectedCounties:1}}),'');
 assert.equal(notice({...base,coverage:{status:'complete',includedCounties:1,expectedCounties:1}},true),'');
});
