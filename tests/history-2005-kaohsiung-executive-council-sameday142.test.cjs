'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),child=require('node:child_process'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),{verifyAndPriorKhExec71}=require('./helpers/kaohsiung-exec71-proof.cjs'),P=require('../reports/research-handoffs/20261231-2005-kaohsiung-executive-council-sameday142/proof.json'),G=require('../assets/village-geography.json');
test('2005 Kaohsiung three town mayor/council 142 nonlegal exact same-day reference links; all 258 original ballot rows',()=>{
 const r=child.spawnSync('python3',['sources/history-expansion/research/2005-kaohsiung-township-sameday71/verify-originals.py'],{encoding:'utf8'});A.equal(r.status,0,r.stderr);A.match(r.stdout,/PASS 71 15 \[207, 172, 1201\]/);
 for(const o of ['mayor','council']){const x=P.offices[o],s=JSON.parse(fs.readFileSync(x.sourceFile)),old=verifyAndPriorKhExec71(s,G),f=V.shardGeometrySelection(G,s).files.flatMap(p=>JSON.parse(fs.readFileSync(p))),base=V.shardReferenceMatches(old,f.slice(0,388));A.equal(base.size,340);A.equal(R.reconcile(s).issues.length,0);
 const mutations=[z=>z.kaohsiung2005ExecutiveCouncil71Reference.unitCodes[x.rows[0].id]='invalid',z=>z.units[0].votes[0][1]++,z=>z.units.find(u=>u.id===x.rows[0].id).sourceCode='123',z=>z.units.find(u=>u.id===x.rows[0].id).statistics.valid_votes++,z=>z.year=2006,z=>z.countyCode='10013',z=>z.ballot='plains',z=>z.nature='by-election',z=>z.electionDate='2005-12-04'];
 for(const mutate of mutations){const z=structuredClone(s);mutate(z);A.ok(!V.shardReferenceMatches(z,f).has(x.rows[0].id));A.equal(R.reconcile(z).issues[0]?.field,'khExec71_display_reference');}
 for(const bad of [f.slice(0,-1),[...f,f.at(-1)],f.map((q,i)=>i===416?{...q,d:q.d+'X'}:q)])A.ok(!V.shardReferenceMatches(s,bad).has(x.rows[0].id));
 }
});
