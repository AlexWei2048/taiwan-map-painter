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
