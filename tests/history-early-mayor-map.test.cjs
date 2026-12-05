'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-early-mayor-map.js'),H=require('../history-coverage.js');
test('map never equates highest votes with elected or unknown party with independent',()=>{
 const c=[{county:'臺北縣',candidates:[{name:'甲',votes:9,party:'中國國民黨',elected:null},{name:'乙',votes:1,party:null,elected:null}]}];const [r]=A.model(c);assert.equal(r.winner,null);assert.equal(r.party,null);assert.equal(r.status,'unknown-winner');
});
test('1989 mayor map uses already adjudicated archive, not new inferred winners',async()=>{
 const result=await H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))}));
 const raw=result.all.earlyMayor1989,rs=A.model(raw),records=A.records(raw);
 assert.equal(rs.length,21);assert.equal(records.length,69);
 assert.equal(rs.filter(r=>r.winner).length,21);assert.equal(rs.find(r=>r.county==='高雄县').partyVerified,true);assert.equal(rs.find(r=>r.county==='台中市').partyVerified,false);
 assert(records.every(r=>r.archiveOnly));assert.equal(records.filter(r=>r.elected===true).length,21);
 assert(!rs.some(r=>['台北市','高雄市','金门县','连江县'].includes(r.county)));
});
