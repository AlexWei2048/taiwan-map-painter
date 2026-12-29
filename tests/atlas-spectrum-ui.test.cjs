'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const h=require('../history-core.js'),obs=require('../history-observation-core.js'),catalog=require('../history-election-catalog.js');
test('village search bounds rendering, keeps selected IDs and disambiguates names',()=>{
 const sandbox={};vm.runInNewContext(fs.readFileSync(require.resolve('../history-villages.js'),'utf8'),sandbox);
 const options=sandbox.HistoryVillages.villageOptions;
 const villages=Array.from({length:250},(_,i)=>({county:i<125?'台北市':'新北市',town:i<125?'大安区':'三重区',name:i%125===0?'中正里':'其他里',id:String(i)}));
 assert.equal(options(villages,'','').rows.length,120);
 assert.equal(options(villages,'中正里','').count,2);
 assert.equal(options(villages,'臺北市 大安区 中正里','').rows[0].id,'0');
 const result=options(villages,'三重区中正里','249');
 assert.equal(result.count,1);assert.equal(result.rows[0].id,'249');assert.equal(result.rows[1].id,'125');
 assert.equal(options(villages,'无匹配项','').count,0);
});
test('1989 mayoral archive remains separately available and cannot dilute full trends',()=>{
 assert(catalog.selectionYears('mayor',true).includes(1989));assert(catalog.archiveMap('mayor',1989));
 assert(!catalog.mapYears('mayor',true).includes(1989));
});
test('Excel result export round-trips quoted cells, safe IDs, true zero and missing counts',()=>{
 const rows=[['号次','得票数','姓名'],['01',0,'一,二"三\n四'],['02',null,'=2+3']];
 const file=Buffer.from(obs.resultWorkbook(h.csv(rows)));
 assert.equal(file.toString('ascii',0,2),'PK');const xml=file.toString('utf8');
 assert(xml.includes('一,二&quot;三\n四'));assert(xml.includes('>01</t>'));assert(xml.includes('<v>0</v>'));
 assert(!xml.includes('<f>'));assert(!xml.includes('<c r="B3"'));
});