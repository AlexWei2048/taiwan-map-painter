'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(p)),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const proofPath='reports/research-handoffs/20261224-2005-indigenous-same-day-map/proof.json',p=read(proofPath),q=p.files['plains|10005'],pin=q.towns['10005130'].matchedSourceFiles.find(z=>z.path==='assets/village-elections/2005-mayor-regional/10005.json');
test('Miaoli 2005 plains council uses exact original mayor source despite independently proven 21 historical map references',()=>{
 A.equal(sha(fs.readFileSync(proofPath)),'fed7e09a90cb808bc8b5e5bfdc0742c8b0cb0a048f48eb2fe3c59d02993497fe');
 A.deepEqual(pin,{path:'assets/village-elections/2005-mayor-regional/10005.json',blob:'a077e7e78af8b0fcc6af13c9db91e243055df512',sha256:'096462c8bda2e24915bf60b143060934d30c14ae9539e984a2b063be356bc153'});
 const s=read(pin.path),raw=fs.readFileSync(pin.path);A.equal(sha(raw),'ddcb161063d225b01c3dce4bdaa0ee89d178221899c341bc304c6e480f7a3ef7');A.equal(git(raw),'44527f350f9390c100da888a4d2a7c2fd7df487c');
 const old=R.restoreMiaoli2005MayorIndigenousSource(s,pin);A.ok(old);const b=Buffer.from(JSON.stringify(old)+'\n');A.equal(sha(b),pin.sha256);A.equal(git(b),pin.blob);A.deepEqual(s.units,old.units);A.deepEqual(s.candidates,old.candidates);
 for(const change of [v=>v.units[0].votes[0][1]++,v=>v.units[0].statistics.valid_votes++,v=>v.mc2005Mayor61Reference.proofFile='wrong',v=>v.mc2005Mayor61Reference.proofSHA256='0'.repeat(64),v=>v.mc2005Mayor61Reference.geometrySHA256s[0]='bad',v=>v.mc2005Mayor61Reference.unitCodes[Object.keys(v.mc2005Mayor61Reference.unitCodes)[0]]='wrong',v=>v.countyCode='10007',v=>v.electionDate='2005-12-04',v=>v.office='council',v=>v.ballot='mountain']){let x=structuredClone(s);change(x);A.equal(R.restoreMiaoli2005MayorIndigenousSource(x,pin),null);}
 for(const change of [{path:'assets/village-elections/2005-mayor-regional/10007.json'},{sha256:'0'.repeat(64)},{blob:'0'.repeat(40)}])A.equal(R.restoreMiaoli2005MayorIndigenousSource(s,{...pin,...change}),null);
 const plains=read(q.path),g=read(q.geometryPath),registry=read('assets/village-geography.json'),original={...plains};delete original.council2005IndRosterReference;
 A.equal(sha(JSON.stringify(original)+'\n'),q.sourceSha256);A.equal(C.shardReferenceMatches(original,g).size,q.before);const maps=C.shardReferenceMatches(plains,g);A.equal(maps.size,q.after);A.equal(C.shardGeometrySelection(registry,plains).exactElectionDayBoundary,false);
 for(const [id,row] of Object.entries(q.additions))A.equal(maps.get(id).id,row.mapId);
 const result=R.reconcile(plains);A.ok(result.checks>0);A.ok(result.issues.every(x=>x.state==='unknown'));A.deepEqual(R.reconcile({...plains,file:q.path}),result);
 const bad=structuredClone(plains);bad.council2005IndRosterReference.mapRows[Object.keys(q.mapRows)[0]][0]='wrong';A.ok(R.reconcile(bad).issues.some(i=>i.field==='council2005_indigenous_roster_reference'));
});
