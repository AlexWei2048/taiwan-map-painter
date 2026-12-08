'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const H=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.resolve(__dirname,'..');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
test('1990 Taichung township archive adds only supported partial evidence',async()=>{
 const out=await H.loadEarlyLocalCoverage('township',1990,norm,fetcher),c=out.counties.find(r=>r.county===norm('臺中縣'));
 const w=c.centralEarlySections.find(s=>s.title==='1990外埔乡长投票概况（乡志文本）');
 a.deepEqual(w.rows[0].slice(2),[7779,2,16359,14308,14003,305,'87.94%','87.46%']);
 const t=c.centralEarlySections.find(s=>s.title==='1990太平、梧栖、龙井乡镇长地方志证据');
 a.equal(t.rows.length,4);a.deepEqual(t.rows.map(r=>r[3]),['否','否','是','否']);a.ok(c.earlyAuditGaps.some(r=>r.field==='candidate_results'));a.notEqual(c.rosterVerified,true);
});
test('1990 Taichung district seven local archive does not count existing members twice',async()=>{
 const out=await H.loadEarlyLocalCoverage('council',1990,norm,fetcher),c=out.counties.find(r=>r.county===norm('臺中縣'));
 const t=c.centralEarlySections.find(s=>s.title==='1990原台中县第七选区地方志当选证据');
 a.equal(t.rows.length,6);a.equal(t.rows.filter(r=>r[2]==='女').length,1);a.ok(t.rows.every(r=>r[4]==='待核'));a.ok(c.earlyAuditGaps.some(r=>r.field==='candidate_results'));
});
