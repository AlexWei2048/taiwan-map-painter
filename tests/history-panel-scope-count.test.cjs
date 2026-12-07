'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-core.js');
test('1998 council panel counts follow actual contest coverage, not 25 background polygons',()=>{
 const s=require('../assets/history-local-1998.json'),ids=new Set(s.elections.filter(e=>e.office==='council').map(e=>e.election_id)),rows=s.contests.filter(c=>ids.has(c.election_id));
 const expected={regional:25,plains:9,mountain:12,indigenous:2};
 for(const [electorate,count] of Object.entries(expected))assert.equal(C.panelScopeCount(rows,{electorate}),count);
 assert.equal(C.panelScopeCount(rows,{electorate:'indigenous',county:'台北市'}),1);
 assert.equal(C.panelScopeCount(rows,{electorate:'plains',county:'台北市'}),0);
});
test('counting units deduplicates candidates and split town fragments but preserves distinct county names',()=>{
 const rows=[{county:'甲县',town:'中区',district:'第1选区',electorate:'regional'},{county:'甲县',town:'中区',district:'第2选区',electorate:'regional'},{county:'乙县',town:'中区',district:'第1选区',electorate:'regional'}];
 assert.equal(C.panelScopeCount([...rows,...rows],{level:'town',electorate:'regional'}),2);
 assert.equal(C.panelScopeCount(rows,{level:'district',electorate:'regional'}),3);
 assert.equal(C.panelScopeCount(rows,{level:'county',electorate:'plains'}),0);
 assert.equal(C.panelScopeCount([{county:'金门县、连江县',ballot:'regional'}],{level:'county',electorate:'regional',splitJoint:true}),2);
});
