'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const H=require('../history-local.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x,null,2)+'\n').digest('hex');
const P=read('reports/research-handoffs/20261229-closed-424-425-492-612-penghu1994-adoption-proof.json');
const A='assets/history-local-1994.json',S='sources/history-1994-township.json';
test('seven 1994 Penghu township gender sources are same-election registration corroboration and preserve every original value',async()=>{
 const asset=read(A),archive=read(S),county=archive.counties.find(c=>c.county==='澎湖縣');
 a.equal(P.sourceProofs.length,7);a.equal(P.newFormalValues,0);a.equal(P.newFormalSourceLinksPendingRelease,7);
 for(const p of P.sourceProofs){const c=asset.candidacies.filter(c=>c.candidacy_id===p.id);a.equal(c.length,1);const d=county.districts.find(d=>d.town===p.town),r=d.candidates.find(v=>v[0]===p.ballot);a.deepEqual([r[1],r[3],r[4]],[p.officialName,'男',p.votes]);a.deepEqual([c[0].candidate_name_official,c[0].gender,c[0].votes],[p.officialName,'男',p.votes]);a.deepEqual(c[0].gender_source,p.newEvidence);a.deepEqual(d.candidate_gender_evidence[p.officialName],p.newEvidence);a.deepEqual(p.newEvidence.prior_gender_evidence,p.oldEvidence);c[0].gender_source=p.oldEvidence;d.candidate_gender_evidence[p.officialName]=p.oldEvidence;}
 a.equal(hash(asset),P.projectedOldAssetSHA256);a.equal(hash(archive),P.projectedOldArchiveSHA256);
 const calls=[];const loaded=await H.load(1994,async url=>{calls.push(url);const p=url.split('?')[0];return {ok:fs.existsSync(p),json:async()=>read(p)}});
 a.ok(calls.some(x=>x.startsWith(A+'?')&&x.includes('penghu1994-registration-gender-v1')));a.ok(!H.trendSummarySourceVersion().includes('penghu1994-registration-gender-v1'));
 for(const p of P.sourceProofs){const c=loaded.candidacies.find(c=>c.candidacy_id===p.id);a.deepEqual(c.gender_source,p.newEvidence);}
});
