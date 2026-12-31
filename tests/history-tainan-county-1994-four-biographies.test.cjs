'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),L=require('../history-local.js');
const rawPath='assets/history-local-1994-council.json',rows=[[3,7,'楊麗玉',8024,'無黨籍','女'],[9,17,'陳特清',6487,'中國國民黨','男'],[10,2,'施重男',7205,'中國國民黨','男'],[10,4,'王敏星',7429,'中國國民黨','男']];
const wang=require('../sources/history-expansion/research/1994-tainan-county-wang-minxing-incumbency/evidence.json'),extra=require('../sources/history-expansion/research/1994-tainan-county-additional-three-incumbency/evidence.json');
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8')),ds=a=>a.districts.filter(d=>d.county==='臺南縣'),district=(a,n)=>ds(a).find(d=>d.number===n&&d.electorate==='regional');
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('1994 four Tainan county prior-term biographic decisions are narrow and preserve original result archive',async()=>{
 const a=await read(rawPath);assert.equal(L.validateTainan1994FourBiographies(a),a);
 assert.deepEqual(ds(a).flatMap(d=>d.candidates).length,97);assert.equal(ds(a).reduce((n,d)=>n+d.valid_votes,0),556192);assert.equal(ds(a).reduce((n,d)=>n+d.seats,0),50);
 assert.deepEqual([true,false,null].map(v=>ds(a).flatMap(d=>d.candidates.filter(c=>(d.incumbent_sources?.[c[0]]?.value??null)===v)).length),[26,8,63]);
 assert.deepEqual(extra.decisions.map(x=>[x.d,x.b,x.name,x.votes]),rows.slice(0,3).map(x=>x.slice(0,4)));
 assert.equal(extra.held[0].name,'林丁燦');assert.equal(district(a,7).incumbent_sources?.[7],undefined);
 for(const [d,b,name,votes,party,gender] of rows){const x=district(a,d);assert.deepEqual(x.candidates.find(c=>c[0]===b),[b,name,votes,party,gender,true]);const p=x.incumbent_sources[b];assert.equal(p.value,false);assert.equal(p.election_date,'1994-01-29');const e=d===10&&b===4?{p1:{sha:wang.sources[0].sha256},p2:{sha:wang.sources[1].sha256}}:extra.decisions.find(r=>r.d===d&&r.b===b);assert.deepEqual([p.source_sha256,p.secondary_source_sha256],[e.p1.sha,e.p2.sha]);}
 assert.deepEqual([extra.prior_attendance.named,extra.prior_attendance.blank,extra.prior_attendance.reported_attendance],[45,4,46]);
 const before=structuredClone(a);for(const [d,b] of rows)delete district(before,d).incumbent_sources[b];
 // Independent, later gender-only addition: prove its exact target and raw evidence, then reverse it before the historical archive fingerprint.
 const li=before.districts.find(d=>d.county==='基隆市'&&d.number===6&&d.electorate==='regional');
 const candidate=li.candidates.find(c=>c[0]===9),genderProof=li.gender_sources['9'];
 assert.deepEqual(candidate,[9,'李賜福',719,'無黨籍','男',false]);
 assert.deepEqual([genderProof.original_name,genderProof.ballot_number,genderProof.votes,genderProof.value,genderProof.source_report],['李賜福',9,719,'男','sources/history-expansion/research/20261228-1994-keelung-li-cifu-gender/evidence.json']);
 assert.deepEqual([genderProof.source_sha256,genderProof.secondary_source_sha256],['93be0918760ccc611a43a2bc899d4df0dd0e36a87d2d88555b5b8befb238c7ad','abe64243276740e7c00ac92c34bd73584f32ef32906f32b022097184f458217b']);
 candidate[4]='';delete li.gender_sources['9'];
 assert.equal(hash(before),'692210b939a63883e5143ec1cdeb555ca2c88b220540222644d7fcc39eb21e13','removing precisely four incumbent sources and the independently proven later Li gender field/source reproduces fixed #1402 entire raw archive; no votes, statistics, party, gender, elected, geometry or previous evidence changed');
});
test('1994 Tainan source guard rejects stale identities, votes, prior cache, invalid value and wrong fingerprints',async()=>{
 for(const alter of [d=>delete d.incumbent_sources[4],d=>d.incumbent_sources[4].value=true,d=>d.candidates.find(c=>c[0]===4)[2]++,d=>d.incumbent_sources[4].secondary_source_sha256='0'.repeat(64),d=>d.candidates.find(c=>c[0]===4)[1]='王別人']){const a=await read(rawPath);alter(district(a,10));assert.throws(()=>L.validateTainan1994FourBiographies(a),/1994台南县四名议员任期身份原件对账失败/);}
});
test('1994 four Tainan nonincumbents flow through native cycle loader to actual candidacies and map rows; aggregate trend source version stable',async()=>{
 const urls=[],fetcher=async url=>{urls.push(url);return {ok:true,json:()=>read(url)}};
 const s=await L.loadCycle(1994,'council',fetcher);
 assert.ok(urls.some(u=>u.startsWith(rawPath+'?v=')&&u.endsWith('-tainan1994-four-biographies-v1-keelung1994-li-cifu-gender-v1')));
 assert.ok(!L.trendSummarySourceVersion().includes('-tainan1994-four-biographies-v1'));
 const county=s.candidacies.filter(c=>c.contest_id.startsWith('1994-council-counties:台南县:regional:'));
 assert.equal(county.length,97);assert.deepEqual([true,false,null].map(v=>county.filter(c=>c.incumbent_at_election===v).length),[27,70,0]);
 for(const [d,b,n,v] of rows){const c=county.find(c=>c.candidacy_id==='1994-council-counties:台南县:regional:第'+d+'选举区:'+b);assert.ok(c);assert.equal(c.incumbent_at_election,false);assert.equal(c.candidate_name_official,n);assert.equal(c.votes,v);assert.equal(c.elected_official,true);assert.equal(c.incumbent_source.value,false);const r=s.rows.find(r=>r.type==='council'&&r.county==='台南县'&&r.district==='第'+d+'选举区'&&Number(r.number)===b);assert.ok(r);assert.equal(r.incumbent,false);assert.equal(r.votes,v);assert.equal(r.elected,true);}
 assert.equal(county.find(c=>c.candidacy_id==='1994-council-counties:台南县:regional:第7选举区:7').incumbent_at_election,false);
 const contests=s.contests.filter(c=>c.contest_id.startsWith('1994-council-counties:台南县:regional:'));assert.equal(contests.length,10);
 for(const c of contests){const candidates=county.filter(x=>x.contest_id===c.contest_id);assert.equal(candidates.reduce((n,x)=>n+x.votes,0),c.valid_votes);assert.equal(candidates.filter(x=>x.elected_official).length,c.seats);assert.equal(c.valid_votes+c.invalid_votes,c.ballots_cast);}
});
