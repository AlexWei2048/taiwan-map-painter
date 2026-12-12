const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../history-trends.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
test('Candidate cards preserve independent vote grouping, show all six people without affiliation annotations',()=>{
 const snapshot=require('../assets/history-2022.json');
 const row=T.localPartyVoteShares(snapshot,{office:'mayor',county:'台北市',level:'town',normalize:norm})[0];
 const original=JSON.stringify(row),entries=T.candidateTrendEntries(row,'无党籍',{office:'mayor'});
 assert.equal(entries.length,6);assert.equal(entries[0].name,'黄珊珊');assert.equal(entries[0].party,'无党籍');assert.equal(Object.hasOwn(entries[0],'actualParty'),false);
 assert.equal(entries[0].votes,342141);assert.ok(Math.abs(entries[0].share-25.14)<.01);
 assert.ok(entries.every(c=>!Object.hasOwn(c,'actualParty')&&!Object.hasOwn(c,'affiliationSource')));
 assert.equal(entries.reduce((n,c)=>n+c.votes,0),row.votes['无党籍']);assert.equal(JSON.stringify(row),original);
 assert.equal(T.candidateTrendEntries({...row,complete:false},'无党籍',{office:'mayor'}).length,0);
 assert.ok(!Object.hasOwn(T.candidateTrendEntries({...row,year:2026},'无党籍',{office:'mayor'})[0],'actualParty'));
});
test('Other-party tooltips sort candidate details without dropping their own official parties',()=>{
 const row={year:2022,complete:true,valid:100,county:'甲县',candidateDetails:{甲:[{name:'甲人',party:'甲党',votes:3}],乙:[{name:'乙人',party:'乙党',votes:7}]}};
 const entries=T.candidateTrendEntries(row,['甲','乙'],{office:'mayor'});
 assert.deepEqual(entries.map(c=>c.name),['乙人','甲人']);assert.ok(Math.abs(entries[0].share-7)<1e-10);assert.equal(entries[0].party,'乙党');
});
