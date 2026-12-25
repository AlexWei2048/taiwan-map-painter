'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),P=require('../reports/research-handoffs/20261225-legislative2016-hualien-tainan-regional-party-groups/proof.json'),reg=require('../assets/village-geography.json');
const read=f=>JSON.parse(fs.readFileSync(f)),sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
for(const [key,rows] of Object.entries(P.cases))test(key+' preserves all source values and previous historical geometry references',()=>{
 const [ballot,co]=key.split('-'),s=read('assets/village-elections/2016-legislative-'+ballot+'/'+co+'.json'),v=P.views[co],plan=V.shardGeometrySelection(reg,s),old=read(v.oldFile),all=read(v.file),f=V.usableVillageFeatures(s,all).filter(g=>g.county===s.county),oldF=V.usableVillageFeatures(s,old).filter(g=>g.county===s.county),m=V.shardReferenceMatches(s,f),b=V.shardCombinedReferences(s,f);
 assert.deepEqual(plan.files,[v.file]);assert.equal(plan.sha256,v.sha256);assert.equal(sha(v.file),v.sha256);assert.equal(sha(v.oldFile),v.oldSHA256);assert.equal(plan.exactElectionDayBoundary,false);assert.equal(plan.date,'2015-10-01');assert.equal(m.size,v.oldSingles);assert.equal(b.size,1);assert.equal(V.shardCombinedReferences(s,oldF).size,0);assert.deepEqual([...m],[...V.shardReferenceMatches(s,oldF)]);assert.deepEqual(f.filter(x=>!x.wholeGroupOnly),oldF.filter(x=>!v.removedIds.includes(x.id)));assert.deepEqual(R.reconcile(s).issues,[]);assert.deepEqual(V.validate(s),[]);
 const row=rows[0],u=s.units.find(x=>x.id===row.id),g=b.get(row.id),p=v.groups[0],e=P.replay[key];
 assert.ok(g?.wholeGroupOnly);assert.deepEqual(g.memberIds,p.memberIds);assert.ok(f.every(x=>!g.memberIds.includes(x.id)));assert.deepEqual(u.votes,row.votes);assert.deepEqual(u.statistics,row.statistics);assert.ok(!m.has(row.id));assert.ok(Math.abs(p.memberAreaSum-p.area)<1e-8);
 const c=new Map(s.candidates.map(x=>[x.id,x.number])),cv=Object.fromEntries(u.votes.map(([id,n])=>[c.get(id),n])),csv=x=>x.replaceAll('"','').split(',');
 const rv=Object.fromEntries(e.groupTicketRows.map(([_,x])=>{const q=csv(x);assert.equal(q[5],'0');return[q[6],Number(q[7])]}));assert.deepEqual(cv,rv);
 const stats=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
 stats.forEach((k,i)=>assert.equal(u.statistics[k],Number(csv(e.groupProfile)[6+i])));
 const town=s.units.filter(x=>x.townCode===u.townCode&&x.districtCode===u.districtCode);assert.equal(town.length,e.townUnits);
 stats.forEach((k,i)=>assert.equal(town.reduce((n,x)=>n+x.statistics[k],0),Number(csv(e.parentProfile)[6+i])));
 const parentVotes={};for(const x of town)for(const [id,n] of x.votes)parentVotes[c.get(id)]=(parentVotes[c.get(id)]??0)+n;
 const expected=Object.fromEntries(e.parentTicketRows.map(([_,x])=>{const q=csv(x);assert.equal(q[5],'0');assert.equal(q[4],'0000');return[q[6],Number(q[7])]}));assert.deepEqual(parentVotes,expected);
 const pres=read('assets/village-elections/2016-president-regional/'+co+'.json');assert.notEqual(V.shardGeometrySelection(reg,pres).files[0],v.file);const prior=V.shardCombinedReferences(pres,old);assert.deepEqual(prior.get(e.presidentGroupId).memberIds,p.memberIds);
 for(const ind of ['plains','mountain']){const other=read('assets/village-elections/2016-legislative-'+ind+'/'+co+'.json');assert.notEqual(V.shardGeometrySelection(reg,other).files[0],v.file);}
 const bad=structuredClone(s);bad.units.find(x=>x.id===row.id).statistics.registered_voters++;assert.equal(V.shardCombinedReferences(bad,f).size,0);assert.deepEqual(V.shardGeometrySelection(reg,bad).files,[v.oldFile]);assert.equal(V.shardCombinedReferences(s,f.slice(0,-1)).size,0);const tamper=structuredClone(f);tamper.at(-1).d+='M0,0Z';assert.equal(V.shardCombinedReferences(s,tamper).size,0);assert.equal(V.shardCombinedReferences(s,[...f,f[0]]).size,0);
});
test('already-mapped Hualien party remains existing 2015-12 view',()=>{const s=read('assets/village-elections/2016-legislative-party/10015.json'),p=V.shardGeometrySelection(reg,s);assert.equal(p.date,'2015-12-01');assert.equal(V.shardCombinedReferences(s,read(p.files[0])).size,1);});
