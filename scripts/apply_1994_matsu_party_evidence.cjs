'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const rp='reports/1994-matsu-nomination-evidence-20261202.json',ap='assets/history-local-1994-council.json',tp='sources/history-1994-township.json',lp='assets/history-local-1994.json',pp='sources/history-1994-party-audit.json';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const e=read(rp),a=read(ap),t=read(tp),l=read(lp),p=read(pp),before=structuredClone(a),tb=structuredClone(t),lb=structuredClone(l),party='中國國民黨',display='中国国民党';
const ds=a.districts.filter(d=>d.county===e.county);assert.equal(ds.length,4);
assert.deepEqual(ds.flatMap(d=>d.candidates.map(c=>[d.number,c[0],c[1],c[2],c[5]])),e.council);
const key=(x,d,b)=>x.county===e.county&&x.district===d&&x.number===b;
const source=(s,method)=>({value:party,source_url:s.url,source_sha256:s.sha256,source_locator:s.locator,method,basis:s.finding,report:rp});
let cCount=0,tCount=0;
for(const [d,b,n,v,w] of e.missing){
 const district=ds.find(x=>x.number===d),c=district.candidates.find(x=>x[0]===b);assert.deepEqual([c[1],c[2],c[5]],[n,v,w]);assert.ok(c[3]===''||c[3]===party);
 if(c[3]===''){
  const old=p.unresolved.find(x=>key(x,d,b));assert.ok(old);assert.equal(old.name,n);assert.equal(old.votes,v);assert.equal(old.elected,w);
  p.updated.push({county:e.county,district:d,electorate:district.electorate,number:b,name:n,votes:v,elected:w,party,previous_party:'',source:e.sources.registration.url,basis:e.sources.registration.finding,verification_report:rp,previous_unresolved:old});
  p.unresolved=p.unresolved.filter(x=>!key(x,d,b));c[3]=party;cCount++;
 }
 assert.ok(p.updated.some(x=>key(x,d,b)&&x.party===party));district.party_sources={...district.party_sources,[b]:{...source(e.sources.registration,'contemporaneous_registration_close_party_recommendation'),previous_value:'',corroboration_url:e.sources.ballot.url}};
}
assert.ok(ds.every(d=>d.candidates.every(c=>c[3]===party)));
const check={county:e.county,election_date:e.election_date,office:'council',status:'contemporaneous_registered_roster_ballot_and_recommendation_crosscheck',source_url:e.sources.registration.url,source_locator:e.sources.registration.locator,source_sha256:e.sources.registration.sha256,corroboration_url:e.sources.ballot.url,verified:{candidate_count:15,candidates:e.council.map(([district,ballot,name])=>({district,ballot,name,party}))},limitation:e.limitation,report:rp};
if(!a.independent_source_checks.some(x=>x.status===check.status&&x.county===e.county))a.independent_source_checks.push(check);
for(const [town,name,votes] of e.township){
 const district=t.counties.find(x=>x.county===e.county).districts.find(x=>x.town===town);assert.equal(district.candidates.length,1);const c=district.candidates[0];assert.deepEqual([c[0],c[1],c[4],c[5]],[1,name,votes,true]);assert.ok(c[2]===null||c[2]===party);
 const contest=l.contests.find(x=>x.election_id==='1994-township'&&x.county_name_official===e.county&&x.district_name_official===town);assert.ok(contest);
 const cand=l.candidacies.filter(x=>x.contest_id===contest.contest_id);assert.equal(cand.length,1);const k=cand[0];assert.deepEqual([k.candidate_name_official,k.votes,k.elected_official],[name,votes,true]);assert.ok(k.party_name==='政党资料缺失'||k.party_name===display);
 const rows=l.rows.filter(x=>x.type==='township'&&x.county==='连江县'&&x.name===k.candidate_name&&x.town===contest.district_name);assert.equal(rows.length,1);assert.equal(rows[0].votes,votes);assert.ok(rows[0].party==='政党资料缺失'||rows[0].party===display);
 if(c[2]===null)tCount++;
 c[2]=party;district.party_recommendation_evidence={...source(e.sources.nomination,'contemporaneous_explicit_party_nomination'),name,corroboration_url:e.sources.registration.url};
 k.party_name=display;k.party_name_official=party;k.party_recommendation_evidence=structuredClone(district.party_recommendation_evidence);rows[0].party=display;
}
assert.equal(t.counties.find(x=>x.county===e.county).districts.find(x=>x.town==='莒光鄉').candidates[0][2],null);
assert.deepEqual(t.partial_counties,l.partialTownshipReturns);
for(let i=0;i<a.districts.length;i++)for(let j=0;j<a.districts[i].candidates.length;j++){const x=a.districts[i].candidates[j],y=before.districts[i].candidates[j];assert.deepEqual([...x.slice(0,3),...x.slice(4)],[...y.slice(0,3),...y.slice(4)]);if(x[3]!==y[3])assert.ok(a.districts[i].county===e.county&&e.missing.some(z=>z[0]===a.districts[i].number&&z[1]===x[0]));}
assert.deepEqual(l.contests,lb.contests);assert.deepEqual(l.townProfiles,lb.townProfiles);
for(let i=0;i<l.candidacies.length;i++){const x=structuredClone(l.candidacies[i]),y=structuredClone(lb.candidacies[i]);if(x.party_name!==y.party_name){assert.ok(e.township.some(z=>z[1]===x.candidate_name_official));for(const k of ['party_name','party_name_official','party_recommendation_evidence']){delete x[k];delete y[k]}}assert.deepEqual(x,y)}
assert.ok((cCount===6&&tCount===3)||(cCount===0&&tCount===0));
if(cCount){
 const replacements=[['history-local.js',"year===1994?'70'","year===1994?'71'"],['history-local.js',"history-local-1994-council.json?v=71","history-local-1994-council.json?v=72"],['history-loader.js',"'history-local.js':'20261202-baihe-candidate1'","'history-local.js':'20261202-matsu-party1'"],['index.html','history-loader.js?v=20261202-baihe-candidate1','history-loader.js?v=20261202-matsu-party1'],['map-v60.html','history-loader.js?v=20261202-baihe-candidate1','history-loader.js?v=20261202-matsu-party1']];
 for(const [f,old,n] of replacements){const s=fs.readFileSync(f,'utf8');assert.equal(s.split(old).length,2,f);fs.writeFileSync(f,s.replace(old,n));}
 const test='tests/history-party-coverage.test.cjs';let s=fs.readFileSync(test,'utf8');
 const old="const unresolved=audit.unresolved.find(r=>r.name==='陳鳳儀');assert.ok(unresolved.resolution);assert.equal(unresolved.supplemental_evidence.length,2);assert.ok(unresolved.supplemental_evidence.every(e=>e.source.startsWith('https://')&&e.locator&&e.finding));";
 assert.ok(s.includes(old));s=s.replace(old,"const resolved=audit.updated.find(r=>r.name==='陳鳳儀'&&r.county==='連江縣');assert.equal(resolved.party,'中國國民黨');assert.equal(resolved.previous_unresolved.supplemental_evidence.length,2);assert.ok(resolved.previous_unresolved.supplemental_evidence.every(e=>e.source.startsWith('https://')&&e.locator&&e.finding));");
 s=s.replace("[name,'','男']","[name,'中國國民黨','男']").replace("[1,'陳鵬舉',108,'','男',false]","[1,'陳鵬舉',108,'中國國民黨','男',false]").replace("without changing party coverage","retain verified gender and separately verified party coverage");
 fs.writeFileSync(test,s);
 const loc='tests/history-local.test.cjs';let ls=fs.readFileSync(loc,'utf8');const oldLocal="assert.equal(candidate.party_name,'政党资料缺失');";assert.equal(ls.split(oldLocal).length,2);ls=ls.replace(oldLocal,"assert.equal(candidate.party_name,'中国国民党');\n assert.match(candidate.party_recommendation_evidence.source_url,/1993_12\\.pdf#page=47$/);\n const jy=shard.contests.find(c=>c.election_id===election.election_id&&c.district_name==='莒光乡');\n assert.equal(contestants(shard,jy)[0].party_name,'政党资料缺失');");fs.writeFileSync(loc,ls);
}
write(ap,a);write(tp,t);write(lp,l);write(pp,p);
const queuePath='reports/1994-township-backfill-queue.json',q=read(queuePath),crypto=require('node:crypto');
const gitBlob=p=>{const bytes=fs.readFileSync(p);return crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')};
q.base_archive_blob=gitBlob(tp);q.runtime_asset_blob=gitBlob(lp);write(queuePath,q);
console.log('MATSU_NEW_PARTY_FIELDS',JSON.stringify({council:cCount,township:tCount,roster_ballot_matches:15,new_votes:0}));
