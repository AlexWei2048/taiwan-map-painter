'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const party=require('../history-legislative-party.js'),G=require('../history-legislative.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])});
const source=read('reports/party-list-gender-source-batch3-20261130.json');
const normalize=s=>norm(String(s)).replace(/[\s]/g,'').replace(/[．‧・]/g,'·').normalize('NFC');
(async()=>{
 const modulePath=path.join(root,'history-legislative-party.js');
 const code=fs.readFileSync(modulePath,'utf8');
 const marker=/const NOMINEE_GENDER = (\{[^\n]*\}); \/\/ GENERATED_NOMINEE_GENDER/;
 const match=code.match(marker);assert.ok(match,'gender marker absent');
 const map=JSON.parse(match[1]),summary=[],accepted=[],unresolved=[];
 for(const src of source.sources){
  const model=party.build(src.year,await G.load(src.year,fetcher));
  assert.ok(model.matchesOfficial,'seat mismatch '+src.year);
  const targets=model.parties.flatMap(p=>p.winners.filter(n=>!n.disqualified).map(n=>({...n,party:p.party})));
  const targetKey=new Map();
  for(const n of targets){const k=n.rank+'|'+normalize(n.name);const rows=targetKey.get(k)||[];rows.push(n);targetKey.set(k,rows)}
  const candidates=new Map();
  for(const row of src.rows){const k=row.rank+'|'+normalize(row.name);const rows=candidates.get(k)||[];rows.push(row);candidates.set(k,rows)}
  let added=0,known=0;
  for(const n of targets){
   const k=n.rank+'|'+normalize(n.name),hits=candidates.get(k)||[];
   const g=[...new Set(hits.map(r=>r.gender))];
   const prior=map[src.year]?.[n.party]?.[n.rank];
   if(prior){assert.equal(prior.name,n.name);if(g.length===1)assert.equal(prior.gender,g[0]);known++;continue}
   if(n.rank==null||targetKey.get(k).length!==1||g.length!==1){unresolved.push({year:src.year,party:n.party,rank:n.rank,name:n.name,reason:hits.length?'ambiguous':'no exact source row'});continue}
   const r=hits[0];
   const partyKey=v=>normalize(v).replace(/^台湾绿党$/,'绿党');
   if(r.party&&partyKey(r.party)!==partyKey(n.party)){unresolved.push({year:src.year,party:n.party,rank:n.rank,name:n.name,reason:'source party differs',source_party:r.party});continue}
   map[src.year]??={};map[src.year][n.party]??={};
   map[src.year][n.party][n.rank]={name:n.name,gender:g[0],source_url:src.url,page:r.page,sha256:src.sha256};
   accepted.push({year:src.year,party:n.party,rank:n.rank,name:n.name,gender:g[0],source_url:src.url,page:r.page,evidence:r.evidence,sha256:src.sha256});
   added++;
  }
  summary.push({year:src.year,targets:targets.length,source_rows:src.rows.length,added,previously_known:known,missing:targets.length-added-known,error:src.error||null});
 }
 const replacement='const NOMINEE_GENDER = '+JSON.stringify(map)+'; // GENERATED_NOMINEE_GENDER';
 fs.writeFileSync(modulePath,code.replace(marker,()=>replacement));
 const report={scope:'party-list nominees only; exact normalized candidate name and list rank, unique identity and explicit source sex',summary,accepted,unresolved};
 fs.writeFileSync(path.join(root,'reports/party-list-gender-backfill-batch3-20261130.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(summary));
})().catch(e=>{console.error(e);process.exitCode=1});
