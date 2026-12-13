'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
for(const s of [{"pr":795,"head":"59f25962f85fcd9e742851956ed2928cbdccd75c","code":"66000","folder":"2026-taichung-heping-district-executive-village-returns","archive":"returns-originals.tar.gz","scopePR":792,"units":8,"stations":17,"cells":40,"parts":[1]},{"pr":791,"head":"19303ed2780c264b71b325ae5839944b920ba097","code":"68000","folder":"2026-taoyuan-fuxing-district-executive-village-returns","archive":"official-results-and-village-csv.tar.gz","scopePR":787,"units":10,"stations":11,"cells":10,"parts":[4,5]}])test('2026 district executive original structured records '+s.code,()=>{
const dir='sources/history-expansion/research/'+s.folder+'/',v=read(dir+'village-returns.json'),st=read(dir+'station-returns.json'),sh=read('assets/village-elections/2026-township-regional/'+s.code+'.json');
const rows=new Map(st.map(x=>[x.station,x])),source=new Map(v.map(x=>[x.village,x])),used=new Set(),fields=["registered_voters","ballots_cast","valid_votes","invalid_votes"];
a.equal(rows.size,s.stations);a.equal(source.size,s.units);a.equal(sh.units.length,s.units);
a.deepEqual(C.validate(sh),[]);a.deepEqual(reconcile(sh),{checks:4+sh.candidates.length,issues:[]});
a.equal(C.referenceMatches(sh.units,s.parts.flatMap(i=>read('assets/map-villages-current-'+i+'.json'))).size,s.units);
for(const u of sh.units){const x=source.get(u.nameOfficial);a.ok(x);a.deepEqual(u.statistics,x.statistics);a.deepEqual(Object.fromEntries(u.votes),x.candidateVotes);a.deepEqual(u.stationIds,x.stationNumbers);a.equal(u.referenceMapId,x.referenceMapId);
const rs=u.stationIds.map(id=>{a.ok(!used.has(id));used.add(id);const q=rows.get(id);a.ok(q);a.equal(q.village,x.village);a.equal(q.contestId,x.contestId);a.equal(q.scopeEvidence.generalRegistryPR,s.scopePR);a.equal(q.statistics.valid_votes+q.statistics.invalid_votes,q.statistics.ballots_cast);a.ok(q.statistics.ballots_cast<=q.statistics.registered_voters);a.equal(Object.values(q.candidateVotes).reduce((n,v)=>n+v,0),q.statistics.valid_votes);return q;});
for(const k of fields)a.equal(rs.reduce((n,q)=>n+q.statistics[k],0),u.statistics[k]);
for(const [id,vote] of u.votes)a.equal(rs.reduce((n,q)=>n+q.candidateVotes[id],0),vote);
a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.equal(u.comparability,'unverified');}
a.equal(used.size,s.stations);a.equal(sh.units.reduce((n,u)=>n+u.votes.length,0),s.cells);
});
