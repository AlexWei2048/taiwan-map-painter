'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js'),L=require('../history-local.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.join(__dirname,'..');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
test('1994 Hualien winner archive verifies 32 exact identities without replacing unresolved name or adding a seat',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher),opts=await C.prepareOptions(s,'council',{fetcher,evidence:{entries:[],verifiedChecks:[]}});
 const ds=s.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name==='花莲县'),ids=new Set(ds.map(d=>d.contest_id)),cs=s.candidacies.filter(x=>ids.has(x.contest_id));
 a.equal(cs.length,84);a.equal(cs.filter(x=>x.elected_official).length,33);
 a.equal(cs.find(x=>x.contest_id===ds.find(d=>d.district_number===5).contest_id&&Number(x.ballot_number)===2).candidate_name_official,'曾玉霞');
 const result=C.analyze(s,'council',norm,opts),b=result.counties.find(x=>x.county==='花莲县'),checks=b.verificationChecks.filter(x=>x.kind.startsWith('council_winner_identity:'));
 a.equal(checks.length,32);a.ok(checks.every(x=>x.passed));a.equal(b.rosterVerified,false);a.equal(b.verificationStatus,'conflict');a.match(b.sourceConflictNote,/曾玉蘭.*曾玉霞/);
 a.ok(require('../scripts/audit_data_completeness_core.cjs').scanVerification(result,1994,'council','test').issues.some(x=>x.county==='花莲县'&&x.fields==='source_conflict'));
});
