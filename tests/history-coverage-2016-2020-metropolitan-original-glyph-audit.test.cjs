'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-coverage.js'),N=require('../candidate-name-normalization.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),meta=require('../assets/history-legislative-candidates.js'),E=require('../reports/coverage-evidence-v2.json');
const specs=[
 {
  "year": 2020,
  "county": "台北市",
  "countyKey": "台北市",
  "group": "taipei-city",
  "dist": "02",
  "ballot": "4",
  "record": [
   "legislative:2020:regional:台北市:台北市第02选区:4:陈民乾",
   "陈民乾",
   "陳民乾",
   "4",
   "一边一国行动党",
   "一邊一國行動黨",
   "男",
   false,
   false,
   1192
  ],
  "proof": "ce434beed6d331f31ef47c52ba7bb03b4512fb90"
 },
 {
  "year": 2016,
  "county": "台北市",
  "countyKey": "台北市",
  "group": "taipei-city",
  "dist": "02",
  "ballot": "2",
  "record": [
   "legislative:2016:regional:台北市:台北市第02选区:2:陈民乾",
   "陈民乾",
   "陳民乾",
   "2",
   "台湾独立党",
   "台灣獨立黨",
   "男",
   false,
   false,
   865
  ],
  "proof": "f33432882bf229b409e719079f3f0b5accc72d88"
 },
 {
  "year": 2016,
  "county": "新北市",
  "countyKey": "新北市／台北县",
  "group": "new-taipei-city",
  "dist": "03",
  "ballot": "3",
  "record": [
   "legislative:2016:regional:新北市:新北市第03选区:3:李乾龙",
   "李乾龙",
   "李乾龍",
   "3",
   "中国国民党",
   "中國國民黨",
   "男",
   false,
   false,
   62723
  ],
  "proof": "42deabf08369d30eb305f2eb6a7146e2b5197628"
 }
];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const source=(year,group)=>'sources/history-expansion/research/'+year+'-'+group+'-legislative-four-ballots-source/',load=year=>{const raw=structuredClone(require('../assets/history-legislative-'+year+'.json')),m=meta[year].candidates;raw.candidacies=raw.candidacies.map(c=>m[c.candidacy_id]?{...c,gender:m[c.candidacy_id][0],incumbent_at_election:m[c.candidacy_id][1]}:c);return raw;};
function verify(s,opts,key){const r=C.analyze(s,'legislative',norm,opts).counties.find(c=>c.county===key||c.county.startsWith(key+'／'));A.ok(r);const vv=r.verificationChecks.filter(v=>v.kind==='candidate_records');A.equal(vv.length,1);return vv[0];}
test('all ten metropolitan 2016/2020 source audits using actual OpenCC; original three glyphs and narrow rejections',()=>{
 const sourceGroups={2020:['taipei-city','new-taipei-city','taoyuan-city','taichung-city','tainan-city','kaohsiung-city'],2016:['taipei-city','new-taipei-city','taichung-city','kaohsiung-city']};
 const names={'taipei-city':'TaipeiCity','new-taipei-city':'NewTaipeiCity','taoyuan-city':'TaoyuanCity','taichung-city':'TaichungCity','tainan-city':'TainanCity','kaohsiung-city':'KaohsiungCity'};
 for(const [yearText,groups] of Object.entries(sourceGroups)){const year=Number(yearText),s=load(year),turn=require('../assets/history-legislative-turnout-'+year+'.json'),before=JSON.stringify(s);
 for(const group of groups){const path=source(year,group),p=require('../'+path+'evidence.json'),county=Object.keys(p.counties)[0],key=county==='新北市'?'新北市／台北县':county,e=C['append'+names[group]+year+'LegislativeSource'](s,'legislative',E,turn,p),opts={evidence:e,turnout:turn},v=verify(s,opts,key);A.ok(v.passed,year+' '+county);A.deepEqual(v.actual,v.expected);A.equal(v.actual.length,p.counties[county].candidates.length);
 const spec=specs.find(a=>a.year===year&&a.group===group);if(!spec)continue;const [id,stored,official,ballot,party,officialParty,gender,incumbent,elected,votes]=spec.record,proofBytes=fs.readFileSync(path+'evidence.json');A.equal(git(proofBytes),spec.proof);const district=p.counties[county].regionalDistricts[spec.dist];A.deepEqual(district.candidates[Number(ballot)-1],spec.record);A.equal(district.officialOrder[Number(ballot)-1],official);A.ok(district.nccuCandidateRows.some(r=>JSON.stringify(r)===JSON.stringify([official,ballot,gender,officialParty,incumbent,elected,votes])));
 const q=p.counties[county].regionalTaiwanVotes,tv=fs.readFileSync(path+q.file),nccu=fs.readFileSync(path+'nccu.html');A.equal(hash(tv),q.sha256);A.equal(hash(nccu),p.nccu.candidateSha256);const rows=tv.toString('utf8').split(/\r?\n/).map(r=>r.split(',')).filter(r=>r[5]?.endsWith('第'+spec.dist+'選區')&&r[6]===ballot);A.ok(rows.length);A.ok(rows.every(r=>r[7]===official&&r[8]===officialParty));A.equal(rows.reduce((n,r)=>n+Number(r[9]),0),votes);
 const entities=Array.from(official,c=>'&#'+c.codePointAt(0)+';').join(''),nrow=nccu.toString('utf8').split(/<tr>/i).find(r=>r.includes(entities));A.ok(nrow&&new RegExp('>0?'+ballot+'</td>').test(nrow)&&nrow.includes('>'+votes+'</td>'));
 A.deepEqual(v.actual.find(r=>r[0]===id),[id,stored,ballot,party,gender,incumbent,elected,votes]);A.equal(N.convert(official,norm),stored);A.notEqual(norm(stored),stored);
 for(const change of [c=>c.candidate_name=norm(stored),c=>c.candidate_name_official=norm(official),c=>c.candidacy_id='wrong',c=>c.contest_id='wrong',c=>c.ballot_number='99',c=>c.votes++,c=>c.gender='女']){const wrong=structuredClone(s);change(wrong.candidacies.find(c=>c.candidacy_id===id));const q=verify(wrong,opts,key);A.equal(q.passed,false);A.notDeepEqual(q.actual,q.expected);}
 const wrong=structuredClone(s),target=wrong.candidacies.find(c=>c.candidacy_id===id);wrong.candidacies.find(c=>c.contest_id===target.contest_id&&c.candidacy_id!==id).candidate_name=stored;A.equal(verify(wrong,opts,key).passed,false);
 }
 A.equal(JSON.stringify(s),before);
 }A.equal(norm('乾燥'),'干燥');
});
