'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const party=require('../history-legislative-party.js'),G=require('../history-legislative.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])});
const normalize=s=>norm(String(s)).replace(/\s/g,'').replace(/[．‧・]/g,'·').normalize('NFC');
const source=read('reports/party-list-gender-source-batch4-20261130.json');
(async()=>{
 const modulePath=path.join(root,'history-legislative-party.js');
 let code=fs.readFileSync(modulePath,'utf8');
 const marker=/const NOMINEE_GENDER = (\{[^\n]*\}); \/\/ GENERATED_NOMINEE_GENDER/;
 const match=code.match(marker);assert.ok(match);
 const map=JSON.parse(match[1]),overseasMap={},accepted=[],unresolved=[],summary=[];
 for(const src of source.sources){
  const model=party.build(src.year,await G.load(src.year,fetcher));assert.ok(model.matchesOfficial);
  const targets=model.parties.flatMap(p=>[...p.winners.filter(n=>!n.disqualified).map(n=>({...n,party:p.party,category:'list'})),...[...new Set([...p.overseasNominees,...p.overseasWinners])].map(name=>({name,party:p.party,category:'overseas'}))]);
  let added=0,known=0;
  for(const n of targets){
   if(n.category==='list'&&n.gender){known++;continue}
   const key=normalize(n.name);
   const hits=src.rows.filter(r=>r.category===n.category&&normalize(r.name)===key&&(src.kind==='register'?normalize(r.party)===normalize(n.party):r.rank===n.rank&&r.elected===n.elected));
   if(hits.length!==1||targets.filter(t=>normalize(t.name)===key&&t.category===n.category&&(src.kind==='register'?t.party===n.party:t.rank===n.rank)).length!==1){unresolved.push({year:src.year,...n,reason:hits.length?'ambiguous':'no exact match'});continue}
   const r=hits[0],record={name:n.name,gender:r.gender,source_url:src.url,page:r.page,sha256:src.sha256,original_name:r.name};
   if(n.category==='list'){if(n.rank==null)continue;map[src.year]??={};map[src.year][n.party]??={};assert.ok(!map[src.year][n.party][n.rank]);map[src.year][n.party][n.rank]=record}
   else{overseasMap[src.year]??={};overseasMap[src.year][n.party]??={};overseasMap[src.year][n.party][n.name]=record}
   accepted.push({year:src.year,party:n.party,category:n.category,rank:n.rank??null,...record,evidence:r.evidence});added++;
  }
  summary.push({year:src.year,targets:targets.length,source_rows:src.rows.length,added,known,missing:targets.length-known-added,error:src.error||null});
 }
 code=code.replace(marker,()=> 'const NOMINEE_GENDER = '+JSON.stringify(map)+'; // GENERATED_NOMINEE_GENDER');
 assert.ok(!code.includes('const OVERSEAS_GENDER ='));
 code=code.replace(' const ERA_SEATS=', ' const OVERSEAS_GENDER = '+JSON.stringify(overseasMap)+'; // GENERATED_OVERSEAS_GENDER\n const ERA_SEATS=');
 const before="overseasWinners:(OVERSEAS_WINNERS";
 assert.ok(code.includes(before));
 code=code.replace(before,"overseasGender:Object.fromEntries(Object.entries(OVERSEAS_GENDER[year]?.[item.party]||{}).map(([name,r])=>[name,r.gender])),overseasWinners:(OVERSEAS_WINNERS");
 const ui="element('span','history-list-person',name),mark";
 assert.ok(code.includes(ui));code=code.replace(ui,"element('span','history-list-person',name+(p.overseasGender?.[name]?'（'+p.overseasGender[name]+'）':'')),mark");
 fs.writeFileSync(modulePath,code);
 const audit=path.join(root,'scripts/audit_data_completeness_core.cjs');let a=fs.readFileSync(audit,'utf8');
 const old='if(["男","女"].includes(n?.gender))overseasKnown++;';
 assert.ok(a.includes(old));a=a.replace(old,'if(["男","女"].includes(q.overseasGender?.[name]||n?.gender))overseasKnown++;');fs.writeFileSync(audit,a);
 fs.writeFileSync(path.join(root,'reports/party-list-gender-backfill-batch4-20261130.json'),JSON.stringify({summary,accepted,unresolved},null,2)+'\n');
 console.log(JSON.stringify(summary));
})().catch(e=>{console.error(e);process.exitCode=1});
