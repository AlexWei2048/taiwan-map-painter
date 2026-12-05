'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-early-seat-map.js'),C=require('../history-candidate-archive.js');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))});
test('1989 provincial archived seats distinguish county and cross-county ballots',async()=>{
 const rows=await A.loadProvincial(fetcher),m=A.model(rows,'provincial-council');
 assert.equal(rows.length,157);assert.equal(m.counties.length,21);assert.equal(m.special.length,3);
 assert.equal(m.counties.reduce((n,g)=>n+g.seats,0),73);assert.equal(m.special.reduce((n,g)=>n+g.seats,0),4);
 assert.equal(m.counties.reduce((n,g)=>n+g.confirmed,0),7);assert(m.counties.every(g=>g.confirmedParty===0));
 assert(!m.counties.some(g=>['台北市','高雄市','金门县','连江县'].includes(g.name)));
});
test('1991 assembly county map never assigns minority seats or unverified old list positions to counties',async()=>{
 const rows=await C.load1991(fetcher),m=A.model(rows,'national-assembly');
 assert.equal(m.counties.length,25);assert.equal(m.counties.reduce((n,g)=>n+g.districts,0),56);
 assert.equal(m.counties.reduce((n,g)=>n+g.seats,0),219);assert.equal(m.counties.reduce((n,g)=>n+g.confirmed,0),48);
 assert.equal(m.special.length,2);assert.equal(m.special.reduce((n,g)=>n+g.seats,0),6);assert(m.special.every(g=>g.confirmed===0));
});
test('ties and unknown party remain distinct',()=>{
 const base={office:'provincial-council',county:'甲县',district:'甲县',ballot:'regional',elected:null,reportedElected:true,listedParty:true};
 const m=A.model([{...base,name:'甲',number:1,party:'甲党'},{...base,name:'乙',number:2,party:''}],'provincial-council');
 assert.equal(m.counties[0].leaders.length,2);assert(m.counties[0].leaders.includes('政党待核'));assert.equal(m.counties[0].confirmed,0);
});
