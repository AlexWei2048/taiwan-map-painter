'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),M=require('../history-yunlin-1994-recount.js');
const id='1994-council-counties:云林县:regional:第6选举区',scope={year:1994,level:'district',contestId:id};
const sample={year:1994,contests:[{contest_id:id,election_date:'1994-01-29',election_id:'1994-council-counties',district_number:6,county_name:'云林县',seats:7,valid_votes:60935}],candidacies:[
 ...Array.from({length:8},(_,i)=>({contest_id:id,candidacy_id:id+':a'+i,elected_official:i<6})),
 {contest_id:id,candidacy_id:id+':4',ballot_number:'4',candidate_name:'许振明',candidate_name_official:'許振明',votes:6448,elected_official:false},
 {contest_id:id,candidacy_id:id+':10',ballot_number:'10',candidate_name:'徐忠彻',candidate_name_official:'徐忠徹',votes:6449,elected_official:true}
]};
test('1994 Yunlin final two candidate results supersede old last-seat statement, not whole district',()=>{
 const stamp=JSON.stringify(sample),out=M.verified(sample,scope);
 A.equal(out.proclaimed,'1998-02-13'); A.equal(out.complete,false);
 A.deepEqual(out.rows.map(x=>[x.number,x.openingVotes,x.finalVotes,x.openingWinner,x.finalWinner]),[[4,6448,6448,false,true],[10,6449,6448,true,false]]);
 A.equal(out.validVotes,null); A.equal(out.ballotsCast,null); A.equal(out.invalidVotes,null);
 A.equal(JSON.stringify(sample),stamp);
});
test('reject wrong scope, wrong candidate identity, changed official baseline',()=>{
 for(const level of ['county','town','village'])A.equal(M.verified(sample,{...scope,level}),null);
 A.equal(M.verified(sample,{...scope,year:1998}),null);
 const a=structuredClone(sample);a.candidacies[9].candidate_name_official='徐忠明';
 A.equal(M.verified(a,scope),null);
 const b=structuredClone(sample);b.candidacies[9].votes=6448;
 A.equal(M.verified(b,scope),null);
});
test('public notice shows the two certified rows and clears on a different scope',()=>{
 const nodes=new Map(),created=[];
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.parentElement=null;}
  setAttribute(k,v){this.attrs[k]=v;}
  append(...x){this.children.push(...x);}
  after(x){created.push(x);nodes.set(x.id,x);}
  remove(){nodes.delete(this.id);}
 }
 const doc={createElement:t=>new Element(t),getElementById:id=>nodes.get(id)};
 const anchor=new Element('p');anchor.parentElement=new Element('div');
 const input={id:'yunlinPartialRecount',anchor,snapshot:sample,scope};
 A.equal(M.render(doc,input),true);
 function content(n){return typeof n==='string'?n:[n.textContent,...n.children.map(content)].filter(Boolean).join(' ');}
 const panel=created.at(-1),text=content(panel);
 A.match(text,/许振明 6,448 抽签当选/);A.match(text,/徐忠彻 6,448 未获末席/);
 A.match(text,/全区完整修订票表及投票统计未取得/);
 A.doesNotMatch(text,/60,935|60,934|6,449/);
 A.equal(M.render(doc,{...input,scope:{...scope,level:'town'}}),false);
 A.equal(doc.getElementById(input.id),undefined);
});
