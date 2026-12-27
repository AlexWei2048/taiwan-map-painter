const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const C=require('../history-coverage.js');
const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json');
const source=require('../sources/history-expansion/research/1989-legislative-march-scope-notice/scope-archive.json');
const path='sources/history-expansion/research/1989-legislative-march-scope-notice/raw/march-notice.pdf';
const core=fs.readFileSync(require.resolve('../history-coverage.js'),'utf8');
const linkLines=core.split('\n').filter(line=>line.includes('const legislative1989MarchNoticePath')||line.includes('const legislative1989MarchDistricts')||line.includes('function legislative1989MarchScope')||line.includes('for(const file of entry.verificationReports||[])'));
function render(entry,year,office){
 const mk=(tag,text)=>({tag,text,children:[],append(...v){this.children.push(...v)}});
 const detail=mk('detail');assert.equal(linkLines.length,4);
 new Function('entry','year','office','element','detail','yilan2005PostElectionPath',linkLines.join('\n'))(entry,year,office,mk,detail,'not-a-real-path');
 return detail.children.flatMap(p=>p.children).filter(a=>a.href===path);
}
test('1989 March archive notice directly links only its 25 regional text scopes',async()=>{
 const v=await C.loadLegislative1989Coverage(undefined,async p=>({ok:p==='sources/history-expansion/legislative-1989-secondary-staging.json',json:async()=>JSON.parse(JSON.stringify(raw))}));
 assert.equal(v.all.earlyLegislative1989.length,34);assert.equal(source.explicitDistricts.length,25);
 assert.equal(source.cityComponents,27);
 const matching=v.counties.filter(e=>e.verificationReports.includes(path));
 assert.equal(matching.length,23);
 for(const e of [v.all,...matching]){
  const links=render(e,1989,'legislative');assert.equal(links.length,1);
  assert.equal(links[0].href,path);assert.equal(links[0].target,'_blank');assert.equal(links[0].rel,'noopener noreferrer');
  assert.match(links[0].text,/25区文字，非几何边界/);assert.match(links[0].text,/档案副本/);
 }
 const other=v.counties.filter(e=>!e.verificationReports.includes(path));assert.equal(other.length,1);assert.match(other[0].county,/金门.*连江/);
 for(const [e,y,o] of [[other[0],1989,'legislative'],[v.all,1992,'legislative'],[v.all,1989,'mayor'],[{...v.all,byElection:true},1989,'legislative'],[{...v.all,earlyLegislative1989:[{district:'福建省選舉區',electorate:'regional'}]},1989,'legislative'],[{...v.all,earlyLegislative1989:[{district:'臺灣省第一選舉區',electorate:'mountain'}]},1989,'legislative']])assert.equal(render(e,y,o).length,0);
});
