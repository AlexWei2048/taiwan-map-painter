'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const E=require('../history-export-core.js'),C=require('../election-core.js'),H=require('../history-early-seat-map.js'),V=require('../history-coverage.js');
const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),norm=v=>convert(String(v??''));
const provincial=require('../sources/history-expansion/provincial-council-yilan-1989-1998-official.json'),provincial96=require('../sources/history-expansion/research/1994-1996-provincial-direct-and-by-election/by-election-staging.json'),assembly=require('../sources/history-expansion/national-assembly-by-elections-staging.json');
globalThis.ElectionCore=C;
// Minimal SVG DOM: actual export furniture and normalizer operate on this tree.
class N {
 constructor(doc,name){this.ownerDocument=doc;this.localName=name;this.children=[];this.attrs={};this.style={};this.parentElement=null;this.isConnected=true;this.textContent='';}
 setAttribute(k,v){this.attrs[k]=String(v)} getAttribute(k){return this.attrs[k]??null} hasAttribute(k){return k in this.attrs}
 removeAttribute(k){delete this.attrs[k]}
 get dataset(){const n=this;return new Proxy({},{get(_,k){return n.getAttribute('data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()))},set(_,k,v){n.setAttribute('data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),v);return true}})}
 append(...ns){for(const n of ns){n.parentElement=this;this.children.push(n)}}
 replaceChildren(...ns){this.children=[];this.append(...ns)}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.parentElement=null;this.isConnected=false}
 replaceWith(n){const p=this.parentElement,i=p.children.indexOf(this);p.children[i]=n;n.parentElement=p;this.parentElement=null;}
 cloneNode(deep){const n=new N(this.ownerDocument,this.localName);n.attrs={...this.attrs};n.textContent=this.textContent;if(deep)n.append(...this.children.map(c=>c.cloneNode(true)));return n}
 get transform(){const [x,y]=(this.attrs.transform?.match(/translate\(([^ ]+) ([^)]+)\)/)||[]).slice(1).map(Number);return {baseVal:{numberOfItems:0,getItem:()=>({matrix:{e:x,f:y}})}}}
 querySelectorAll(q){const match=(n,s)=>{const m=s.match(/^([\w-]+)?(?:\[([\w-]+)(?:="([^"]+)")?\])?$/);return m&&(!m[1]||m[1]===n.localName)&&(!m[2]||n.hasAttribute(m[2])&&(m[3]===undefined||n.getAttribute(m[2])===m[3]))};if(q===':scope > rect')return this.children.filter(n=>n.localName==='rect');const result=[];const walk=n=>{for(const c of n.children){if(q.split(',').some(s=>match(c,s)))result.push(c);walk(c)}};walk(this);return result;}
 querySelector(q){return this.querySelectorAll(q)[0]||null}
}
const doc={createElementNS:(_,name)=>new N(doc,name),createElement:name=>new N(doc,name)};
const graph=(box,geo=true)=>{const g=doc.createElementNS('', 'svg');g.setAttribute('viewBox',box);if(geo){const p=doc.createElementNS('','path');p.setAttribute('d','M0 0 L10 0 L10 10Z');g.append(p)}return g};
test('archive furniture uses calibrated integer scales and existing 1080px export annotation contract',()=>{
 for(const [box,county] of [['120 430 600 400','宜兰县'],['0 0 1000 900',''],['-20 150 80 120','金门县'],['0 30 10 15','连江县']]){
  const g=graph(box),before=g.querySelectorAll('path[d]').length,[x,y,w,h]=box.split(' ').map(Number),origin=({'金门县':190,'连江县':80}[county]||300),f=E.archiveMapFurniture(g,county);
  a.equal(g.getAttribute('data-archive-geography-ready'),'true');a.equal(g.querySelectorAll('path[d]').length,before);a.equal(g.querySelectorAll('[data-decoration="north-arrow"]').length,1);a.equal(g.querySelectorAll('[data-decoration="scale-bar"]').length,1);
  a.ok(Math.abs(f.pixelsPerKm-10000/6371.0088*Math.cosh((origin-y-h/2)/10000))<1e-12);a.ok(Math.abs(f.km*f.pixelsPerKm-f.length)<1e-12);
  E.archiveMapFurniture(g,county);a.equal(g.querySelectorAll('[data-archive-map-furniture]').length,1);
  const z=1040/w,expected=C.niceScaleDistance(f.pixelsPerKm,120/z,174/z),out=E.decorate(g,{title:'历史范围',width:1080,prepareGraph:E.normalizeMapAnnotations,legend:[{label:'已核地理',color:'#365d49'}],notes:['历史参考非当届法定边界']});
  const bar=out.out.querySelector('[data-decoration="scale-bar"]'),north=out.out.querySelector('[data-decoration="north-arrow"]');
  a.equal(Number(bar.dataset.distanceKm),expected);a.ok(Math.abs(Number(bar.dataset.length)-expected*f.pixelsPerKm)<1e-12);
  a.ok(Number.isInteger(expected>=1?expected:expected*1000));a.equal(north.querySelector('text').getAttribute('font-size'),'13');
  a.ok(north.getAttribute('transform').endsWith('scale('+String(1/z)+')'));
  const legend=out.out.children.find(n=>n.localName==='text'&&n.textContent==='已核地理');a.ok(Number(legend.getAttribute('x'))>800);a.ok(Number(legend.getAttribute('y'))>=Math.ceil(h*z));
  a.equal(g.querySelectorAll('path[d]').length,before);a.equal(g.querySelector('[data-decoration="scale-bar"]').dataset.distanceKm,String(f.km));
 }
 a.throws(()=>E.archiveMapFurniture(graph('0 0 0 0')),/几何核对/);a.throws(()=>E.archiveMapFurniture(graph('0 0 100 100',false)),/几何核对/);
});
test('actual Yilan 1998/1999 archive models preserve exact township scope; cross-county rows have no geometry',()=>{
 const p=V.provincialCouncilByElectionCoverage(provincial,norm,provincial96),b=V.assemblyByElectionCoverage(assembly,norm),r=p.records.find(x=>x.date==='1998-01-24'),s=b.records.find(x=>x.date==='1999-03-27'&&norm(x.county)==='宜兰县');
 const pm=H.specialByElectionModel(r,norm),bm=H.specialByElectionModel(s,norm);
 a.equal(pm.towns.length,12);a.equal(bm.towns.length,6);a.equal(pm.towns.reduce((v,x)=>v+x.valid,0),r.statistics.valid_votes);a.equal(bm.towns.reduce((v,x)=>v+x.valid,0),s.statistics.valid_votes);
 for(const model of [pm,bm]){const fs=model.towns.map(t=>({county:model.county,name:t.town,d:'M0 0 L1 0 L1 1Z',box:[0,0,1,1]}));a.equal(H.matchArchiveTownShapes(fs,model,norm).length,model.towns.length);a.throws(()=>H.matchArchiveTownShapes(fs.slice(1),model,norm),/行政区匹配待核/)}
 const cross=p.records.find(x=>x.date.startsWith('1996')&&!norm(x.county));a.ok(cross);a.equal(H.specialByElectionModel(cross,norm).locatable,false);
});
test('unready archive controls refuse map images but keep CSV; verified controls use all three formats',async()=>{
 const old=globalThis.document;globalThis.document=doc;
 try{const g=graph('0 0 200 100',false),bar=E.archiveControls({title:'参考',records:[],graph:g,normalize:norm});a.deepEqual(bar.children.filter(x=>x.localName==='button').map(x=>x.textContent),['导出候选人 CSV','导出 SVG','导出 PNG','导出 PDF']);for(const b of bar.children.slice(1,4)){await b.onclick();a.match(bar.children.at(-1).textContent,/地图尚未通过几何核对/)}
 const csv=E.archiveControls({title:'跨县',records:[],normalize:norm});a.deepEqual(csv.children.filter(x=>x.localName==='button').map(x=>x.textContent),['导出候选人 CSV']);
 }finally{globalThis.document=old}
});
