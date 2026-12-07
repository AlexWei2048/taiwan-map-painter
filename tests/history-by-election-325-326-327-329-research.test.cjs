'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),manifest=require('../assets/history-by-elections.json'),proof=require('../reports/research-handoffs/20261207-byelection-325-326-327-329-acceptance.json');
function verify(pack,manifest,read){
 const fail=(a,m)=>{if(!a)throw Error(pack.pr+" "+m)},sum=a=>a.reduce((n,x)=>n+x,0),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sort=a=>[...a].sort(),data=read(pack.path),dir=pack.path.slice(0,pack.path.lastIndexOf("/")+1),out=[];
 const get=id=>manifest.contests.find(c=>c.id===id),winner=(id,w)=>{const c=get(id),a=c?.candidates.find(x=>x.elected);fail(c?.seats===1&&a&&c.candidates.filter(x=>x.elected).length===1&&a.name===w.name&&a.gender===w.gender&&a.party===(w.recommendation??w.party)&&a.votes===w.votes,"winner "+id)};
 for(const q of Object.values(data.contests)){
  const id=q.contest_id,c=get(id),n=q.candidate_order.length,sc=q.columns?.stations??q.station_columns,vc=q.columns?.villages??q.village_columns,fields=[...Array.from({length:n},(_,i)=>"candidate_"+(i+1)),"valid","invalid","ballots","issued_not_cast","issued","unused","electorate"];
  const s=(q.station_files??[q.station_file]).flatMap(f=>read(dir+f)),v=read(dir+q.village_file),by=new Map(),seen=new Set(),towns=new Map(),tot=Array(fields.length).fill(0),at=(row,col,k)=>row[col.indexOf(k)],vals=(row,col)=>fields.map(k=>at(row,col,k)),add=(a,b)=>b.forEach((x,i)=>a[i]+=x);
  fail(c&&s.length===q.station_count&&v.length===q.village_rows&&same(c.candidates.slice().sort((a,b)=>a.number-b.number).map(x=>x.name),q.candidate_order),id+" count/order");
  let male=0,female=0;
  for(const row of s){const k=at(row,sc,"station"),t=at(row,sc,"town"),a=vals(row,sc),pct=at(row,sc,sc.includes("source_turnout_pct")?"source_turnout_pct":"turnout_pct_as_published");
   fail(!by.has(k)&&a.every(x=>Number.isSafeInteger(x)&&x>=0)&&sum(a.slice(0,n))===a[n]&&a[n]+a[n+1]===a[n+2]&&a[n+2]+a[n+3]===a[n+4]&&a[n+4]+a[n+5]===a[n+6],id+" station "+k);
   fail(Math.abs(100*a[n+2]/a[n+6]-parseFloat(pct))<=0.00501,id+" rate "+k);
   if(sc.includes("registered_male")){const m=at(row,sc,"registered_male"),f=at(row,sc,"registered_female");fail(Number.isSafeInteger(m)&&Number.isSafeInteger(f)&&m>=0&&f>=0&&m+f===a[n+6],id+" sex register "+k);male+=m;female+=f}
   by.set(k,row);add(tot,a);if(!towns.has(t))towns.set(t,Array(fields.length).fill(0));add(towns.get(t),a);
  }
  for(const row of v){const t=at(row,vc,"town"),a=Array(fields.length).fill(0);for(const k of at(row,vc,"station_ids")){const z=by.get(k);fail(z&&!seen.has(k)&&at(z,sc,"town")===t,id+" village station "+k);seen.add(k);add(a,vals(z,sc))}fail(same(a,vals(row,vc)),id+" village sum "+t)}
  fail(seen.size===s.length&&same(sort(towns.keys()),sort(Object.keys(q.totals).filter(t=>t!=="總計"))),id+" town coverage");
  fail(same(sort(c.town_results.map(t=>t.name)),sort(towns.keys())),id+" main town coverage");
  let core=0;for(const [t,raw] of Object.entries(q.totals)){const a=t==="總計"?tot:towns.get(t),z=t==="總計"?c:c.town_results.find(x=>x.name===t);fail(z&&same(a,fields.map(k=>raw[k])),id+" original totals "+t);const cs=z.candidates.slice().sort((a,b)=>a.number-b.number);fail(same(cs.map(x=>x.number),Array.from({length:n},(_,i)=>i+1))&&same(cs.map(x=>x.name),q.candidate_order)&&same(cs.map(x=>x.votes),a.slice(0,n)),id+" current votes "+t);fail(same(["valid","invalid","ballots","electorate"].map(k=>z.turnout[k]),[a[n],a[n+1],a[n+2],a[n+6]]),id+" current turnout "+t);core+=n+4}
  if(q.scope_notice){fail(q.scope_notice.seats===c.seats&&same(sort(q.scope_notice.towns_as_printed),sort(towns.keys())),id+" scope");winner(id,q.winner_notice)}
  if(q.official_notices?.scope){const z=q.official_notices.scope,part=z.subdistricts.partial;fail(z.seats===c.seats&&same(sort([...z.subdistricts.full,...Object.keys(part)]),sort(towns.keys())),id+" scope");for(const [t,vs] of Object.entries(part)){const label=sc.includes("village_source_label")?"village_source_label":"village_as_published";fail(same(sort(new Set(s.filter(x=>at(x,sc,"town")===t).map(x=>at(x,sc,label)))),sort(vs)),id+" partial scope")};winner(id,q.official_notices.winner)}
  if(sc.includes("registered_male"))fail(same([male+female,male,female],data.kinmen_registration.registered_total_male_female),id+" register sum");
  out.push({id,stations:s.length,villages:v.length,core,male,female,issuedNotCast:tot[n+3]});
 }
 if(data.official_notices){for(const w of data.official_notices.winners.records)winner(w.contest_id,w);const p=data.official_notices.pingtung_registration_only,c=get(p.contest_id),rows=p.records;fail(rows.length===18&&p.not_turnout===true,"Pingtung registration");for(const r of rows){const z=r.area==="總計"?c:c.town_results.find(x=>x.name===r.area);fail(z&&r.male+r.female===r.total&&r.total===z.turnout.electorate,"Pingtung registration "+r.area)}for(const k of ["male","female","total"])fail(sum(rows.slice(0,-1).map(x=>x[k]))===rows.at(-1)[k],"Pingtung total "+k)}
 return out;
}
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('four research packages reconcile all 2655 precincts to current formal manifest',()=>{const result=proof.packs.map(p=>({pr:p.pr,results:verify(p,manifest,read)}));assert.deepEqual(result,proof.summaries);const a=result.flatMap(x=>x.results);assert.equal(a.length,12);for(const [key,n] of [['stations',2655],['villages',1503],['core',815]])assert.equal(a.reduce((s,x)=>s+x[key],0),n);const broken=structuredClone(manifest);broken.contests.find(c=>c.id===a[0].id).candidates[0].votes++;assert.throws(()=>verify(proof.packs[0],broken,read));});
