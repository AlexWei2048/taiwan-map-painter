const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {yilan1991TownData,earlyVoteLead}=require('../history-early-workspace.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p)));
const norm=s=>String(s).replace(/宜蘭/g,'宜兰').replace(/羅東/g,'罗东').replace(/蘇澳/g,'苏澳').replace(/鎮/g,'镇').replace(/鄉/g,'乡').replace(/壯圍/g,'壮围').replace(/員山/g,'员山').replace(/五結/g,'五结').replace(/吳/g,'吴').replace(/黃/g,'黄').replace(/張/g,'张').replace(/陳/g,'陈').replace(/瓊/g,'琼').replace(/義/g,'义').replace(/黨/g,'党').replace(/國/g,'国').replace(/進/g,'进').replace(/聯/g,'联');
const a=read('sources/history-expansion/national-assembly-yilan-1991-1996-official.json'),p=read('reports/research-handoffs/20261223-yilan1991-town-map.json'),f=read('assets/village-history/2011-01-01/10002-twelve-town-reference.json');
const cr=a.archive1991.districts.flatMap(d=>d.candidates.map(r=>({...r,county:'宜兰县',district:'第'+d.number+'选区',ballot:'regional',name:norm(r.name),party:r.party?norm(r.party):null})));
test('1991 Yilan holds conflicting first district but integrates all 36 reconciled second district votes',()=>{
 const r=yilan1991TownData(p,a,cr,f,norm);
 assert.equal(r.rows.length,66);assert.equal(r.rows.filter(x=>x.mapBlocked).length,30);assert.equal(r.towns.length,12);
 const groups=Object.groupBy(r.rows,x=>x.town);
 const leader=earlyVoteLead(groups['罗东镇'],{allowUnknownNonLeader:true});assert.equal(leader.votes,12550);assert.equal(groups['罗东镇'].filter(x=>x.party===null).length,2);
 assert.equal(earlyVoteLead(groups['宜兰市'],{allowUnknownNonLeader:true}),null);
 assert.equal(r.rows.filter(x=>!x.mapBlocked).reduce((s,x)=>s+x.votes,0),96324);
 assert.ok(r.rows.every(x=>Object.values(x.statistics).every(y=>y===null)&&x.elected===null));
});
test('1991 Yilan rejects changed votes, wrong region and illegal boundary claims',()=>{
 const q=JSON.parse(JSON.stringify(a));q.archive1991.districts[1].towns[0].votes[0].votes++;assert.throws(()=>yilan1991TownData(p,q,cr,f,norm));
 const b=JSON.parse(JSON.stringify(f));b[0].exactElectionDayBoundary=true;assert.throws(()=>yilan1991TownData(p,a,cr,b,norm));
 const c=JSON.parse(JSON.stringify(cr));c[0].district='第2选区';assert.throws(()=>yilan1991TownData(p,a,c,f,norm));
});
