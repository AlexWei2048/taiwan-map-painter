'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {items,tables,batches}=require('../assets/research-checks.json');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('Research entries retain review boundaries and keyed records',()=>{
 assert.equal(Object.keys(items).length,185);
 for(const [n,r]of Object.entries(items)){
  assert.match(r.h,/^[0-9a-f]{40}$/);assert.ok(r.count>0);
  assert.ok(['held','archive','linked','compared'].includes(r.kind));
  assert.equal(r.kind==='compared',!!(tables[n]||batches[n]));
  if(r.kind==='linked')assert.ok(r.evidence);
  for(const p of [r.file,r.source,r.proof,r.evidence,r.loader].filter(Boolean))assert.match(p,/^(?:sources\/|reports\/|assets\/|history-)[a-zA-Z0-9_.\/-]+$/);
 }
});
test('Reconcile each keyed vote and profile against the pinned production inputs',()=>{
 const ids=new Set(),data=new Map(),totals=new Map(),townVotes=new Map();
 for(const y of [1997,1998,2001,2002,2005]){
  const a=JSON.parse(read('assets/history-local-'+y+'.json'));
  for(const c of a.candidacies){
   const [office,county,,district]=c.contest_id.split(':');
   const k=[office,county,district,String(+c.ballot_number)].join('|');
   if(['宜兰县','嘉义县','屏东县'].includes(county)){assert(!data.has(k));data.set(k,c)}
  }
  for(const x of a.contests)totals.set([x.election_id,x.county_name,x.district_name].join('|'),x);
 }
 const cross=JSON.parse(read('sources/history-2005-indigenous-town-code-reconciliation.json')).contests.find(x=>x.contest_id==='2005-council:嘉义县:mountain:第7选举区').mappings;
 for(const y of [1998,2002,2005])for(const c of JSON.parse(read('assets/history-council-town-'+y+'.json')).contests){
  for(const r of c.rows){
   const m=c.contest_id==='2005-council:嘉义县:mountain:第7选举区'?cross.find(x=>x.original_town===r.town):null;
   for(const town of m?[m.town]:[r.town,r.town_official])townVotes.set(r.candidacy_id+'|'+town,{town:m?.town||r.town,votes:r.votes})
  }
 }
 let votes=0,stats=0;
 for(const [n,t] of Object.entries(tables)){
  const seen=new Set();
  for(const row of t.votes){
   const c=data.get(row.slice(0,4).join('|'));assert(c);
   const trow=row.length===8?townVotes.get(c.candidacy_id+'|'+row[4]):c;
   assert.deepEqual(row.slice(-3),[c.candidate_name_official,trow.votes,trow.votes]);
   const id=c.candidacy_id+'|'+(trow.town||'');assert(!seen.has(id));seen.add(id);ids.add(id);votes++;
  }
  for(const [place,...vals]of t.stats||[]){
   const row=t.votes[0];
   const d=n==='245'?cross.find(x=>x.town===place).profile:totals.get([row[0],row[1],place].join('|'));
   assert.deepEqual(vals,[d.registered_voters,d.ballots_cast,d.valid_votes,d.invalid_votes]);assert.equal(vals[1],vals[2]+vals[3]);stats+=4
  }
 }
 assert.deepEqual([votes,ids.size,stats],[2711,2609,304])
});

test('Expanded comparisons keep field boundaries, accounting and unique rows',()=>{
 const counts={得票:0,性别:0,席次:0,投票统计:0,选举人数:0,对应关系:0,当选记录:0};
 for(const [n,groups]of Object.entries(batches)){
  assert(!tables[n]);
  for(const g of groups){
   assert(g.files.length&&g.source&&g.rows.length);
   for(const file of [g.source,...g.files])assert.match(file,/^(?:sources|assets|reports)\/[A-Za-z0-9_./-]+$/);
   assert.equal(groups.filter(x=>x.title===g.title&&x.source===g.source).length,1);
   const seen=new Set();
   for(const [name,v,s]of g.rows){
    assert(!seen.has(name));seen.add(name);
    assert.equal(v.length,g.labels.length);counts[g.field]=(counts[g.field]||0)+v.length;
    if(s.length){
     assert.equal(s.length,4);assert.equal(s[1],s[2]+s[3]);assert(s[0]>=s[1]);
     counts.投票统计+=s.length;
    }
   }
  }
 }
 assert.deepEqual(counts,{得票:12954,性别:538,席次:1574,投票统计:6979,选举人数:339,对应关系:1258,当选记录:96,邻级资料:42,有效票:11,公告注记:10,现任身份:3,日期:2,投票率:1,投票人数:1,登记姓名:1,提名字段:474});
 assert.match(items[200].note,/1,106.*1,776/);assert.match(items[340].note,/25,352.*24,352/);
 assert.equal(batches[200].length,1);assert(batches[340][0].rows.every(x=>!x[2].length));
 const units=[329,330,332].flatMap(n=>batches[n]).flatMap(g=>g.rows);
 assert.equal(units.length,734);
 for(const [,votes,stats]of units)assert.equal(votes.reduce((s,v)=>s+v,0),stats[2]);
});
test('Research viewer supports a direct PR link, lazy tables, search and paging',async()=>{
 class Element{
  constructor(tag){this.tag=tag;this.children=[]}
  append(...xs){this.children.push(...xs)}
  replaceChildren(...xs){this.children=xs}
  setAttribute(k,v){this[k]=v}
  add(tag){const x=new Element(tag);this.append(x);return x}
  createTBody(){return this.add('tbody')}
  createTHead(){return this.add('thead')}
  insertRow(){return this.add('tr')}
  scrollIntoView(){}
 }
 const nodes={};
 const document={getElementById:id=>nodes[id]??=new Element('div'),createElement:tag=>new Element(tag)};
 await require('node:vm').runInNewContext(read('research-check.js'),{document,location:{search:'?pr=329'},URLSearchParams,fetch:async()=>({ok:true,json:async()=>({base:require('../assets/research-checks.json').base,items,tables,batches})})});
 assert.equal(nodes.total.textContent,'1 个 PR');
 const groups=nodes.list.children[0].children.filter(x=>x.tag==='details');
 assert.equal(groups.length,4);
 const table=groups[0].children[1].children[0];
 assert.equal(table.children.length,0);groups[0].open=true;groups[0].ontoggle();
 assert.equal(table.children[1].children.length,119);
 nodes.query.value='林口';nodes.query.oninput();
 assert(nodes.list.children.some(x=>x.children[0].textContent.includes('#340')));
 nodes.query.value='';nodes.query.oninput();nodes.next.onclick();assert.equal(nodes.page.textContent,'2 / 24');
});

test('Check both 2026 Miaoli returns by candidate ID, historic allocation and official number',()=>{
 for(const [office,source] of [['council','council-village-rollup.json'],['township','township-village-rollup.json']]){
  const data=JSON.parse(read('assets/village-elections/2026-'+office+'-regional/10005.json'));
  const keys=new Map(data.units.map(u=>[u.townOfficial+' · '+u.nameOfficial,u]));
  const candidates=new Map(data.candidates.map(x=>[x.number+' '+x.name,x.id]));
  const seen=new Set();
  for(const g of batches[746].filter(g=>g.source.endsWith('/'+source))){
   for(const [name,v,s] of g.rows){
    assert(!seen.has(name));seen.add(name);
    const target=keys.get(name),stats=target.statistics,votes=new Map(target.votes);
    assert.deepEqual(s,[stats.registered_voters,stats.ballots_cast,stats.valid_votes,stats.invalid_votes]);
    assert.deepEqual(v,g.labels.map(label=>votes.get(candidates.get(label))));
    assert.equal(v.reduce((a,b)=>a+b,0),s[2]);
   }
  }
  assert.equal(seen.size,277);
 }
});
test('Mappings are limited to mayoral precinct IDs and reference geography',()=>{
 for(const [n,code,size,stations]of [[701,'10009',392,638],[702,'10014',139,236]]){
  const units=JSON.parse(read('assets/village-elections/2026-mayor-regional/'+code+'.json')).units;
  const keyed=new Map(units.map(x=>[x.townOfficial+' · '+x.nameOfficial,x.stationIds.slice().sort().join('、')]));
  const refs=batches[n][0].rows;
  assert.equal(refs.length,size);
  for(const [k,ids]of refs)assert.equal(ids[0],keyed.get(k));
  assert.equal(new Set(refs.flatMap(x=>x[1][0].split('、'))).size,stations);
 }
 assert.match(items[755].note,/参考图/);
 assert.equal(batches[183].find(t=>t.field==='当选记录').rows.length,79);
 assert.equal(batches[708].flatMap(t=>t.rows).length,80);
 assert.equal(batches[583][0].rows.length,29);
});

test('Separate re-read variants, published results, legal reviews and allocation limits',()=>{
 const pending=Object.keys(items).filter(n=>items[n].kind==='held');
 assert.deepEqual(pending,['108','299','547','548','550']);
 for(const n of pending)assert(items[n].references[0].rows.length);
 const noms=[165,166].flatMap(n=>batches[n][0].rows);
 assert.equal(new Set(noms.map(([k])=>k)).size,158);
 assert(!noms.some(([,v])=>['胡僑業','尚滌梅'].includes(v[0])));
 assert.match(items[165].note,/尚潔梅、男/);assert.match(items[166].note,/胡僑榮/);
 assert.equal(batches[212][0].rows.reduce((n,x)=>n+x[1][0],0),3528);
 assert.equal(batches[302].length,2);
 assert.deepEqual(batches[574][0].rows[0][1],[288412,285232,3180]);
 assert.deepEqual(batches[603][0].rows.map(x=>x[1][0]),[1932,1934]);
 assert.equal(batches[510][0].rows.find(x=>x[0].includes('韓國瑜'))[1][0],81885);
 assert.deepEqual(batches[721][0].rows.map(x=>x[0].slice(0,4)),['0018','0074','0257','0348','0349']);
 assert.equal(batches[694][0].rows.length,11);
 assert.equal(batches[856][0].rows.length,21);
 assert.equal(batches[696][0].rows.flatMap(x=>x[1][0].split('、')).length,436);
 for(const x of Object.values(items)){
  for(const t of x.references||[])assert(t.rows.every(r=>r.length===t.headers.length));
  if(x.document)assert.match(x.document,/^https:\/\/(bulletin|web)\.cec\.gov\.tw\//);
 }
});
