const test=require('node:test'),assert=require('node:assert/strict'),F=require('../scripts/by-election-database-village-audit.cjs');
const id='by:legislative:2009-03-14:苗栗县:1';
const d=require('../assets/historical-by-election-returns/2009-miaoli-d1-village-results.json');
const cat=require('../assets/history-by-elections.json');
const c=cat.contests.find(x=>x.id===id);
test('2009 Miaoli official village subtotals clear only vote and turnout fields',()=>{
 const r=F.verify(c,d);
 assert.deepEqual([r.units,r.voteCells,r.statisticsFields,r.mapRenderable],[130,260,520,false]);
 assert.deepEqual(r.fields,['original_returns','statistics']);
 assert.throws(()=>F.verify({...c,date:'2015-02-07'},d));
 assert.throws(()=>F.verify(c,{...d,units:[{...d.units[0],villageNameAsPrinted:'竹南里 照南里'},...d.units.slice(1)]}));
 assert.throws(()=>F.verify(c,{...d,units:[{...d.units[0],turnout:{...d.units[0].turnout,electorate:1898}},...d.units.slice(1)]}));
});
