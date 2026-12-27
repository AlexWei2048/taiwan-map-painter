'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),H=require('../history-core.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),data=require('../assets/history-2026.json'),supp=require('../assets/history-local-council-supplement.json');
const code=fs.readFileSync(require.resolve('../history-2022.js'),'utf8'),win={};
new Function('window',fs.readFileSync(require.resolve('../assets/election-2026.js'),'utf8'))(win);
const db=win.ELECTION_2026_DATA;
const piece=(a,b)=>code.slice(code.indexOf(a),code.indexOf(b,code.indexOf(a)));
const helpers=piece('function sharedWomenText(group)',' let historyReferenceCache')+piece('function verified2026SharedQuota(',' // Bound the fetch');
const render=piece('function renderHistoryDistrictReference()',' function update()');
const runtime=(snapshot=data,database=db)=>new Function('candidateDatabase','snapshotData','HistoryCore','norm',helpers+';return {metadata:year2026DistrictMetadata(),sharedWomenText};')(database,snapshot,H,norm);
class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this._text='';this.open=false;this.hidden=false;}append(...x){this.children.push(...x)}replaceChildren(){this.children=[];this._text=''}get firstElementChild(){return this.children[0]}get childElementCount(){return this.children.length}set textContent(x){this._text=String(x)}get textContent(){return this._text+this.children.map(x=>x.textContent??x).join('')}querySelectorAll(){return[]}}
function renderAt(width){
 const nodes={},el=id=>nodes[id]??=new Node('div'),document={createElement:t=>new Node(t),documentElement:{clientWidth:width}},DistrictCore={identityName:d=>d.electorate};
 const f=new Function('candidateDatabase','snapshotData','HistoryCore','norm','document','el','DistrictCore',helpers+`
 let active=true,kind='council',districtMetadata=year2026DistrictMetadata(),localYear=2026,county='',electorate='all',unmatchedDistricts=new Set(),historyReferenceCache=null,hsinchuGeometry=null;
 const yearLabel=()=> '2026',historyLinkRow=()=>'',councilScopeText=d=>d.scope,mainlandTerms=x=>x;
 ${render}
 renderHistoryDistrictReference();return {metadata:districtMetadata,summary:el('districtReferenceSummary').textContent,root:el('districtTableGroups'),label:sharedWomenText};`);
 const r=f(db,data,H,norm,document,el,DistrictCore);
 const rows=r.root.children.flatMap(x=>x.children[1].children[0].children[2].children).map(x=>[x.children[0].textContent,x.children[4].textContent,x.children[4].title??null]);
 return {summary:r.summary,rows};
}
test('actual published 2026 formal shared quota groups render accurately in district references and result dialogs; old district representation remains intact',()=>{
 const r=runtime(),positive=r.metadata.filter(x=>x.womenReservedGroup?.reserved>0),zero=r.metadata.filter(x=>x.womenReservedGroup?.reserved===0);
 assert.equal(r.metadata.length,221);assert.equal(r.metadata.reduce((n,x)=>n+x.seats,0),919);
 assert.equal(positive.length,21);assert.equal(zero.length,14);
 const expected={'10013':'第9—16选区共享2席','10015':'第5—7选区共享1席'};
 for(const x of positive){
  const c=data.contests.find(c=>c.contest_id===x.id),code=x.id.split(':')[1],num=x.number,label=expected[code]||(num<=11?'第7—11选区共享2席':'第12—16选区共享1席');
  assert.equal(x.womenReserved,null);assert.equal(r.sharedWomenText(x.womenReservedGroup),label);assert.equal(r.sharedWomenText(c.reserved_seats_group),label);
 }
 for(const g of [...supp.years[2014].sharedQuotaGroups,...supp.years[2018].sharedQuotaGroups]){
  assert.equal(r.sharedWomenText(g),g.reserved===0?'0席':'第'+g.districts[0]+'—'+g.districts.at(-1)+'选区共享'+g.reserved+'席'+(g.verification_status==='pending_original_notice'?'（按旧制推算，待核）':''));
 }
 const desktop=renderAt(1200),mobile=renderAt(430);assert.deepEqual(mobile,desktop);assert.equal(desktop.rows.length,221);assert.match(desktop.summary,/919个应选席次/);
 assert.equal(desktop.rows.filter(x=>/共享[12]席/.test(x[1])).length,21);
 assert.equal(desktop.rows.filter(x=>x[2]?.includes('不是各选区分别享有')).length,35);
});
test('refuse malformed or inconsistent formal group, rather than treating shared quota as individual entitlement',()=>{
 const id='council:10013:09';
 for(const mutate of [
  x=>x.reserved_seats_group.contestIds[1]=x.reserved_seats_group.contestIds[0],
  x=>x.reserved_seats_group.contestIds[1]='council:10015:06',
  x=>x.reserved_seats_group.contestIds.pop(),x=>x.reserved_seats_group.reserved=999,
  x=>x.reserved_seats_group.electorate='regional',x=>x.reserved_seats_group.source='',x=>x.reserved_seats=2,
  x=>delete x.reserved_seats_group
 ]){
  const d=structuredClone(data);mutate(d.contests.find(x=>x.contest_id===id));const row=runtime(d).metadata.find(x=>x.id===id);
  assert.equal(row.womenReserved,null);assert.equal(row.womenReservedGroup,null);
 }
 const b=structuredClone(db);b.districts.find(x=>x.id===id).seats++;assert.equal(runtime(data,b).metadata.find(x=>x.id===id).womenReserved,null);
 const {sharedWomenText}=runtime();
 for(const contestIds of [['council:10013:09','council:10013:09'],['council:10013:09','council:10015:05'],['x','council:10013:09']])assert.equal(sharedWomenText({reserved:1,contestIds}),'');
 assert.equal(sharedWomenText({reserved:1,contestIds:['council:10013:09','council:10013:11']}),'第9、11选区共享1席');
});
