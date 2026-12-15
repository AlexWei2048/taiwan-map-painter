const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-core.js');
test('Candidate legend ranks vote share not seat or party count and leaves entries immutable',()=>{
 const entries=[{party:'中国国民党',name:'胡志强',number:1,count:1},{party:'无党籍',name:'李贵富',number:2,count:0},{party:'亲民党',name:'沈智慧',number:3,count:0},{party:'民主进步党',name:'林佳龙',number:4,count:0}];
 const rows=entries.map((e,i)=>({...e,votes:[5834,42,223,3900][i]}));
 const ordered=C.candidateLegendOrder(entries,rows);
 assert.deepEqual(ordered.map(e=>e.name),['胡志强','林佳龙','沈智慧','李贵富']);
 assert.deepEqual(entries.map(e=>e.number),[1,2,3,4]);
 assert.deepEqual(C.voteLegendComposition(rows,ordered).map(s=>s.entry.name),ordered.map(e=>e.name));
 const tied=[{...entries[0],votes:5},{...entries[1],votes:5},{...entries[2],votes:null}];
 assert.deepEqual(C.candidateLegendOrder(entries.slice(0,3).reverse(),tied).map(e=>e.number),[1,2,3]);
});
