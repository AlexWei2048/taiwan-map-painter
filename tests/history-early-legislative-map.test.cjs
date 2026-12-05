'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../history-early-seat-map.js'),C=require('../history-candidate-archive.js');
const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),proof=require('../sources/history-expansion/legislative-1989-yilan-official-text.json');
test('1989 legislative regional map counts the shared Fujian constituency only once',()=>{
 const rows=C.stagedRecords(raw,'legislative',1989),m=A.model(rows,'legislative'),geo=A.geographicLookup(m);
 assert.equal(rows.length,302);assert.equal(m.counties.length,24);assert.equal(geo.size,25);
 assert.equal(m.counties.reduce((n,g)=>n+g.districts,0),26);
 assert.equal(m.counties.reduce((n,g)=>n+g.seats,0),79);
 const f=geo.get('金门县')||geo.get('金門县');assert(f);assert.equal(f,geo.get('连江县')||geo.get('連江县'));assert.equal(f.seats,1);assert.equal(f.members.length,2);assert.equal(A.groupDisplayName(f),'金门、马祖（共同选区）');
 assert.equal(m.special.length,8);assert.equal(m.special.reduce((n,g)=>n+g.seats,0),22);
 assert(m.special.filter(g=>g.ballot==='occupation').flatMap(g=>g.rows).every(r=>r.share===null));
 assert.equal(m.counties.reduce((n,g)=>n+g.confirmed,0),0);
});
test('Yilan official PDF text corroboration does not certify results or assign other local votes',()=>{
 const rows=C.stagedRecords(raw,'legislative',1989),review=C.annotateLegislative1989(rows,proof);
 const local=review.filter(r=>r.officialTextCorroborated);assert.equal(local.length,4);assert(local.every(r=>r.county==='宜蘭縣'&&r.ballot==='regional'&&r.elected===null&&r.listedParty&&r.gender===null));
 assert.equal(review.length,302);assert.deepEqual(review.map(r=>r.votes),rows.map(r=>r.votes));
 assert.equal(local.find(r=>r.number===3).recommendationText,null);
});
