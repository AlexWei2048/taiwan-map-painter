const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),dir='sources/history-expansion/research/2022-council-three-cec-source-replay/',pth=dir+'evidence.json',H=require(path.join(root,'history-coverage.js')),N=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'}),s=read('assets/history-2022.json'),e=read('reports/coverage-evidence-v2.json'),p=read(pth),copy=structuredClone;
const apply=(ss=s,ee=e,pp=p)=>H.appendCouncil2022ThreeSource(ss,'council',ee,pp),selected=o=>o.entries.filter(x=>x.year===2022&&x.office==='council'&&p.scopes.some(q=>q.county===x.county));
test('2022 three council counties all 116 candidate identities and votes, 52 district statistics and 71 signed winners',()=>{
 const ss=copy(s),ee=copy(e),o=apply(ss,ee);A.deepEqual(ss,s);A.deepEqual(ee,e);A.equal(selected(o).filter(x=>x.sourceVerified).length,3);A.equal(o.verifiedChecks.filter(r=>r.report===pth).length,6);
 A.equal(p.scopes.reduce((n,q)=>n+q.candidates.length,0),116);A.equal(p.scopes.reduce((n,q)=>n+q.contests.length,0),13);A.equal(p.scopes.reduce((n,q)=>n+q.candidates.filter(r=>r[10]).length,0),71);
});
test('all archived CEC originals retain SHA and reproduce official row fields',()=>{
 for(const q of p.scopes)for(const [kind,m] of Object.entries(q.sources)){
  const bytes=fs.readFileSync(path.join(root,dir,q.code+'-'+kind+'.json'));A.equal(bytes.length,m.bytes);A.equal(crypto.createHash('sha256').update(bytes).digest('hex'),m.sha256);const rows=Object.values(JSON.parse(bytes))[0];A.equal(rows.length,m.rows);
  for(const x of rows){if(kind==='tickets'){const r=q.candidates.find(r=>r[1]===Number(x.area_code)&&r[2]===x.cand_no);A.ok(r);A.deepEqual([r[3],r[4],r[6],r[8],r[9],r[10],r[11],r[12]],[x.cand_id,x.cand_name,x.party_name,{'1':'男','2':'女'}[x.cand_sex],x.is_current==='Y',['*','!'].includes(x.is_victor),x.ticket_num,x.ticket_percent]);}else{const r=q.contests.find(r=>r[1]===Number(x.area_code));A.ok(r);A.deepEqual(r.slice(2),[x.votable_population,x.vote_ticket,x.valid_ticket,x.invalid_ticket,x.elected_num]);}}
 }
});
test('tampered candidate original, stats, incumbent or source hash do not certify scope',()=>{
 for(const mutate of [z=>z.scopes[0].candidates[0][4]='错名',z=>z.scopes[0].candidates[0][9]=!z.scopes[0].candidates[0][9],z=>z.scopes[0].contests[0][2]++,z=>z.scopes[0].sources.tickets.sha256='0'.repeat(64)]){const z=copy(p);mutate(z);const o=selected(apply(s,e,z));A.equal(o.filter(r=>r.sourceVerified).length,2);}
});
test('actual coverage options requests the scoped proof',async()=>{const calls=[];const o=await H.prepareOptions(s,'council',{evidence:e,fetcher:async url=>{calls.push(url);return url===pth?{ok:true,json:async()=>p}:{ok:false}}});A.ok(calls.includes(pth));A.equal(selected(o.evidence).filter(r=>r.sourceVerified).length,3);});

test('new proof cache revision changes only the coverage loader and both byte-identical entrypoint metadata',async()=>{
 const L=require(path.join(root,'history-loader.js')),tag='-council2022-three-cec-source-v1-council2022-penghu-cec-source-v1-east2024-legislative-source-v1-central2024-legislative-source-v1-western2024-legislative-source-v1-north2024-split-legislative-source-v1-nantou1990-winner-gender-summary-v1-taoyuan2024-split-legislative-source-v1-tainan2024-split-legislative-source-v1-taichung2024-legislative-source-v1-kaohsiung2024-split-legislative-source-v1-newtaipei2024-split-legislative-source-v1-tainan2024-source-personal-name-audit-v1-national2024-four-ballots-source-v1-islandtown2022-cec-source-v1-ruraltown2022-cec-source-v1',seen=[],pre=[];
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{seen.push(n.src);n.onload()}}};
 const names=['history-coverage.js','history-local.js','history-2022.js','history-villages.js'];L.domScriptPreloader(doc)(names);for(const k of names)await L.domScriptLoader(doc)(k);
 A.deepEqual(seen,pre);A.equal(seen.filter(x=>x.includes(tag)).length,1);A.ok(seen[0].endsWith('-mayor2022-county-cec-source-v1'+tag));
 for(const p of ['index.html','map-v60.html']){const html=fs.readFileSync(path.join(root,p),'utf8');A.ok(html.includes('-mayor2022-county-cec-source-v1'+tag+'-party-list2024-full-roman-names-v1-lanyu2025-winner-notice-v1-nantou1994-shueili-gender-v1-yonghe2005-township61-v1-shulin2005-township41-v1-ruifang2005-township30-v1-zhonghe2005-township2-topology-v1-pinglin2005-township6-v1-sanxia2005-township24-v1-tamsui2005-township28-v1-taishan2005-township13-v1-wugu2005-township17-v1-xizhi2005-township43-v1"'));const bytes=fs.readFileSync(path.join(root,'history-loader.js'));const sha=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');A.ok(html.includes('history-loader.js?v=loader-'+sha+'"'));}
 A.deepEqual(fs.readFileSync(path.join(root,'index.html')),fs.readFileSync(path.join(root,'map-v60.html')));
});
