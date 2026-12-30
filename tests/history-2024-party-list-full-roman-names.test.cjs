'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),c=require('node:crypto'),P=require('../history-legislative-party.js'),s=require('../assets/history-legislative-2024.json'),cc=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),proof=require('../sources/history-expansion/research/2024-party-list-full-roman-names/evidence.json');
const hash=x=>c.createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('official 177 names and exact original model fields; extend only two displayed official roman names',()=>{
 const model=P.build(2024,s),source=proof.nomination;
 A.deepEqual(proof.counts,{parties:16,nominees:177,female:94,male:83,winners:34,displayCorrections:2});A.equal(source.sha256,'c71af273e98d6250c19514b65b30cbddb3a59ba4bb6aa15fbaf14b834792376c');
 A.equal(P.nominationCount(2024),177);A.equal(model.parties.length,16);A.equal(model.totalAssigned,34);A.equal(model.matchesOfficial,true);
 A.deepEqual(model.parties.flatMap(p=>p.winners).filter(n=>n.gender==='女').length,94);
 let changed=0;for(const r of proof.rows){const p=model.parties.find(v=>v.party===r.party),n=p.winners.find(v=>v.rank===r.rank),old=P.nominees(2024,r.party).find(v=>v.rank===r.rank),a=proof.canonicalAliases[r.party+'|'+r.rank];
  A.equal(n.name,a?.canonical||cc(r.printed));A.equal(n.name,r.canonical);A.equal(old.name,r.canonical);A.equal(old.elected,r.elected);A.equal(n.gender,r.gender);A.equal(n.incumbent,r.incumbent);A.equal(n.elected,r.elected);
  if(r.displayName){A.equal(n.displayName,r.displayName);A.equal(n.officialNamePrinted,r.printed);A.equal(n.officialNameSource,source.url);A.equal(n.officialNameLocator,'中选务字第1123150624号公告，页7');changed++;}
  else{A.equal(n.displayName,undefined);A.equal(n.officialNamePrinted,undefined);}
 }
 A.equal(changed,2);const stripped=structuredClone(model);for(const p of stripped.parties)for(const n of p.winners)for(const k of ['displayName','officialNamePrinted','officialNameSource','officialNameLocator'])delete n[k]; A.equal(hash(stripped),proof.formalOriginal.modelSha256);A.equal(hash(s),proof.formalOriginal.snapshotSha256);
});
test('official signed 34 real winners and all 3 previous glyph aliases preserved',()=>{const m=P.build(2024,s);let count=0;for(const [party,d] of Object.entries(proof.winners.lists)){const q=m.parties.find(v=>v.party===party),w=q.winners.filter(v=>v.elected);A.equal(q.votes,d.votes);A.deepEqual(w.map(v=>v.name),d.names.map(cc));A.deepEqual(w.map(v=>v.gender),d.genders);count+=w.length;}A.equal(count,34);for(const [party,rank,name] of [['台湾双语无法党',2,'萧文乾'],['司法改革党',6,'吴振橐'],['新党',5,'林易陞']])A.equal(P.nominees(2024,party).find(v=>v.rank===rank).name,name);});
class Node{constructor(tag){this.tagName=tag;this.children=[];this.className='';this.classList={add:x=>this.className+=' '+x};this.style={};this.attributes={};}append(...n){this.children.push(...n)}replaceChildren(){this.children=[]}setAttribute(k,v){this.attributes[k]=v}addEventListener(){}}
function walk(n,klass){return[n,...n.children.flatMap(x=>walk(x,klass))].filter(x=>x.className.split(' ').includes(klass))}
test('actual renderer displays all 177 nominees including printed romanized names, no duplicate identities',()=>{const d=global.document;global.document={createElement:t=>new Node(t)};try{const root=new Node('div');P.render(root,{year:2024,snapshot:s});const names=walk(root,'history-list-person').map(x=>x.textContent);A.equal(names.length,177);for(const text of ['希婻·玛飞洑 Sinan·Mavivo（女）','陈慧君 Mulas·Ismahasan（女）'])A.deepEqual(names.filter(x=>x===text),[text]);A.equal(names.some(x=>x==='希婻·玛飞洑（女）'||x==='陈慧君（女）'),false);A.equal(walk(root,'history-list-winner-mark').length,34);}finally{global.document=d;}});
