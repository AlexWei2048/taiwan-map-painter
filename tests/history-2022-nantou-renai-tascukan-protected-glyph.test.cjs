const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),C=require(path.join(root,'history-coverage.js')),N=require(path.join(root,'candidate-name-normalization.js')),raw=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'}),app=x=>N.convert(x,raw),read=x=>JSON.parse(fs.readFileSync(path.join(root,x),'utf8'));
const report='sources/history-expansion/research/2022-four-rural-township-cec-source-replay/proof.json',sourceDir=path.dirname(report)+'/',prior='https://vote.nccu.edu.tw/cec/vote3.asp?pass1=P:8::8>:8@888888iii((',id='cand-1e9b017ccd0e0849f6f8',official='塔斯竹幹．武浪 Tascukan．Wran',stored='塔斯竹干．武浪 Tascukan．Wran',legacy='塔斯竹干.武浪Tascukan.Wran';
const s=read('assets/history-2022.json'),e=read('reports/coverage-evidence-v2.json'),p=read(report),person=s.candidacies.find(c=>c.candidacy_id===id),out=C.appendRural2022TownshipSource(s,'township',e,p);
const inspect=(snapshot,norm=app,evidence=out)=>C.analyze(snapshot,'township',norm,{evidence}).counties.find(x=>x.county==='南投县');
const matching=b=>b.verificationChecks.filter(x=>x.kind==='candidate_records'&&(x.report===report||x.source===prior));
test('exact official original and permanent personal glyph; source bytes and raw legacy remain unchanged',()=>{
 const q=p.counties['南投县'],r=q.candidates.find(x=>x.id===id);A.deepEqual([person.contest_id,Number(person.ballot_number),person.candidate_name_official,person.candidate_name,person.votes],['2022-township:regional:10008130',2,official,stored,1227]);A.deepEqual([r.originalId,r.name,r.displayName,r.nccuRow[1],r.votes],[159106,official,stored,official,1227]);
 const b=fs.readFileSync(path.join(root,sourceDir,q.tickets.file)),o=Object.values(JSON.parse(b))[0].find(x=>x.cand_id===159106);A.equal(b.length,16599);A.equal(crypto.createHash('sha256').update(b).digest('hex'),'10c7354d842f30ca459d105481ccccb92722fc23cbd47ed3d98df91e16a9c0b6');A.deepEqual([o.cand_name,o.cand_no,o.ticket_num],[official,2,1227]);
 A.equal(raw(official),stored);A.equal(app(official),official);A.equal(app(stored),official);A.equal(N.correct(stored),official);A.equal(app('幹部'),'干部');A.equal(app('多烈-尤干'),'多烈-尤干');A.equal(app('塔斯竹干．武浪 other'),'塔斯竹干．武浪 other');
 for(const ev of out.verifiedChecks.filter(x=>x.year===2022&&x.office==='township'&&x.county==='南投县'&&x.kind==='candidate_records'))A.equal(ev.expected.find(x=>x[0]===id)[1],legacy);
});
test('both exact prior and rural source checks pass with raw and actual app normalization; no snapshot/evidence mutation',()=>{
 const a=structuredClone(s),b=structuredClone(out);
 for(const norm of [raw,app]){let q=inspect(a,norm,b);A.equal(q.sourceState,'verified');A.deepEqual(q.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});A.deepEqual(q.verificationSummary,{passed:3,conflicts:0,unread:0,total:3});A.equal(matching(q).length,2);}
 A.deepEqual(a,s);A.deepEqual(b,out);
});
test('candidate identity, source field and vote tampering cannot be masked by the alias',()=>{
 for(const [field,value] of [['candidate_name_official',stored],['candidate_name',official],['candidate_name','塔斯竹干．武浪 other'],['votes',1228],['ballot_number',3],['contest_id','2022-township:regional:10008120'],['candidacy_id',id+'-wrong']]){
  const a=structuredClone(s);a.candidacies.find(x=>x.candidacy_id===id)[field]=value;for(const norm of [raw,app]){const q=inspect(a,norm);A.ok(q.verificationSummary.conflicts>0,field);A.notEqual(q.sourceState,'verified',field);}
 }
});
