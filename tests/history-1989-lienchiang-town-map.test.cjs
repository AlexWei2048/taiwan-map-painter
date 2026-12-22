const test=require('node:test'),assert=require('node:assert/strict'),E=require('../history-early-workspace.js'),A=require('../history-candidate-archive.js'),n=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),p=require('../reports/research-handoffs/20261223-lienchiang1989-town-map.json'),features=require('../assets/village-history/2011-01-01/09007-whole-six-village-union-reference.json');
const joint=A.stagedRecords(raw,'legislative',1989).filter(x=>x.ballot==='regional'&&x.county.includes('金門縣')&&x.county.includes('連江縣')).map(r=>({...r,county:n(r.county),name:n(r.name),party:n(r.party)}));
test('1989 Lienchiang local town results remain separate from joint district, future outline only reference',()=>{
 const r=E.lienchiang1989TownData(p,joint,features,n),o=E.overview(r.rows);
 assert.equal(r.rows.length,16);assert.deepEqual(r.towns.map(t=>t.name),['南竿乡','北竿乡','莒光乡','东引乡']);assert.equal(o.confirmed,0);assert.equal(o.listed,0);assert.equal(o.statistics.valid_votes.value,2065);assert.equal(o.statistics.registered_voters.value,null);assert.equal(o.statistics.ballots_cast.value,null);assert.equal(o.statistics.invalid_votes.value,null);
 assert.deepEqual(r.towns.map(t=>{const x=E.earlyVoteLead(r.rows.filter(y=>y.town===t.name));return [x.names[0],x.votes,t.exactElectionDayBoundary]}),[['黄武仁',834,false],['黄武仁',368,false],['黄武仁',126,false],['黄武仁',283,false]]);
 assert.deepEqual(joint.map(x=>x.votes),[2109,10736,6463,560]);
});
test('reject changed votes, parent, station scope, whole-member geometry, or claimed exact boundary',()=>{
 for(const edit of [p=>p.towns[0].votes[0]++,p=>p.sources[1].sha256='bad',p=>p.towns[0].stations.pop(),p=>p.countyPrintedCast=2065]){const v=structuredClone(p);edit(v);assert.throws(()=>E.lienchiang1989TownData(v,joint,features,n),/核验失败/)}
 const r=structuredClone(joint);r[0].votes++;assert.throws(()=>E.lienchiang1989TownData(p,r,features,n),/核验失败/);
 const f=structuredClone(features);f.find(x=>x.wholeGroupOnly).memberIds.pop();assert.throws(()=>E.lienchiang1989TownData(p,joint,f,n),/核验失败/);
});
