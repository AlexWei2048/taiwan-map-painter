'use strict';
const a=require('node:assert/strict'),crypto=require('node:crypto');
const proof=require('../../reports/research-handoffs/20261229-closed431-660-adoption-and-431-435-source-link-proof.json').sourceLinkRepair;
const mirror=require('../../sources/history-by-election-gazette-returns.json');
const reports=[
 require('../../sources/history-expansion/research/2007-niaosong-by-election-fields/evidence.json').sources.cec2002Archive,
 require('../../sources/history-expansion/research/2008-douliu-by-election-identity-and-tenure/evidence.json').sources.cec2002
];
const gitBlob=o=>{const b=Buffer.from(JSON.stringify(o,null,2)+'\n');return crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex')};
const targets=[
  {
    "id": "by:township:2007-11-10:高雄县:鳥松鄉",
    "name": "陳金川",
    "number": 3,
    "report": "sources/history-expansion/research/2007-niaosong-by-election-fields/evidence.json"
  },
  {
    "id": "by:township:2008-01-26:云林县:斗六市",
    "name": "陳慶興",
    "number": null,
    "report": "sources/history-expansion/research/2008-douliu-by-election-identity-and-tenure/evidence.json"
  }
];
const bad="https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/2002%E9%84%89%E9%8E%AE%E5%B8%82%E9%95%B7%E9%81%B8%E8%89%89/elcand.csv",good="https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/2002%E9%84%89%E9%8E%AE%E5%B8%82%E9%95%B7%E9%81%B8%E8%88%89/elcand.csv",sha="f717951a3e1f0c78782faaf87b3ddf14e30686eb600b2c00ff67221133a10e1e";
function priorGenderSourceLinks(manifest,canonical=mirror){
 a.deepEqual([proof.badOriginalURI,proof.correctURI,proof.correctOriginalCSVBytes,proof.correctOriginalCSVSHA256,proof.logicalRepairs,proof.physicalMirrorChanges],[bad,good,48850,sha,2,4]);
 a.deepEqual(proof.paths,[{path:'assets/history-by-elections.json',beforeBlob:'c39f013e157056821910bc0e3b89c9ec5204eb59'},{path:'sources/history-by-election-gazette-returns.json',beforeBlob:'538353c67e70e63df861da610cd8e65530e77cd0'}]);
 a.deepEqual(proof.fields,targets.map(({id,name})=>({contestId:id,candidate:name,field:'genderSource',oldURI:bad,newURI:good,genderBefore:'男',genderAfter:'男'})));
 a.deepEqual([proof.oldResearchOriginalProofUnchanged,proof.inverseProjectionRecreatesCompleteTwoOriginalFiles,proof.otherFieldsAndRowsByteEquivalent,proof.formalNewDataFields,proof.taskDelta],[true,true,true,0,0]);
 a.deepEqual(reports.map(r=>[r.url,r.sha256]),[[bad,sha],[good,sha]]);
 const {prior,source}=require('./prior-dual-council-links.cjs')(manifest,canonical);
 for(const {id,name,number,report} of targets){
   const contests=prior.contests.filter(x=>x.id===id);a.equal(contests.length,1);
   const c=contests[0],s=source[id].catalog;a.equal(c.status,'catalog-only');
   const rr=c.partial_candidate_returns.rows.filter(x=>x.name===name),ss=s.partial_candidate_returns.rows.filter(x=>x.name===name);
   a.equal(rr.length,1);a.equal(ss.length,1);const [r]=rr,[m]=ss;a.deepEqual(r,m);
   a.deepEqual([r.number,r.gender,r.genderEvidenceReport,r.genderSource,r.genderSourceStatus],[number,'男',report,good,'cross-checked-other-records']);
   r.genderSource=bad;m.genderSource=bad;
 }
 a.equal(gitBlob(prior),proof.paths[0].beforeBlob);
 a.equal(gitBlob(source),proof.paths[1].beforeBlob);
 return prior;
}
module.exports=priorGenderSourceLinks;
