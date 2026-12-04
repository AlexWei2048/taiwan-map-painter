'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('history-2022.js','utf8');
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.className='';this.attrs={};this._text=''}
 append(...values){this.children.push(...values)}
 setAttribute(key,value){this.attrs[key]=String(value)}
 createTBody(){const n=new Node('tbody');this.append(n);return n}
 cloneNode(deep){const n=new Node(this.tag);n.className=this.className;n._text=this._text;if(deep)n.children=this.children.map(c=>typeof c==='string'?c:c.cloneNode(true));return n}
 set textContent(v){this._text=String(v);this.children=[]}
 get textContent(){return this._text+this.children.map(c=>typeof c==='object'?c.textContent:String(c)).join('')}
}
const doc={createElement:tag=>new Node(tag)};
const start=src.indexOf(' function appendDialogCandidateRow('),end=src.indexOf(' function renderCouncilTownDetail(',start);
assert.ok(start>=0&&end>start);
const mobileStart=src.indexOf(' function appendMobileCandidateDetails('),mobileEnd=src.indexOf(' // Reuse the sorted view',mobileStart);
const helpers=new Function('document','incumbentLabel','logoFor','predictionParty','appendIncumbentTag','normCandidate','norm','normalizeParty',src.slice(mobileStart,mobileEnd)+src.slice(start,end)+';return {appendDialogCandidateRow,renderTownCandidateTable}')(
 doc,r=>r.incumbent===true?'现任':'',p=>p==='甲党'?'party.svg':'',x=>x,(cell,v)=>{if(v==='现任'){const tag=new Node('span');tag.className='incumbent-tag';tag.textContent=v;cell.append(tag)}},x=>x,x=>x||'',x=>x);
const labels=['号次','候选人','性别','选举时现任','政党','得票数','得票率','当选','详情'];
function parent(){const t=new Node('table');t.className='history-candidate-table';t.parentElement=new Node('div');t.parentElement.className='history-table-wrap';t.tHead=new Node('thead');const row=new Node('tr');for(const label of labels){const th=new Node('th');th.textContent=label;if(label==='详情')th.className='history-mobile-details';row.append(th)}t.tHead.append(row);return t}
const make=(number,name,gender,incumbent,party,votes,elected)=>({ballot_number:number,name,gender,incumbent,party,votes,elected});
const sample=[make(1,'全区当选人','女',true,'甲党',10,true),make(3,'当地最高票','男',false,'乙党',25,false),make(2,'同票候选人',null,null,'乙党',25,false),make(4,'零票候选人','男',false,'乙党',0,false)];
test('town table matches district header, preserves metadata and sorts by local votes',()=>{
 const t=parent(),wrap=helpers.renderTownCandidateTable(sample,'测试乡',t),table=wrap.children[0],rows=table.children[1].children;
 assert.deepEqual(table.children[0].children[0].children.map(x=>x.textContent),labels);
 assert.equal(wrap.className,t.parentElement.className);assert.equal(table.className,t.className);
 assert.deepEqual(rows.map(r=>r.children[0].textContent),['2','3','1','4']);
 assert.deepEqual(rows.map(r=>r.children[5].textContent),['25','25','10','0']);
 assert.deepEqual(rows.map(r=>r.children[6].textContent),['41.67%','41.67%','16.67%','0.00%']);
 assert.equal(rows[0].children[2].textContent,'—');assert.equal(rows[0].children[3].title,'现任资料缺失');
 assert.equal(rows[2].children[2].textContent,'女');assert.equal(rows[2].children[3].textContent,'现任');assert.equal(rows[2].children[4].children[0].children[0].src,'party.svg');
 assert.equal(rows[2].children[7].children[0].src,'assets/elected-mark.png');assert.equal(rows[2].className,'history-elected-row');
 assert.equal(rows[1].children[7].children.length,0);assert.equal(rows[1].className,'');
 assert.ok(rows.every(r=>r.children.length===9&&r.children[8].className==='history-mobile-details'));
 assert.deepEqual(sample.map(r=>r.ballot_number),[1,3,2,4]);
});
test('zero total has no invented percentage and party vote retains three columns',()=>{
 const row=helpers.renderTownCandidateTable([make(1,'甲','女',false,'甲党',0,false)],'测试乡',parent()).children[0].children[1].children[0];
 assert.equal(row.children[6].textContent,'—');
 const body=new Node('tbody');helpers.appendDialogCandidateRow(body,{name:'甲党',party:'甲党',votes:10,share:50,officialWinner:false},true);
 assert.equal(body.children[0].children.length,3);
 assert.deepEqual(body.children[0].children.map(n=>n.textContent),['甲党','10','50.00%']);
});
test('map and contest dialog entry paths share the renderer',()=>{
 const map=src.slice(src.indexOf(' function openHistoryRegion('),src.indexOf(' function openContestById(')),contest=src.slice(src.indexOf(' function openContestById('),src.indexOf(' // Read-only selected records'));
 assert.ok(map.includes('appendDialogCandidateRow(body'));assert.ok(contest.includes('appendDialogCandidateRow(body'));
 assert.ok(src.includes("content.append(renderTownCandidateTable(rows,town,el('historyDialogRows').closest('table')))"));
});

test('constituency names are kept in dialog title and not appended to candidate names',()=>{const map=src.slice(src.indexOf(' function openHistoryRegion('),src.indexOf(' function openContestById('));assert.match(map,/titleScope\.push\(districts\[0\]\)/);assert.match(map,/name:displayedCandidateName\(r\),/);assert.doesNotMatch(map,/name:displayedCandidateName\(r\)\+/)});
