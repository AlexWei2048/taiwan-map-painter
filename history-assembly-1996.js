'use strict';
/* 1996 assembly: direct contests and old-system lists. */
(function(root){
function createAPI(root){
 const OFFICE='national-assembly',YEAR=1996,DATE='1996-03-23',fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),safe=x=>Number.isSafeInteger(x)&&x>=0,unique=a=>new Set(a).size===a.length,clone=x=>JSON.parse(JSON.stringify(x));
 const names=['national-assembly-1996-regional-raw-reconciled','national-assembly-1996-minority-raw-reconciled','national-assembly-1996-list-roster-staging','national-assembly-yilan-1991-1996-official','national-assembly-1996-list-election-evidence'];
 const incumbentConflictCounties=new Set(["臺北縣","宜蘭縣","桃園縣","新竹縣","苗栗縣","臺中縣","彰化縣","南投縣","雲林縣","嘉義縣","臺南縣","高雄縣","屏東縣","基隆市","新竹市","臺南市","高雄市"]); // C1996004 elected-profile reconciliation; preserve original flags in source.
 const incumbentEvidencePaths=['sources/history-expansion/research/1996-assembly-changhua-incumbency/candidate-evidence.json','sources/history-expansion/research/1996-assembly-tainan-regional-evidence/candidate-evidence.json','reports/research-handoffs/20261207-assembly96-incumbency-34.json','reports/research-handoffs/20261218-assembly96-kaohsiung-city-incumbency-88.json','reports/research-handoffs/20261225-assembly96-changhua-current-occupation.json','reports/research-handoffs/20261226-assembly96-tainan-first-candidacy.json','reports/research-handoffs/20261226-assembly96-tainan-county-first-candidacy.json','reports/research-handoffs/20261226-assembly96-taichung-county-first-candidacy.json','reports/research-handoffs/20261226-assembly96-pingtung-first-candidacy.json','reports/research-handoffs/20261226-assembly96-kaohsiung-single-term.json'];
 const incumbentConflict=d=>d.electorate==='mountain'||(d.electorate==='regional'&&incumbentConflictCounties.has(d.county));
 const aliases={'03|021|02|005|0000':'西區','03|021|02|006|0000':'北區','03|010|01|011|0000':'阿里山鄉','03|013|01|010|0000':'三地門鄉','03|001|01|001|0000':'樹林鎮','03|001|03|007|0000':'蘆洲鄉','03|001|07|021|0000':'汐止鎮','03|006|04|020|0000':'太平鄉'},sourceAliases={'03|021|02|005|0000':'區西區','03|021|02|006|0000':'區北區','03|010|01|011|0000':'里山鄉','03|013|01|010|0000':'地門鄉','03|001|01|001|0000':'樹林市','03|001|03|007|0000':'蘆洲市','03|001|07|021|0000':'汐止市','03|006|04|020|0000':'太平市'},omitted=new Set(['03|013|01|011|0000:2','03|013|01|011|0000:3','03|013|02|031|0000:6']);
 const tainanSource='https://web.cec.gov.tw/api/file/3dba7e76-c7bb-4155-97f9-89e7086377e8.pdf#page=7';
 const townName=t=>aliases[t.code]||t.town,stat=p=>Object.fromEntries(fields.map(f=>[f,p[f]])),validStat=p=>p&&fields.every(f=>safe(p[f]))&&p.valid_votes+p.invalid_votes===p.ballots_cast&&p.ballots_cast<=p.registered_voters,roll=(p,a)=>validStat(p)&&a.length>0&&fields.every(f=>sum(a,x=>x[f])===p[f]);
 function validate(b){
  const e=[],fail=x=>e.push(x),{regional:r,minority:m,lists:l,yilan:y,evidence:v}=b||{};
  if(!r||!m||!l||!y||!v||[r,m,l,v].some(x=>x.office!==OFFICE||x.year!==YEAR||x.date!==DATE))return ['1996代表来源范围错误'];
  if(!Array.isArray(r.districts)||!Array.isArray(r.counties)||!Array.isArray(m.ballots)||!Array.isArray(l.groups))return ['1996代表数据表缺失'];
  function contest(c,cs){
   if(!validStat(c)||!safe(c.seats)||!cs.length||!unique(cs.map(a=>a.number))||cs.some(a=>!Number.isInteger(a.number)||a.number<1||!a.name||!a.party||!safe(a.votes)||!['男','女'].includes(a.gender)||typeof a.incumbent!=='boolean'||typeof a.elected!=='boolean'||!['','*','!'].includes(a.official_marker)||a.elected!==['*','!'].includes(a.official_marker))||sum(cs,a=>a.votes)!==c.valid_votes||cs.filter(a=>a.elected).length!==c.seats)fail('法定选区候选人、得票或席次不符');
  }
  if(r.districts.length!==56||r.counties.length!==25||!unique(r.districts.map(d=>d.code))||!unique(r.counties.map(c=>c.code))||!roll(r.national,r.counties)||r.national.seats!==228)fail('区域总体范围不符');
  const keys=new Set(),missing=new Set();let nt=0,nv=0;
  for(const d of r.districts){
   contest(d,d.candidates);
   if(!r.counties.some(c=>c.code===d.countyCode&&c.county===d.county)||!d.code.startsWith(d.countyCode+'|')||!roll(d,d.towns))fail('选区逐级统计不符：'+d.code);
   for(const t of d.towns){
    nt++;nv+=t.votes.length;const k=d.county+'|'+townName(t);
    if(keys.has(k)||!t.code.startsWith(d.code+'|')||!validStat(t)||!unique(t.votes.map(a=>a.number))||t.votes.some(a=>!safe(a.votes)||!d.candidates.some(c=>c.number===a.number))||sum(t.votes,a=>a.votes)!==t.valid_votes)fail('乡镇票对账不符：'+t.code);
    keys.add(k);
    for(const c of d.candidates)if(!t.votes.some(v=>v.number===c.number)){const k=t.code+':'+c.number;missing.add(k);if(!omitted.has(k))fail('未核实的省略票格：'+k);}
   }
   for(const a of d.candidates)if(sum(d.towns,t=>t.votes.find(v=>v.number===a.number)?.votes??0)!==a.votes)fail('逐人票对账不符：'+d.code+'/'+a.number);
  }
  for(const c of r.counties)if(!roll(c,r.districts.filter(d=>d.countyCode===c.code)))fail('县市逐级统计不符：'+c.code);
  if(nt!==369||nv!==2726||missing.size!==3||[...omitted].some(k=>!missing.has(k))||sum(r.districts,d=>d.candidates.length)!==420||sum(r.districts,d=>d.seats)!==228)fail('区域明细覆盖数不符');
  for(const [code,alias] of Object.entries(aliases)){const t=r.districts.flatMap(d=>d.towns).find(t=>t.code===code);if(!t||t.town!==sourceAliases[code])fail('来源地名异文不符：'+code);}
  if(!r.districts.find(d=>d.code==='03|021|01')?.towns.some(t=>t.town==='中區')||!r.districts.find(d=>d.code==='03|021|02')?.towns.some(t=>townName(t)==='西區'))fail('旧中西区法定范围不符');
  if(m.ballots.length!==2||!m.ballots.some(b=>b.ballot==='plains'&&b.candidates.length===7&&b.stats.seats===3)||!m.ballots.some(b=>b.ballot==='mountain'&&b.candidates.length===5&&b.stats.seats===3&&b.audit?.genderProfileConflict===true))fail('少数民族范围或性别冲突不符');
  for(const b of m.ballots)contest(b.stats,b.candidates);
  const g=m.genderAdjudication,original=m.ballots.find(b=>b.ballot==='mountain')?.candidates.find(c=>c.number===5);
  if(!g||g.status!=='adjudicated'||g.field!=='gender'||g.ballot!=='mountain'||g.number!==5||g.name!=='馮寶成'||g.before!=='女'||g.after!=='男'||original?.name!==g.name||original?.gender!==g.before||original?.votes!==g.votes||original?.elected!==g.elected||g.votes!==23020||g.elected!==true||g.sourcePR!==106||g.incumbency!=='unresolved'||!/^https:\/\/bulletin\.cec\.gov\.tw\//.test(g.source)||!/^https:\/\/vote\.nccu\.edu\.tw\//.test(g.nccuSource)||![g.sourceSha256,g.nccuSha256].every(x=>/^[a-f0-9]{64}$/.test(x)))fail('1996代表山地性别裁定与原档不符');
  if(l.groups.length!==7||!unique(l.groups.map(g=>g.ballot+'|'+g.party))||sum(l.groups,g=>g.candidates.length)!==159||sum(l.groups,g=>g.seats)!==100||sum(l.groups.filter(g=>g.ballot==='national'),g=>g.seats)!==80||sum(l.groups.filter(g=>g.ballot==='overseas'),g=>g.seats)!==20)fail('旧制名单范围不符');
  for(const g of l.groups)if(g.expectedCandidates!==g.candidates.length||g.candidates.filter(c=>c.elected).length!==g.seats||g.candidates.some((c,i)=>c.rank!==i+1||!c.name||c.votes!==null||typeof c.elected!=='boolean'||c.electedVerification!=='secondary-roster'))fail('旧制名单个人票或席次不符');
  const patch=y.audit1996?.differences?.[0],c=r.districts.find(d=>d.code==='03|002|01')?.candidates.find(c=>c.number===1),o=y.audit1996?.districts?.find(d=>d.number===1)?.candidates?.find(c=>c.number===1);
  if(y.audit1996?.differences?.length!==1||!patch||patch.status!=='adjudicated'||patch.field!=='gender'||patch.name!=='張慶文'||patch.official!=='男'||patch.existing!=='女'||!c||!o||c.name!==patch.name||c.gender!==patch.existing||o.gender!==patch.official||o.name!==c.name||o.votes!==c.votes||o.party!==c.party||o.elected!==c.elected)fail('宜兰性别裁定与原件不符');
  if(v.scope!=='original-election-results-only'||v.groups?.length!==1||v.sources?.length!==1||v.sources[0].meeting!==225)fail('名单局部核验证据范围不符');
  for(const g of v.groups||[]){const orig=l.groups.find(a=>a.party===g.party&&a.ballot===g.ballot);if(!orig||orig.seats!==g.officialSeats||orig.candidates.length!==g.officialNominees||g.checks.some(c=>{const a=orig.candidates.find(a=>a.rank===c.rank);return !a||a.name!==c.stagedName||a.elected!==c.originalElected||(c.gender&&a.gender!==c.gender)}))fail('名单局部核验对账不符');}
  return e;
 }
 const requireValid=b=>{const errors=validate(b);if(errors.length)throw Error(errors[0]);},id=(ballot,code='')=>[OFFICE,YEAR,ballot,code].filter(Boolean).join(':');
 // Adopt only individual polling-cycle evidence, not a county aggregate or
 // historical term membership alone. Preserve all original mirror values.
 function incumbentAdjudications(regional,proofs){
  if(!proofs)return new Map();
  if(!Array.isArray(proofs)||![2,3,4,5,6,7,8,9,10].includes(proofs.length))throw Error('1996现任证据范围错误');
  const expected=new Map([['03|007|01:2','吳綺美'],['03|007|03:5','陳麗伶'],['03|011|01:4','劉輝雄'],['03|011|01:7','翁興旺']]),out=new Map();
  for(const [i,p] of proofs.slice(0,2).entries()){
   if(p.year!==YEAR||p.polling_date!==DATE||p.candidates?.length!==[25,33][i])throw Error('1996现任证据名录范围错误');
   for(const x of p.candidates.filter(c=>c.proposed_incumbent===true)){
    const key=x.district_code+':'+x.number,d=regional.districts.find(d=>d.code===x.district_code),c=d?.candidates.find(c=>c.number===x.number),s=p.sources[x.bulletin_source_key],extraKey=x.additional_term_source_key||x.additional_source_key,extra=extraKey?p.sources[extraKey]:null;
    if(!expected.has(key)||out.has(key)||c?.name!==expected.get(key)||c.name!==(x.name||x.existing_name)||c.gender!==x.gender||c.elected!==x.existing_elected||c.incumbent!==false||x.existing_incumbent!==false||x.nccu_incumbent_raw!=='Y'||x.bulletin_pdf_page!==1||!x.incumbency_evidence||!s?.url?.startsWith('https://bulletin.cec.gov.tw/')||!/^[a-f0-9]{64}$/.test(s.sha256)||!['confirmed_current','corroborated_reelection'].includes(x.incumbency_evidence_status)||x.incumbency_evidence_status==='corroborated_reelection'&&(!extra?.url||!(/^[a-f0-9]{64}$/).test(extra.sha256)))throw Error('1996现任逐人裁定不符：'+key);
    out.set(key,{incumbent_source_variant:c.incumbent,incumbent_verification:x.incumbency_evidence_status==='confirmed_current'?'original-bulletin-adjudicated':'reelection-crosschecked',incumbent_source:s.url,incumbent_evidence:x.incumbency_evidence,incumbent_evidence_path:incumbentEvidencePaths[i],...(extra?{incumbent_additional_source:extra.url}:{})});
   }
  }
  if(out.size!==expected.size)throw Error('1996现任裁定人数不符');
  if(proofs.length>=3){
   const batch=proofs[2];
   if(batch.schemaVersion!==1||batch.year!==YEAR||batch.polling_date!==DATE||batch.records?.length!==34||batch.pending?.length!==1||batch.research?.length!==6)throw Error('1996新增现任证据范围错误');
   const required=new Map([['03|013|02:1','廖婉汝'],['03|005|01:1','陳運棟'],['03|005|01:5','羅鍾澄枝'],['03|008|02:5','李宏裕'],['03|009|02:2','黃德鴻'],['03|010|01:3','王蘭芬'],['03|012|01:4','陳三思'],['03|012|02:2','吳光訓'],['03|012|03:6','盧文峰'],['03|017|01:4','陳亦文'],['03|003|01:3','陳宗仁'],['03|003|04:3','張建隆'],['03|018|01:3','呂學樟'],['03|018|01:6','蔡仁堅'],['03|004|01:6','吳俊岸'],['03|006|01:3','林嫦茹'],['03|006|02:1','劉德成'],['03|002|01:3','張川田'],['03|002|02:2','陳金德'],['03|001|01:1','黃明聰'],['03|001|01:8','簡德源'],['03|001|02:2','李文忠'],['03|001|02:6','江惠貞'],['03|001|02:8','廖榮清'],['03|001|03:8','朱俊曉'],['03|001|03:9','李先仁'],['03|001|04:1','林阿仁'],['03|001|04:6','康國鋒'],['03|001|05:6','賴勁麟'],['03|001|07:1','曾炳煌'],['03|001|07:7','劉一德'],['03|014|01:4','張甲長'],['03|015|01:7','虞會璋'],['02|000|01:4','劉憲同']]);
   for(const x of batch.records){
    const key=x.district_code+':'+x.number,d=regional.districts.find(d=>d.code===x.district_code),c=d?.candidates.find(c=>c.number===x.number);
    if(out.has(key)||required.get(key)!==x.name||c?.name!==x.name||d.county!==x.county||c.gender!==x.gender||c.elected!==x.elected||c.incumbent!==false||x.raw_incumbent!==false||x.nccu_incumbent!==true||x.proposed_incumbent!==true||x.page!==1||!x.locator||!x.original_text||!x.source?.url?.startsWith('https://bulletin.cec.gov.tw/')||!/^[a-f0-9]{64}$/.test(x.source.sha256)||!batch.research.some(r=>r.pr===x.pr))throw Error('1996新增现任逐人裁定不符：'+key);
    out.set(key,{incumbent_source_variant:false,incumbent_verification:'bulletin-transcription-nccu-crosschecked',incumbent_source:x.source.url,incumbent_evidence:x.original_text+'（'+x.locator+'；研究PR #'+x.pr+'）',incumbent_evidence_path:incumbentEvidencePaths[2],...(x.additional_source?{incumbent_additional_source:x.additional_source}:{})});
   }
   if(out.size!==38||batch.pending[0].proposed_incumbent!==null||out.has(batch.pending[0].district_code+':'+batch.pending[0].number))throw Error('1996新增现任裁定数量错误');
  }
  if(proofs.length>=4){
   const p=proofs[3], expected=new Map([['02|000|01:11','顏明聖'],['02|000|01:14','周信男'],['02|000|02:2','劉貞祥']]);
   if(p?.schemaVersion!==1||p.researchPR!==88||p.researchHead!=='0d4fb7b244cfdb4d47dc26648b27af8c1e4443f0'||p.electionDate!==DATE||p.office!==OFFICE||p.electorate!=='regional'||p.historicalCounty!=='高雄市'||p.candidateChanges?.length!==expected.size)throw Error('1996高雄市现任证据范围错误');
   const nccu=p.evidenceSources?.nccu_candidate;
   if(!nccu?.url?.startsWith('https://vote.nccu.edu.tw/')||!/^[a-f0-9]{64}$/.test(nccu.sha256))throw Error('1996高雄市政大交叉证据缺失');
   for(const x of p.candidateChanges){
    const key=x.districtCode+':'+x.number,d=regional.districts.find(d=>d.code===x.districtCode),c=d?.candidates.find(c=>c.number===x.number),original=p.evidenceSources?.[x.districtCode==='02|000|01'?'cec_北':'cec_南'];
    if(out.has(key)||expected.get(key)!==x.name||d?.county!==p.historicalCounty||c?.name!==x.name||c.votes!==x.votes||c.elected!==x.elected||c.incumbent!==false||x.rawIncumbent!==false||x.effectiveIncumbent!==null||x.nccuIncumbent!==true||x.proposedIncumbent!==true||x.status!=='confirmed_current'||x.source?.page!==1||!x.locator||!original?.url?.startsWith('https://bulletin.cec.gov.tw/')||original.url!==x.source.url||original.sha256!==x.source.sha256||!/^[a-f0-9]{64}$/.test(original.sha256))throw Error('1996高雄市现任逐人裁定不符：'+key);
    out.set(key,{incumbent_source_variant:false,incumbent_verification:'original-bulletin-adjudicated',incumbent_source:original.url,incumbent_evidence:x.locator,incumbent_evidence_path:incumbentEvidencePaths[3],incumbent_additional_source:nccu.url});
   }
  }

  if(proofs.length>=5){
   const p=proofs[4],key='03|007|01:7',d=regional.districts.find(d=>d.code==='03|007|01'),c=d?.candidates.find(c=>c.number===7),prior=proofs[0].candidates.find(x=>x.district_code==='03|007|01'&&x.number===7),src=proofs[0].sources.cec_1,nccu=proofs[0].sources.nccu_candidate,x=p?.records?.[0];
   if(p?.schemaVersion!==1||p.year!==YEAR||p.office!==OFFICE||p.electionDate!==DATE||p.electorate!=='regional'||p.historicalCounty!=='彰化縣'||p.records?.length!==1||p.priorEvidencePath!==incumbentEvidencePaths[0]||out.has(key)||d?.county!==p.historicalCounty||c?.name!=='邱志成'||c.gender!=='男'||c.party!=='中國國民黨'||c.votes!==20576||c.elected!==false||c.incumbent!==false||prior?.name!==c.name||prior.number!==7||prior.existing_incumbent!==false||prior.nccu_incumbent_raw!=='Y'||prior.proposed_incumbent!==null||p.document?.url!==src.url||p.document?.sha256!==src.sha256||p.document.sha256!=='c1bc44650016e3b90502ec66db8c495be8b73809fa1be4d31258b9d69694cfe0'||p.document.bytes!==8671396||p.document.page!==1||p.nccu?.url!==nccu.url||p.nccu?.sha256!==nccu.sha256||x?.districtCode!==d.code||x.number!==7||x.name!==c.name||x.gender!==c.gender||x.party!==c.party||x.votes!==c.votes||x.elected!==false||x.rawIncumbent!==false||x.priorEffectiveIncumbent!==null||x.nccuRaw!=='Y'||x.proposedIncumbent!==true||x.originalOccupation!=='國大代表'||x.locator!=='PDF p.1 上半版區域候選人 #7 職業欄')throw Error('1996彰化職業欄現任逐人裁定不符');
   out.set(key,{incumbent_source_variant:false,incumbent_verification:'original-bulletin-adjudicated',incumbent_source:src.url,incumbent_evidence:x.locator+'：'+x.originalOccupation,incumbent_evidence_path:incumbentEvidencePaths[4],incumbent_additional_source:nccu.url});
  }
  return out;
 }
 // Separate narrowly pinned non-incumbent proof; positive adjudications remain unchanged.
 function nonIncumbentAdjudications(regional,proofs){
  const out=new Map();
  if(!proofs||proofs.length<6)return out;
  const p=proofs[5],priorProof=proofs[1],key='03|021|01:4',d=regional.districts.find(d=>d.code==='03|021|01'),c=d?.candidates.find(c=>c.number===4),prior=priorProof?.candidates?.find(x=>x.district_code===d?.code&&x.number===4),src=priorProof?.sources?.cec_city1,nccu=priorProof?.sources?.nccu_candidate,x=p?.records?.[0],b=p?.officialBiography,i=p?.participantInterview,j=p?.colleagueInterview;
  if(p?.schemaVersion!==1||p.year!==YEAR||p.office!==OFFICE||p.electionDate!==DATE||p.electorate!=='regional'||p.historicalCounty!=='臺南市'||p.records?.length!==1||p.priorEvidencePath!==incumbentEvidencePaths[1]||d?.county!==p.historicalCounty||c?.name!=='賴清德'||c.gender!=='男'||c.party!=='民主進步黨'||c.votes!==41083||c.elected!==true||c.incumbent!==false||prior?.existing_name!==c.name||prior.bulletin_name_raw!==c.name||prior.nccu_name_raw!==c.name||prior.number!==4||prior.existing_incumbent!==false||prior.nccu_incumbent_raw!=='N'||prior.proposed_incumbent!==null||p.document?.url!==src?.url||p.document?.sha256!==src?.sha256||p.document.sha256!=='5e62b3a4f76b61c3b2333b394fe6be0f08d71a01168b067bad74b85e5d60cd3d'||p.document.bytes!==8275477||p.document.page!==1||p.nccu?.url!==nccu?.url||p.nccu?.sha256!==nccu?.sha256||p.nccu.sha256!=='58ee5dbe1b82cc6498cf5f51d1153f83320ac144c17dd5af8fe6176b14ee2fc1'||p.nccu.bytes!==224567||x?.districtCode!==d.code||x.number!==4||x.name!==c.name||x.gender!==c.gender||x.party!==c.party||x.votes!==c.votes||x.elected!==true||x.rawIncumbent!==false||x.priorEffectiveIncumbent!==null||x.nccuRaw!=='N'||x.proposedIncumbent!==false||x.originalOccupation!=='醫師'||x.locator!=='PDF p.1 臺南市第一選區候選人 #4 職業欄'||b?.url!=='https://www.president.gov.tw/Page/697'||b.sha256!=='97233069a469c181f9dc87a902b31e7c2665ef2252197241c7ca04bc30297393'||b.observed!=='1994年開始投入公共事務；1996年棄醫從政，臺南市以第一高票當選國大代表。'||i?.url!=='https://www.taisounds.com/news/content/71/92742'||i.observed!=='賴清德在37歲那一年第一次參選，就在台南市拿下了4萬1千多票，第一高票當選國大代表'||j?.url!=='https://newtalk.tw/news/view/2022-02-18/711793'||j.observed!=='賴首度踏入政壇、第一次選舉是以醫生身分選國大代表')throw Error('1996台南首次参选逐人裁定不符');
  out.set(key,{incumbent_source_variant:false,incumbent_verification:'first-candidacy-crosschecked',incumbent_source:b.url,incumbent_evidence:'当届公报职业医师；总统府1996年弃医从政；本人及同届代表独立回述首次参选；政大N。',incumbent_evidence_path:incumbentEvidencePaths[5],incumbent_additional_source:i.url});
  if(proofs.length>=7){
   const q=proofs[6],k='03|011|01:1',dd=regional.districts.find(d=>d.code==='03|011|01'),cc=dd?.candidates.find(c=>c.number===1),pp=priorProof?.candidates?.find(x=>x.district_code===dd?.code&&x.number===1),source=priorProof?.sources?.cec_county1,y=q?.records?.[0],ia=q?.interviewA,ib=q?.interviewB,co=q?.contemporaneous;
   if(q?.schemaVersion!==1||q.year!==YEAR||q.office!==OFFICE||q.electionDate!==DATE||q.electorate!=='regional'||q.historicalCounty!=='臺南縣'||q.records?.length!==1||q.priorEvidencePath!==incumbentEvidencePaths[1]||dd?.county!==q.historicalCounty||cc?.name!=='翁章梁'||cc.gender!=='男'||cc.party!=='民主進步黨'||cc.votes!==27747||cc.elected!==false||cc.incumbent!==false||pp?.existing_name!==cc.name||pp.bulletin_name_raw!==cc.name||pp.nccu_name_raw!==cc.name||pp.number!==1||pp.existing_incumbent!==false||pp.nccu_incumbent_raw!=='N'||pp.proposed_incumbent!==null||q.document?.url!==source?.url||q.document?.sha256!==source?.sha256||q.document.sha256!=='78201a053cdcfd41f030cadfc84dfe32f626f61fa052b2f1abd69e4a289f86d6'||q.document.bytes!==6866538||q.document.page!==1||q.nccu?.url!==nccu?.url||q.nccu?.sha256!==nccu?.sha256||q.nccu.sha256!=='58ee5dbe1b82cc6498cf5f51d1153f83320ac144c17dd5af8fe6176b14ee2fc1'||q.nccu.bytes!==224567||y?.districtCode!==dd.code||y.number!==1||y.name!==cc.name||y.gender!==cc.gender||y.party!==cc.party||y.votes!==cc.votes||y.elected!==false||y.rawIncumbent!==false||y.priorEffectiveIncumbent!==null||y.nccuRaw!=='N'||y.proposedIncumbent!==false||y.originalOccupation!=='自由業'||y.locator!=='PDF p.1 臺南縣第一選區候選人 #1 職業欄'||ia?.url!=='https://www.fountmedia.io/article/414390'||ia.sha256!=='d09d3ef2925aaf2613811865d14b2529bcb7007c3ce41e722e4130afa3bca79c'||ia.observed!=='翁章梁本人回憶31歲首次參選國民大會代表落敗；選區當時的台南縣，同場黃偉哲當選。'||ib?.url!=='https://www.businesstoday.com.tw/article/category/231734/post/202211030037/'||ib.sha256!=='b942e4dcaab8cf7bbc7f5c8eb082537b136fee0b218db8e4f81961eb3cfbfb52'||ib.observed!=='31歲第一次參選，選的是國大代表，可惜失利落選。'||co?.url!=='https://groups.google.com/g/tw.bbs.soc.politics.dpp/c/7-p35m7c23I'||co.sha256!=='bc89908e2d60b40d54ea3f2ada62642da197904312b2ef1b3bd9159cdbdfdb21'||co.observed!=='1996-01-31中央社同期報導轉載：臺南縣第一選區翁章梁登記，民主進步黨推薦，31歲。')throw Error('1996台南县首次参选逐人裁定不符');
   out.set(k,{incumbent_source_variant:false,incumbent_verification:'first-candidacy-crosschecked',incumbent_source:ia.url,incumbent_evidence:'当届公报职业自由业；本人两次独立采访明确31岁首次参选国代落选；同期登记报道及政大N交叉。',incumbent_evidence_path:incumbentEvidencePaths[6],incumbent_additional_source:ib.url});
  }
  if(proofs.length>=8){
   const q=proofs[7],k='03|006|03:2',d=regional.districts.find(d=>d.code==='03|006|03'),c=d?.candidates.find(c=>c.number===2),x=q?.records?.[0];
   if(q?.schemaVersion!==1||q.year!==YEAR||q.office!==OFFICE||q.electionDate!==DATE||q.electorate!=='regional'||q.historicalCounty!=='臺中縣'||q.fixedParent!=='a10678b59864133f8c3186c65ada247f3a07b8a4'||q.records?.length!==1||d?.county!==q.historicalCounty||c?.name!=='邱太三'||c.gender!=='男'||c.party!=='民主進步黨'||c.votes!==37137||c.elected!==true||c.incumbent!==false||x?.districtCode!==d.code||x.number!==2||x.name!==c.name||x.gender!==c.gender||x.party!==c.party||x.votes!==c.votes||x.elected!==true||x.rawIncumbent!==false||x.priorEffectiveIncumbent!==null||x.nccuRaw!=='N'||x.proposedIncumbent!==false||x.originalOccupation!=='律師'||x.locator!=='PDF p.1 臺中縣第三選區候選人 #2 職業欄'||JSON.stringify(q.document)!==JSON.stringify({"url":"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/09%E5%9C%8B%E5%A4%A7%E4%BB%A3%E8%A1%A8/085%E5%B9%B4/01%E5%8D%80%E5%9F%9F/14%E8%87%BA%E4%B8%AD%E7%B8%A3/03%E8%87%BA%E4%B8%AD%E7%B8%A3%E7%AC%AC3%E9%81%B8%E5%8D%80%E9%81%B8%E8%88%89%E5%9C%8B%E5%A4%A7%E4%BB%A3%E8%A1%A8.pdf","bytes":6040549,"sha256":"aec2c630dc6f271bb81ff57c22aadc23167095324f0bf6d04f27042adcc3ffb7","page":1,"access":"direct HTTP200; public official original scan visually checked","observed":"臺中縣第三選區 #2 邱太三，四十歲，男，臺灣省臺中縣，民主進步黨，職業律師。"})||JSON.stringify(q.nccu)!==JSON.stringify({"url":"https://vote.nccu.edu.tw/cec/vote3.asp?pass1=K9AA%3EI8888888888iii%28%28","priorSourceSHA256":"58ee5dbe1b82cc6498cf5f51d1153f83320ac144c17dd5af8fe6176b14ee2fc1","access":"本次直連HTTP503，公開索引實讀同URL逐人表；SHA為既存同URL舊原件指紋，非本輪重哈希","observed":["臺中縣第三選區","邱太三","02","M",1956,"民主進步黨",37137,"Y","N"]})||JSON.stringify(q.participant)!==JSON.stringify({"url":"https://vigormedia.tw/%E8%8A%B1%E8%93%AE%E6%9F%A5%E5%AF%9F%E8%B3%84%E9%81%B8-%E9%82%B1%E5%A4%AA%E4%B8%89%E8%AB%87%E9%81%B8%E8%88%89%E7%B6%93%E9%A9%97-%E6%88%91%E9%81%B8%E5%9C%8B%E4%BB%A3%E8%8A%B1%E8%B2%BB%E4%B8%8D%E5%88%B0/","bytes":1131955,"sha256":"1662f92d9e7e2a386dcf6cb5f8c3542293463ecdde0446850ee234c1bb357f2d","published":"2016-07-26","observed":"邱太三本人公開回述四次選舉經驗，1996年第一次投入國大表選舉，接著兩次立委、一次縣長。","identity":"時任法務部長本人"})||JSON.stringify(q.recruiter)!==JSON.stringify({"url":"https://www.businesstoday.com.tw/article/category/154769/post/201605050037/","bytes":179774,"sha256":"702deaf005c03d09c23e96c0d386ccff5f5af62c81d03a1d75c00709c1ee4c71","published":"2016-05-05","observed":"當年招募者洪奇昌回述一九九六年國大代表選舉需要一個新人選，想到邱太三；邱律師先加入民進黨、當選國代。"})||JSON.stringify(q.officialBiography)!==JSON.stringify({"url":"https://www.ly.gov.tw/Pages/List.aspx?nodeid=932","bytes":160700,"sha256":"3b24171eb2efbb1445eae23d11e19844f9f1c74f4956654a5f3bc8e06a3b895d","observed":"第3屆國民大會代表；台南、新竹地方法院檢察署檢察官。"})||JSON.stringify(q.contemporaneous)!==JSON.stringify({"url":"https://groups.google.com/g/tw.bbs.soc.politics.dpp/c/7-p35m7c23I","bytes":1059989,"sha256":"79de18b94990c42479dc4caa161ae4dba5f8fe0a5354a59111ad3e06b2d975d4","published":"1996-01-31","observed":"中央社同期報導轉載，臺中縣第三選區邱太三（民進黨籍）完成登記。"}))throw Error('1996台中县首次参选逐人裁定不符');
   out.set(k,{incumbent_source_variant:false,incumbent_verification:'first-candidacy-crosschecked',incumbent_source:q.participant.url,incumbent_evidence:'当届公报职业律师；本人明确1996年首次参选国代；当年招募者洪奇昌独立回述、官方履历、同期登记及政大N交叉。',incumbent_evidence_path:incumbentEvidencePaths[7],incumbent_additional_source:q.recruiter.url});
  }
  if(proofs.length>=9){
   const q=proofs[8],k='03|013|01:4',d=regional.districts.find(d=>d.code==='03|013|01'),c=d?.candidates.find(c=>c.number===4);
   if(!q||JSON.stringify(q.schemaVersion)!=="1"||JSON.stringify(q.office)!=="\"national-assembly\""||JSON.stringify(q.year)!=="1996"||JSON.stringify(q.electionDate)!=="\"1996-03-23\""||JSON.stringify(q.electorate)!=="\"regional\""||JSON.stringify(q.historicalCounty)!=="\"屏東縣\""||JSON.stringify(q.fixedParent)!=="\"d339e86c34c3dfa0233713f3961598fc279e42a7\""||JSON.stringify(q.document)!=="{\"url\":\"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/09%E5%9C%8B%E5%A4%A7%E4%BB%A3%E8%A1%A8/085%E5%B9%B4/01%E5%8D%80%E5%9F%9F/23%E5%B1%8F%E6%9D%B1%E7%B8%A3/01%E5%B1%8F%E6%9D%B1%E7%B8%A3%E7%AC%AC1%E3%80%812%E9%81%B8%E5%8D%80%E9%81%B8%E8%88%89%E5%9C%8B%E5%A4%A7%E4%BB%A3%E8%A1%A8.pdf\",\"bytes\":8790184,\"sha256\":\"476f6f2d01ddf8208fe649d146f2989d2a8840fd95668f9fbacd0b47038f6fc8\",\"page\":1,\"observed\":\"屏東縣第一選區 #4 邱議瑩，二十五歲，女，臺灣省屏東縣，民主進步黨，職業資訊管理業。\"}"||JSON.stringify(q.nccu)!=="{\"url\":\"https://vote.nccu.edu.tw/cec/vote3.asp?pass1=K9AA%3EI8888888888iii%28%28\",\"bytes\":224567,\"sha256\":\"58ee5dbe1b82cc6498cf5f51d1153f83320ac144c17dd5af8fe6176b14ee2fc1\",\"observed\":[\"屏東縣第一選區\",\"邱議瑩\",\"04\",\"F\",1971,\"民主進步黨\",38620,\"15.91%\",\"Y\",\"N\"]}"||JSON.stringify(q.participant)!=="{\"url\":\"https://life.tw/article/%E4%B8%8A%E5%B1%86%E5%88%86%E7%A5%A8%E5%8D%B1%E6%A9%9F%E9%87%8D%E6%BC%94-%E9%82%B1%E8%AD%B0%E7%91%A9-%E9%BB%83%E6%8D%B7-%E6%9E%97%E4%BF%8A%E6%86%B2%E5%96%8A-%E5%94%AF%E4%B8%80%E6%94%AF%E6%8C%81%E6%9E%97%E6%99%BA%E9%B4%BB-3233024\",\"bytes\":194599,\"sha256\":\"ad3d70b684789884e5522d08400c6c838887516d3c84846f6d68558feefa892d\",\"observed\":\"本人助選演說回述，當年屏東第一次參選以最高票當選，第二次爭取連任則落敗；報導未直接註明年次、職位。\"}"||JSON.stringify(q.earlyInterview)!=="{\"url\":\"https://www.businesstoday.com.tw/article/category/183027/post/200203070013/\",\"bytes\":177771,\"sha256\":\"241df81998105b7e62de15747d3122174cb4548c032ebdd7cd5e018b7811dc5c\",\"published\":\"2002-03-07\",\"observed\":\"25歲當選屏東國代；六年前剛剛當選國代之經歷；2002年為新任立委。\"}"||JSON.stringify(q.legal)!=="{\"url\":\"https://www.president.gov.tw/Page/294/36980\",\"bytes\":57306,\"sha256\":\"55026f72ef3223a411531849c362995161bcab4a4ab2b1580f742b77e1fa9299\",\"published\":\"1991-08-02\",\"observed\":\"第5447號公報，第31條候選人滿23歲；第67條及68-1條規定缺額達二分之一之補選（不以年齡單獨斷定任期）。\"}"||JSON.stringify(q.birth)!=="{\"url\":\"https://web.cec.gov.tw/api/file/72500233-eb30-47c6-a013-72cf3802b520.pdf\",\"bytes\":61960061,\"sha256\":\"22290956a88f166dbe15149cd7422d9eda279a4eddc2aa6fd2c31ce11bc11776\",\"page\":3,\"observed\":\"2005年任務型國代民進黨名單 #24 邱議瑩，60/06/01，女；1971-06-01。\"}"||JSON.stringify(q.records)!=="[{\"districtCode\":\"03|013|01\",\"number\":4,\"name\":\"邱議瑩\",\"gender\":\"女\",\"party\":\"民主進步黨\",\"votes\":38620,\"elected\":true,\"rawIncumbent\":false,\"priorEffectiveIncumbent\":null,\"nccuRaw\":\"N\",\"proposedIncumbent\":false,\"originalOccupation\":\"資訊管理業\",\"locator\":\"PDF p.1 屏東縣第一選區候選人 #4 職業欄\"}]"||d?.county!=='屏東縣'||c?.name!=='邱議瑩'||c.number!==4||c.gender!=='女'||c.votes!==38620||c.party!=='民主進步黨'||c.elected!==true||c.incumbent!==false||d.candidates.some(x=>x.votes>c.votes))throw Error('1996屏东县首次参选逐人裁定不符');
   out.set(k,{incumbent_source_variant:false,incumbent_verification:'first-candidacy-crosschecked',incumbent_source:q.participant.url,incumbent_evidence:'当届公报职业资讯管理业；本人回述首次屏东参选最高票与本区最高票相符、2002年专访及政大N交叉；1991年法定年龄旁证。',incumbent_evidence_path:incumbentEvidencePaths[8],incumbent_additional_source:q.earlyInterview.url});
  }
  if(proofs.length===10){
   const q=proofs[9],key='02|000|01:3',district=regional.districts.find(d=>d.code==='02|000|01');
   const c=district?.candidates.find(x=>x.number===3);
   if(district?.county!=='高雄市'||c?.name!=='李昆澤'||c.gender!=='男'||c.party!=='民主進步黨'||c.votes!==41501||
      c.elected!==true||c.incumbent!==false||q?.schemaVersion!==1||q.taskId!=='95071c69f6749ae75fde728a'||q.relatedConflictTaskId!=='14130cecac8d9396690fe631'||q.registration!=='sources/history-expansion/research/1996-assembly-kaohsiung-city-incumbency/candidate-evidence.json'||q?.office!==OFFICE||q.electionDate!==DATE||q.historicalCounty!==district.county||
      q.district!==district.code||q.number!==c.number||q.name!==c.name||q.votes!==c.votes||q.elected!==true||
      q.rawIncumbent!==false||q.priorEffectiveIncumbent!==null||q.proposedIncumbent!==false||q.nccu!=='N'||
      q.profile!=='https://www.ly.gov.tw/Pages/List.aspx?nodeid=46772'||q.terms!=='https://newtalk.tw/news/view/2019-09-01/292459'||q.interview!=='https://www.ly.gov.tw/EngPages/Detail.aspx?nodeid=12331&pid=156107'||
      JSON.stringify(q.officialBulletin)!=="{\"url\":\"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/09%E5%9C%8B%E5%A4%A7%E4%BB%A3%E8%A1%A8/085%E5%B9%B4/01%E5%8D%80%E5%9F%9F/06%E9%AB%98%E9%9B%84%E5%B8%82/01%E9%AB%98%E9%9B%84%E5%B8%82%E5%8C%97%E5%8D%80%E9%81%B8%E8%88%89%E5%9C%8B%E5%A4%A7%E4%BB%A3%E8%A1%A8.pdf\",\"sha256\":\"678276e49bacebe6984d9f0380ad78f87786b038a299e3bd1827d89b81b21f39\"}"||JSON.stringify(q.nccuSource)!=="{\"url\":\"https://vote.nccu.edu.tw/cec/vote3.asp?pass1=K9AA%3EI8888888888iii%28%28\",\"sha256\":\"58ee5dbe1b82cc6498cf5f51d1153f83320ac144c17dd5af8fe6176b14ee2fc1\"}"||
      out.has(key)||incumbentAdjudications(regional,proofs).has(key))throw Error('1996原高雄市单届任职证据不符');
   out.set(key,{incumbent_source_variant:false,incumbent_verification:'single-term-crosschecked',incumbent_source:q.profile,
    incumbent_additional_source:q.terms,incumbent_evidence:'公开履历列第三届，独立报道确认仅任一届，与政大逐人记录一致。',incumbent_evidence_path:incumbentEvidencePaths[9]});
  }
  return out;
 }
 // Preserve registration bulletin fields separately from the result party.
 function bulletinIdentityReview(regional,proofs){
  if(!proofs)return new Map();
  if(![2,3,4,5,6,7,8,9,10].includes(proofs.length))throw Error('1996公报名录批次错误');
  const result=new Map(),expected=['彰化縣','臺南市','臺南縣'];
  for(const [i,p] of proofs.slice(0,2).entries()){
   if(p.year!==YEAR||p.polling_date!==DATE||p.candidates?.length!==[25,33][i])throw Error('1996公报名录范围错误');
   for(const x of p.candidates){
    const key=x.district_code+':'+x.number,d=regional.districts.find(d=>d.code===x.district_code),r=d?.candidates.find(c=>c.number===x.number),src=p.sources[x.bulletin_source_key],printed=x.bulletin_name_raw||x.name,canonical=x.existing_name||x.name,party=x.bulletin_party_raw??null,variant=printed!==canonical;
    if(!r||result.has(key)||!expected.includes(d.county)||d.county!==(x.county||p.county)||r.name!==canonical||r.gender!==x.gender||r.elected!==x.existing_elected||r.incumbent!==x.existing_incumbent||x.bulletin_pdf_page!==1||!src?.url?.startsWith('https://bulletin.cec.gov.tw/')||!/^[a-f0-9]{64}$/.test(src.sha256)||variant&&!(key==='03|021|02:5'&&printed==='李金憶'&&canonical==='李金億')||party!==null&&party!==r.party||party===null&&r.party!=='無')throw Error('1996公报逐人对应失败：'+key);
    const nccuParty=x.nccu_party_raw,nccuConflict=nccuParty!==r.party&&!(r.party==='無'&&nccuParty==='無黨籍及未經政黨推薦');
    if(nccuConflict&&!(key==='03|011|01:2'&&r.name==='徐志仁'&&r.party==='新黨'&&nccuParty==='民主進步黨'))throw Error('1996推荐来源新增异文：'+key);
    result.set(key,{bulletin_name:printed,bulletin_gender:x.gender,bulletin_party:party,bulletin_name_variant:variant,bulletin_source:src.url,bulletin_evidence_path:incumbentEvidencePaths[i],nccu_party_variant:nccuConflict?nccuParty:null,bulletin_recommendation_verified:party!==null&&!variant&&!nccuConflict});
   }
  }
  if(result.size!==58||[...result.values()].filter(x=>x.bulletin_name_variant).length!==1||[...result.values()].filter(x=>x.nccu_party_variant).length!==1||[...result.values()].filter(x=>x.bulletin_party===null).length!==8)throw Error('1996公报名录统计不符');
  return result;
 }
 // Keep the original mirror flags unchanged. Individual adjudications are keyed by
 // legal district and ballot number; equal aggregate counts do not prove identity.
 const taipeiReviewPath='sources/history-expansion/research/1996-assembly-taipei-city-incumbency/evidence.json';
 function taipeiIncumbencyReview(regional){
  const p=regional.taipeiIncumbencyReview,out=new Map();if(!p)return out;
  const expected=new Map([['01|000|01:3','蔡重吉'],['01|000|01:5','曾憲棨'],['01|000|03:2','吳茂雄']]);
  if(p.office!==OFFICE||p.year!==YEAR||p.polling_date!==DATE||p.county!=='臺北市'||p.records?.length!==10||regional.districts.filter(d=>d.county==='臺北市').flatMap(d=>d.candidates).length!==50)throw Error('台北市现任核验范围错误');
  let corrected=0,negative=0,pending=0,corroborated=0;
  for(const x of p.records){
   const key=x.district_code+':'+x.ballot_number,d=regional.districts.find(d=>d.code===x.district_code),c=d?.candidates.find(c=>c.number===x.ballot_number),src=p.sources[x.source_keys.find(k=>k.startsWith('bulletin_'))],nc=p.sources.nccu;
   if(out.has(key)||d?.county!=='臺北市'||c?.name!==x.candidate_name||c.incumbent!==x.baseline_incumbent||!src?.url?.startsWith('https://bulletin.cec.gov.tw/')||!nc?.url?.startsWith('https://vote.nccu.edu.tw/')||![src.sha256,nc.sha256].every(h=>/^[a-f0-9]{64}$/.test(h))||!x.note)throw Error('台北市现任证据逐键不符：'+key);
   const meta={incumbent_source_variant:c.incumbent,incumbent_evidence_path:taipeiReviewPath,incumbent_nccu_source:nc.url,incumbent_nccu_variant:x.nccu_incumbent_raw==='Y'};
   if(x.proposed_incumbent===true&&expected.get(key)===c.name&&c.incumbent===false&&x.nccu_incumbent_raw==='Y'&&['confirmed_current','corroborated_reelection'].includes(x.status)){
    corrected++;out.set(key,{value:true,meta:{...meta,incumbent_verification:x.status==='confirmed_current'?'original-bulletin-adjudicated':'reelection-crosschecked',incumbent_source:src.url,incumbent_evidence:x.note,incumbent_additional_source:nc.url}});
    }else if(key==='01|000|03:5'&&c.name==='莊勝榮'&&x.status==='confirmed_nonincumbent'&&x.proposed_incumbent===false&&c.incumbent===true&&x.nccu_incumbent_raw==='N'&&x.followup_evidence_path==='sources/history-expansion/research/1996-assembly-taipei-city-incumbency/followup-20261208.json'&&p.sources.official_resume?.url==='https://www.president.gov.tw/File/Doc/73444547-a5d9-4c9f-8f9b-ff8f1071c1e4'&&p.sources.official_autobiography?.url==='https://www.president.gov.tw/File/Doc/0523c30d-1ac1-4763-99cb-e67e30820425'){
    negative++;out.set(key,{value:false,meta:{...meta,incumbent_evidence_path:x.followup_evidence_path,incumbent_verification:'official-term-crosschecked',incumbent_source:p.sources.official_resume.url,incumbent_evidence:x.note,incumbent_additional_source:p.sources.official_autobiography.url}});
   }else if(x.status==='unresolved'&&x.proposed_incumbent===null&&c.incumbent===true&&x.nccu_incumbent_raw==='N'){
    pending++;out.set(key,{value:null,meta:{...meta,incumbent_verification:'source-conflict'}});
   }else if(x.status==='existing_corroborated'&&c.name==='劉正文'&&c.incumbent===true&&x.nccu_incumbent_raw==='Y'){corroborated++;out.set(key,{value:true,meta:{...meta,incumbent_verification:'corroborated-existing',incumbent_source:src.url}});}
   else throw Error('台北市现任裁定不符：'+key);
  }
  if(corrected!==3||negative!==1||pending!==5||corroborated!==1)throw Error('台北市现任裁定人数不符');return out;
 }
 const listRetrospectivePath='sources/history-expansion/research/1996-assembly-initial-results-cec-retrospective/evidence.json';
 function retrospectiveListReview(lists){
  const p=lists.retrospectiveEvidence;if(!p)return null;
  if(p.date!==DATE||p.office!==OFFICE||p.groups?.length!==4||new Set(p.groups.map(g=>g.ballot+'|'+g.party)).size!==4||Object.values(p.sources).some(s=>!s.url.startsWith('https://web.cec.gov.tw/')||!/^[a-f0-9]{64}$/.test(s.sha256)))throw Error('1996名单会议回述范围错误');
  let named=0,seats=0;for(const g of p.groups){const a=lists.groups.find(a=>a.party===g.party&&a.ballot===g.ballot),names=[...g.winners_named,...g.women_named];if(!a||a.seats!==g.elected||a.candidates.length!==g.nominees||!unique(names)||names.some(name=>a.candidates.filter(c=>c.name===name&&c.elected===true).length!==1)||g.women_named.some(name=>a.candidates.find(c=>c.name===name)?.gender!=='女')||g.women_elected!==null&&a.candidates.filter(c=>c.elected&&c.gender==='女').length!==g.women_elected)throw Error('1996名单回述逐名对账失败');named+=names.length;seats+=g.elected;}
  const x=p.initial_outcome_and_litigation,c=lists.groups.find(g=>g.ballot===x.ballot&&g.party===x.party)?.candidates.find(c=>c.rank===x.rank);
  if(named!==16||seats!==83||c?.name!=='王智'||c.elected!==true||x.initial_elected!==true||x.final_amended_elected!==null)throw Error('1996名单初始当选回述不符');return {groups:p.groups.length,seats,named:named+1,path:listRetrospectivePath,proof:p};
 }
 function workspaceSnapshot(b,normalize=x=>x){
  requireValid(b);const adjudications=incumbentAdjudications(b.regional,b.incumbentEvidence),nonIncumbents=nonIncumbentAdjudications(b.regional,b.incumbentEvidence),taipei=taipeiIncumbencyReview(b.regional),retrospective=retrospectiveListReview(b.lists),bulletins=bulletinIdentityReview(b.regional,b.incumbentEvidence),n=x=>normalize(String(x??'')),party=x=>x==='無'?'无党籍':n(x),elections=[],contests=[],candidacies=[],rows=[],townProfiles=[];
  for(const electorate of ['regional','plains','mountain'])elections.push({election_id:id(electorate),office:OFFICE,year:YEAR,electorate,election_date:DATE,election_name:'“国大代表”选举',coverage:electorate==='regional'?'core':'partial',source_name:'中选会原始资料镜像；政大直接原表待核'});
  const direct=[...b.regional.districts.map(d=>({...d,electorate:'regional'})),...b.minority.ballots.map(x=>({...x.stats,code:x.ballot,county:'',district:x.ballot==='plains'?'平地少数民族':'山地少数民族',electorate:x.ballot,candidates:x.candidates,towns:[]}))];
  for(const d of direct){
   const contest_id=id(d.electorate,d.code),county=n(d.county),district=n(d.district);
   contests.push({contest_id,election_id:id(d.electorate),county_id:county?'historical:1996:'+county:null,county_name:county,district_name:district,electorate:d.electorate,seats:d.seats,election_date:DATE,...stat(d),source_code:d.code,geography_status:d.electorate==='regional'?'historical-town-affiliation-approximate':'unverified'});
   const lookup=new Map();
   for(const c of d.candidates){
    const candidacy_id=contest_id+':'+c.number,corrected=d.code==='03|002|01'&&c.number===1,mountainCorrected=d.electorate==='mountain'&&c.number===b.minority.genderAdjudication.number,gender=corrected?'男':mountainCorrected?b.minority.genderAdjudication.after:c.gender,conflict=incumbentConflict(d),proof=adjudications.get(d.code+':'+c.number),cityReview=taipei.get(d.code+':'+c.number),negativeProof=nonIncumbents.get(d.code+':'+c.number),incumbent=cityReview?cityReview.value:negativeProof?false:proof?true:conflict?null:c.incumbent,incumbentMeta=cityReview?.meta||negativeProof||proof|| (conflict?{incumbent_source_variant:c.incumbent,incumbent_verification:'source-conflict'}:{}),bulletinMeta=bulletins.get(d.code+':'+c.number)||{};
    candidacies.push({candidacy_id,contest_id,candidate_name:c.name,candidate_name_official:c.name,party_name:party(c.party),party_name_official:c.party,ballot_number:String(c.number),votes:c.votes,vote_share:c.votes/d.valid_votes*100,elected_official:c.elected,official_marker:c.official_marker,gender,incumbent_at_election:incumbent,...incumbentMeta,...bulletinMeta,...(corrected?{gender_source_variant:c.gender,gender_source:b.yilan.audit1996.differences[0].appliedSource}:mountainCorrected?{gender_source_variant:c.gender,gender_source:b.minority.genderAdjudication.source,gender_verification:'original-bulletin-adjudicated'}:{})});
    const row={type:OFFICE,electorate:d.electorate,county,district,number:String(c.number),name:c.name,party:party(c.party),gender,incumbent,...incumbentMeta,...bulletinMeta,elected:c.elected,candidacy_id,contest_id,...(mountainCorrected?{gender_source_variant:c.gender,gender_source:b.minority.genderAdjudication.source}:{})};lookup.set(c.number,row);rows.push({...row,level:'district',town:'',votes:c.votes});
   }
   for(const t of d.towns){
    const town=n(townName(t));townProfiles.push({office:OFFICE,year:YEAR,electorate:d.electorate,county,district,town,contest_id,source_code:t.code,source_town_name:t.town,...stat(t)});
    for(const c of d.candidates){const v=t.votes.find(v=>v.number===c.number);rows.push({...lookup.get(c.number),level:'town',town,votes:v?.votes??0,...(!v?{vote_provenance:'zero-confirmed-by-town-and-candidate-rollup',source_cell:'omitted'}:{})});}
   }
  }
  return {schemaVersion:2,year:YEAR,office:OFFICE,elections,contests,candidacies,rows,townProfiles,listGroups:clone(b.lists.groups),listEvidence:{...clone(b.evidence),...(retrospective?{retrospective:clone(retrospective.proof)}:{})},regionalNational:{...b.regional.national},geography:{boundaryBasis:'historical-town-affiliation/current-map-geometry',tainanSource,townAliases:Object.entries(aliases).map(([code,town])=>({code,source:sourceAliases[code],town})),tainanUnresolved:['中区','西区'],note:'旧中区和西区分属不同法定选区，合并后的中西区不着色、不分配席次；原始票表分别保留。'},sourceStatus:'partial_verified',notes:['区域票、少数民族票及旧制名单分开；不分区与侨选无个人独立名单票。','山地第5号冯宝成性别据当届公报及政大裁定为男，旧镜像女值保留；现任冲突按逐人证据裁定 '+adjudications.size+' 人；台北市另据逐人证据裁定 '+[...taipei.values()].filter(x=>x.value===true&&x.meta.incumbent_source_variant===false).length+' 人，六项反向冲突保留待核；旧制名单最终当选公告待核。']};
 }
 function geometry(s,map,normalize=x=>x,mergePaths=a=>a.join(' '),shared=root.HistoryPresidential){
  if(!shared?.geometry||s?.office!==OFFICE||s.year!==YEAR||s.contests.filter(c=>c.electorate==='regional').length!==56)throw Error('1996代表地图适配尚未准备好');
  const n=x=>normalize(String(x??'')),key=(c,t)=>JSON.stringify([n(c),n(t)]),region=s.contests.filter(c=>c.electorate==='regional'),ps=s.townProfiles;
  const countyNames=[...new Set(region.map(c=>n(c.county_name)))];
  const g=shared.geometry({year:YEAR,contests:countyNames.map(county_name=>({county_name})),rows:ps.map(p=>({level:'town',county:n(p.county),town:n(p.town)}))},map,normalize,mergePaths);
  if(g.counties.length!==25||g.towns.length!==368||g.missing.length||g.merges.length!==1||!unique(g.towns.map(t=>t.sourceId)))throw Error('1996区域代表历史地图范围不完整');
  const lookup=new Map(ps.map(p=>[key(p.county,p.town),p]));if(lookup.size!==369)throw Error('1996原始乡镇统计重复');
  const tag=f=>({...f,id:String(f.id).replace(/^president:/,OFFICE+':'),historicalOffice:OFFICE,electorate:'regional'}),towns=[],unresolved=[];
  for(const f of g.towns){
   if(n(f.county)==='台南市'&&n(f.name)==='中区、西区（合并）'){
    const origins=['中区','西区'].map(t=>lookup.get(key(f.county,t)));
    if(origins.some(p=>!p)||origins[0].contest_id===origins[1].contest_id)throw Error('旧台南市跨选区图形归属错误');
    unresolved.push({...tag(f),unresolvedHistorical:true,contestId:null,sourceContestIds:origins.map(p=>p.contest_id),sourceTowns:origins.map(p=>p.town),historicalBoundaryNote:'两旧区分属不同选区，合并图形仅作位置示意，不显示候选人或席次。'});continue;
   }
   const p=lookup.get(key(f.county,f.name));if(!p)throw Error('1996乡镇无原始选区归属：'+f.county+f.name);towns.push({...tag(f),contestId:p.contest_id});
  }
  if(towns.length!==367||unresolved.length!==1)throw Error('1996可着色乡镇范围错误');
  const districts=region.map(c=>{const members=towns.filter(t=>t.contestId===c.contest_id);if(!members.length)throw Error('1996选区无可靠图形：'+c.district_name);const box=[Math.min(...members.map(t=>t.box[0])),Math.min(...members.map(t=>t.box[1])),Math.max(...members.map(t=>t.box[2])),Math.max(...members.map(t=>t.box[3]))],partial=unresolved.some(t=>t.sourceContestIds.includes(c.contest_id));
   return {id:c.contest_id,contestId:c.contest_id,county:n(c.county_name),name:n(c.district_name),districtName:n(c.district_name),d:mergePaths(members.map(t=>t.d)),box,center:[(box[0]+box[2])/2,(box[1]+box[3])/2],electorate:'regional',historical:true,historicalOffice:OFFICE,historicalYear:YEAR,fillRule:'nonzero',partialHistoricalBoundary:partial,historicalBoundaryNote:partial?'原台南市中区或西区旧界未取得，合并轮廓不计入本选区填色。':'按当届乡镇归属和现行轮廓近似展示。'};});
  return {...g,counties:g.counties.map(tag),towns,districts,unresolved,originalTownCount:369};
 }
 function townResult(s,county,town,normalize=x=>x){const p=s.townProfiles.find(p=>normalize(p.county)===normalize(county)&&normalize(p.town)===normalize(town));if(!p)return null;const c=s.contests.find(c=>c.contest_id===p.contest_id),rs=s.rows.filter(r=>r.contest_id===p.contest_id&&r.level==='town'&&r.town===p.town);if(!c||sum(rs,r=>r.votes)!==p.valid_votes)throw Error('1996乡镇票不完整');return {county:p.county,town:p.town,contestId:c.contest_id,statistics:stat(p),legalSeats:c.seats,localSeatAllocation:null,seatScope:'contest',candidates:rs.map(r=>({...r,share:p.valid_votes?r.votes/p.valid_votes*100:0})).sort((a,b)=>b.votes-a.votes||Number(a.number)-Number(b.number))};}
 let pending=null;
 async function load(fetcher=root.fetch){if(!pending)pending=Promise.all([...names.map(name=>'sources/history-expansion/'+name+'.json'),...incumbentEvidencePaths].map(async path=>{const r=await fetcher(path,{cache:'default'});if(!r.ok)throw Error('1996代表档案 HTTP '+r.status);return r.json();})).then(([regional,minority,lists,yilan,evidence,...incumbentEvidence])=>{const b={regional,minority,lists,yilan,evidence,incumbentEvidence};requireValid(b);incumbentAdjudications(regional,incumbentEvidence);nonIncumbentAdjudications(regional,incumbentEvidence);bulletinIdentityReview(regional,incumbentEvidence);taipeiIncumbencyReview(regional);retrospectiveListReview(lists);return b;}).catch(e=>{pending=null;throw e;});return pending;}
 function choices(s,county='',normalize=x=>x,scope='town'){
  const cs=s.contests.filter(c=>c.electorate==='regional'),counties=[...new Set(cs.map(c=>normalize(c.county_name)))];
  const areas=scope==='district'?cs.filter(c=>normalize(c.county_name)===county).map(c=>({value:c.contest_id,label:normalize(c.district_name)})):s.townProfiles.filter(p=>normalize(p.county)===county).map(p=>({value:normalize(p.town),label:normalize(p.town)}));
  return {counties,areas};
 }
 function workspaceResult(indexed,selection={},normalize=x=>x,core=root.HistoryCore){
  const s=indexed?.snapshot;if(!s||s.year!==1996||s.office!==OFFICE||!core)return null;
  const scope=selection.scope||'all',county=selection.county||'',area=selection.area||'',cs=s.contests.filter(c=>c.electorate==='regional'&&normalize(c.county_name)===county);
  if(!['all','county','district','town'].includes(scope))return null;
  const p=scope==='town'?s.townProfiles.find(p=>normalize(p.county)===county&&normalize(p.town)===area):null;
  const c=scope==='district'?cs.find(c=>c.contest_id===area||normalize(c.district_name)===area):p?cs.find(c=>c.contest_id===p.contest_id):null;
  if(scope!=='all'&&!cs.length||scope==='town'&&!p||scope==='district'&&!c)return null;
  const query={year:1996,office:OFFICE,electorate:'regional',...(scope!=='all'?{countyId:cs[0].county_id}:{}),...(c?{contestId:c.contest_id}:{})},result=core.filter(indexed,query),base=core.overview(result),incumbentPending=result.candidacies.some(c=>c.incumbent_at_election===null),incumbency=incumbentPending?{incumbentCount:null}:{};
  if(!p)return {result,overview:{...base,...incumbency,peopleNote:'仅区域代表；少数民族和旧制名单另列。'+(incumbentPending?'现任字段存在来源冲突，不提供完整现任人数。':'')},scope,county,area};
  const group={electorate:'regional',registeredVoters:p.registered_voters,ballotsCast:p.ballots_cast,validVotes:p.valid_votes,invalidVotes:p.invalid_votes,turnout:p.registered_voters?p.ballots_cast/p.registered_voters*100:null};
  return {result,overview:{...base,...incumbency,...group,turnoutGroups:[group],hidePeopleMetrics:true,peopleComparison:false,peopleNote:'候选人与当选席次属于原法定选区；乡镇只统计当地票。'+(incumbentPending?'现任字段存在来源冲突。':'')},scope,county,area};
 }
 function exportSelection(s,selection={},normalize=x=>x){
  const scope=selection.scope||'',county=scope==='all'?'':selection.county||'',area=selection.area||selection.townFocus||'',focus=selection.focus||'',level=scope==='town'||!scope&&selection.level==='town'?'town':'district';
  const cs=s.contests.filter(c=>c.electorate==='regional'&&(!county||normalize(c.county_name)===county)),contest=scope==='district'?cs.find(c=>c.contest_id===area||normalize(c.district_name)===area):null;
  if(scope==='district'&&!contest||scope==='town'&&(!county||!area))return '';
  const rows=s.rows.filter(r=>r.electorate==='regional'&&r.level===level&&(!county||normalize(r.county)===county)&&(!contest||r.contest_id===contest.contest_id)&&(!area||level!=='town'||normalize(r.town)===area)&&(!focus||scope||normalize(r.district)===focus.replace(/^district:regional\\|/,'')));
  const key=r=>r.contest_id+'|'+r.town,totals=new Map();for(const r of rows)totals.set(key(r),(totals.get(key(r))||0)+r.votes);
  const q=v=>{let text=String(v??'');if(/^[=+@\\t\\r-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';},out=[['年份','选举类别','县市','法定选区','乡镇市区','号次','候选人','性别','选举时现任','政党','得票数','得票率','所属法定选区当选','来源备注']];
  for(const r of [...rows].sort((a,b)=>key(a).localeCompare(key(b),'zh',{numeric:true})||b.votes-a.votes||Number(a.number)-Number(b.number)))out.push([1996,'区域国大代表',normalize(r.county),normalize(r.district),normalize(r.town),r.number,String(r.name).split('乾').map(normalize).join('乾'),r.gender,r.incumbent===null?'待核':r.incumbent?'现任':'',normalize(r.party),r.votes,(100*r.votes/totals.get(key(r))).toFixed(4)+'%',r.elected?'是':'',[r.source_cell==='omitted'?'原格省略；双向对账确认为0':'',r.incumbent_verification==='source-conflict'?'现任来源冲突；原始标记 '+(r.incumbent_source_variant?'是':'否'):r.incumbent_evidence?'现任已逐人裁定；原始标记否；'+r.incumbent_evidence+'；'+r.incumbent_source+(r.incumbent_additional_source?'；'+r.incumbent_additional_source:''):'',r.bulletin_source?'公报姓名 '+r.bulletin_name+'；公报性别 '+r.bulletin_gender+'；公报推荐 '+(r.bulletin_party??'原印空白')+(r.bulletin_name_variant?'；姓名异文待核':'')+(r.nccu_party_variant?'；政大推荐异文 '+r.nccu_party_variant:'')+'；'+r.bulletin_source:''].filter(Boolean).join('；')]);
  return '\uFEFF'+out.map(r=>r.map(q).join(',')).join('\r\n');
 }
 function regionalPrecinctDownload({year,office,ballot,county,scope}={}){
  if(year!==YEAR||office!==OFFICE||ballot!=='regional'||county!=='连江县'||scope!=='county')return null;
  return {count:7,path:'assets/historical-election-returns/1996-lienchiang-national-assembly-regional.json',label:'下载连江县逐所原表数据（JSON）'};
 }
 return {OFFICE,YEAR,regionalPrecinctDownload,validate,incumbentAdjudications,nonIncumbentAdjudications,taipeiIncumbencyReview,retrospectiveListReview,bulletinIdentityReview,incumbentEvidencePaths,workspaceSnapshot,geometry,townResult,choices,workspaceResult,exportSelection,load,clearPending:()=>{pending=null}};
}
 const api=createAPI(root);if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryAssembly1996=api;
})(typeof globalThis!=='undefined'?globalThis:this);
