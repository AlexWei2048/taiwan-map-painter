'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const snapshot=require('../assets/history-local-1994.json');
function render(county=''){
 const elements=new Map();
 function element(){return {children:[],textContent:'',append(...children){this.children.push(...children)},after(child){elements.set(child.id,child)},replaceChildren(){this.children=[]},createTHead(){const e=element();this.append(e);return e},createTBody(){const e=element();this.append(e);return e},insertRow(){const e=element();this.append(e);return e},insertCell(){const e=element();this.append(e);return e}}}
 elements.set('historyBoundaryNote',element());
 const code=fs.readFileSync(require.resolve('../history-2022.js'),'utf8');
 const start=code.indexOf(' function renderPartialTownshipReturns(){'),end=code.indexOf(' // Reuse option DOM nodes',start);
 const ctx={snapshotData:snapshot,county,norm:x=>x,normCandidate:x=>x,partialTownship:()=>true,el:id=>elements.get(id),document:{createElement:element}};
 vm.runInNewContext(code.slice(start,end)+'\nrenderPartialTownshipReturns();',ctx);
 const text=e=>typeof e==='string'?e:[e.textContent,...e.children.map(text)].join('\n');
 return text(elements.get('historyPartialTownshipReturns'));
}
test('1994 supplement renders every archive variant and labels unverified leads honestly',()=>{
 const text=render();
 assert.match(text,/待核名单线索，尚未确认为当届当选人/);
 assert.match(text,/黃國光/);
 for(const value of ['麥寮鄉','太麻里鄉','金峰鄉','21,012','6,679','1,383'])assert.ok(text.includes(value),value);
});
test('county filtering keeps turnout profiles and winner votes in their own county',()=>{
 const text=render('臺東縣');assert.match(text,/蘇忠春 · 1,383票/);assert.match(text,/太麻里鄉/);assert.doesNotMatch(text,/麥寮鄉|黃國光/);
});

test('supplement-only Taichung county shows the new candidates without another county archive',()=>{
 const text=render('臺中縣');
 for(const name of ['余振瑩','洪皇琳','謝扶憲'])assert.ok(text.includes(name),name);
 assert.doesNotMatch(text,/麥寮鄉|太麻里鄉|黃國光/);
});
test('1994 Qigu official township profile displays four stats while winner-only record remains separate',()=>{
 const text=render('臺南縣');
 for(const v of ['七股鄉','陳啟明','19,927','16,494','16,271','223'])assert.ok(text.includes(v),v);
 const source=require('../sources/history-1994-township.json'),queue=require('../reports/1994-township-backfill-queue.json');
 assert.deepEqual(source.partial_counties,snapshot.partialTownshipReturns);
 const t=queue.tasks.find(x=>x.county==='臺南縣'&&x.town==='七股鄉');
 const records=t.partial_archive_indices.map(i=>source.partial_counties[i]);
 const profile=records.flatMap(x=>x.profiles||[]).find(x=>x.town==='七股鄉');
 assert.deepEqual([profile.registered_voters,profile.ballots_cast,profile.valid_votes,profile.invalid_votes],[19927,16494,16271,223]);
 assert.equal(profile.valid_votes+profile.invalid_votes,profile.ballots_cast);
 assert.equal(profile.male_candidates,3);
 const winner=records.flatMap(x=>x.winners||[]).find(x=>x.town==='七股鄉');
 assert.equal(winner.votes,null);
 assert.equal(winner.ballot_number,null);
 assert.equal(winner.party_recommendation,null);
 assert.equal(t.status,'missing_complete_candidate_returns');
 assert.ok(t.known.includes('complete_turnout_profile'));
 assert.equal(queue.missing_complete_candidate_returns,214);
});
