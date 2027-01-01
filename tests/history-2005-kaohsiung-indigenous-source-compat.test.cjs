'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8')),sha=s=>crypto.createHash('sha256').update(s).digest('hex'),proof=read('reports/research-handoffs/20261224-2005-indigenous-same-day-map/proof.json');
test('2005 old Kaohsiung same-day evidence retains both prior indigenous ballot scopes after 219 + 142 reference-only additions',()=>{
 const pins=new Map(Object.values(proof.files['plains|10012'].towns).flatMap(t=>t.matchedSourceFiles.map(p=>[p.path,p])));
 A.equal(pins.size,3);
 for(const [file,pin] of pins){
  const s=read(file),old=R.restoreKaohsiung2005IndigenousSource(s,pin);A.ok(old,file);A.equal(sha(JSON.stringify(old)+'\n'),pin.sha256);A.deepEqual(old.units,s.units);A.deepEqual(old.candidates,s.candidates);
  const key=s.office==='township'?'kaohsiung2005Township71Reference':'kaohsiung2005ExecutiveCouncil71Reference';const bad=edit=>{const c=structuredClone(s);edit(c);A.equal(R.restoreKaohsiung2005IndigenousSource(c,pin),null)};
  bad(c=>c.units[0].votes[0][1]++);bad(c=>c.units[0].statistics.valid_votes++);bad(c=>c.electionDate='2005-12-04');bad(c=>c.ballot='plains');bad(c=>c[key].unitCodes[Object.keys(c[key].unitCodes)[0]]='00000000000');bad(c=>c[key].extra=true);
  const priorKey=s.office==='township'?'fengshan2005Township74Reference':'fengshan2005ExecutiveCouncil74Reference';bad(c=>c[priorKey].unitCodes[Object.keys(c[priorKey].unitCodes)[0]]='00000000000');bad(c=>c[priorKey].extra=true);
  A.equal(R.restoreKaohsiung2005IndigenousSource(s,{...pin,sha256:'0'.repeat(64)}),null);A.equal(R.restoreKaohsiung2005IndigenousSource(s,{...pin,path:file.replace('10012','10011')}),null);
 }
 for(const ballot of ['plains','mountain']){
  const p=proof.files[ballot+'|10012'],s=read(p.path),old=structuredClone(s);delete old.council2005IndRosterReference;
  A.deepEqual(R.reconcile({...s,file:p.path}),R.reconcile(old));A.ok(R.reconcile(s).issues.every(x=>x.state==='unknown'));
  const maps=V.shardReferenceMatches(s,read(p.geometryPath));A.equal(maps.size,p.after);for(const [id,r] of Object.entries(p.additions))A.equal(maps.get(id).id,r.mapId);
  const bad=structuredClone(s);bad.council2005IndRosterReference.mapRows[Object.keys(p.mapRows)[0]][0]='00000000000';A.ok(R.reconcile(bad).issues.some(x=>x.field==='council2005_indigenous_roster_reference'));
 }
});
