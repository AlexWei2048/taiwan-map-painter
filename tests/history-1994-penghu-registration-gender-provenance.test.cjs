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
 // A later, separately verified Nantou field must be projected out before comparing the older Penghu whole-file proof.
 const N=read('sources/history-expansion/research/1994-nantou-shueili-single-candidate-gender/evidence.json');
 const nc=asset.candidacies.filter(v=>v.candidacy_id===N.candidateId);a.equal(nc.length,1);a.deepEqual([nc[0].candidate_name,nc[0].gender,nc[0].party_name_official,nc[0].votes,nc[0].elected_official],N.candidate);a.equal(nc[0].gender_source.source_sha256,N.archive.sha256);a.equal(nc[0].gender_source.method,N.adjudication.method);nc[0].gender=null;delete nc[0].gender_source;
 const nr=asset.rows.filter(v=>v.type==='township'&&v.county==='南投县'&&v.town==='水里乡'&&v.name==='沈吉田');a.equal(nr.length,1);a.equal(nr[0].gender,'男');nr[0].gender=null;
 const projectNantouMirror=records=>{const rows=records.filter(v=>v.county==='南投縣').flatMap(v=>v.winners||[]).filter(v=>v.name==='沈吉田'&&v.town==='水里鄉');a.equal(rows.length,1);const v=rows[0];a.equal(v.gender,'男');a.equal(v.votes,10624);a.equal(v.gender_source_sha256,N.archive.sha256);v.gender=null;for(const k of ['gender_source_url','gender_source_locator','gender_method','gender_source_sha256','gender_source_report'])delete v[k]};
 projectNantouMirror(asset.partialTownshipReturns);
 const nd=archive.counties.find(v=>v.county==='南投縣').districts.find(v=>v.town==='水里鄉');a.deepEqual(nd.candidates,[[1,'沈吉田','無黨籍','男',10624,true]]);a.equal(nd.gender_evidence.source_sha256,N.archive.sha256);nd.candidates[0][3]=null;delete nd.gender_evidence;projectNantouMirror(archive.partial_counties);
 const gitBlob=v=>{const b=Buffer.from(JSON.stringify(v,null,2)+'\n');return crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex')};
 a.equal(gitBlob(asset),N.formalOriginal.blob);a.equal(gitBlob(archive),N.formalOriginal.sourceBlob);

 for(const p of P.sourceProofs){const c=asset.candidacies.filter(c=>c.candidacy_id===p.id);a.equal(c.length,1);const d=county.districts.find(d=>d.town===p.town),r=d.candidates.find(v=>v[0]===p.ballot);a.deepEqual([r[1],r[3],r[4]],[p.officialName,'男',p.votes]);a.deepEqual([c[0].candidate_name_official,c[0].gender,c[0].votes],[p.officialName,'男',p.votes]);a.deepEqual(c[0].gender_source,p.newEvidence);a.deepEqual(d.candidate_gender_evidence[p.officialName],p.newEvidence);a.deepEqual(p.newEvidence.prior_gender_evidence,p.oldEvidence);c[0].gender_source=p.oldEvidence;d.candidate_gender_evidence[p.officialName]=p.oldEvidence;}
 a.equal(hash(asset),P.projectedOldAssetSHA256);a.equal(hash(archive),P.projectedOldArchiveSHA256);
 const calls=[];const loaded=await H.load(1994,async url=>{calls.push(url);const p=url.split('?')[0];return {ok:fs.existsSync(p),json:async()=>read(p)}});
 a.ok(calls.some(x=>x.startsWith(A+'?')&&x.includes('penghu1994-registration-gender-v1')));a.ok(!H.trendSummarySourceVersion().includes('penghu1994-registration-gender-v1'));
 for(const p of P.sourceProofs){const c=loaded.candidacies.find(c=>c.candidacy_id===p.id);a.deepEqual(c.gender_source,p.newEvidence);}
});
