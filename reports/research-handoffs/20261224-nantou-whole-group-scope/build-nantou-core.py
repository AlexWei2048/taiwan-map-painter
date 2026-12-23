import json
from pathlib import Path
q=json.load(open('nantou-geometry-proof.json'));pins={}
for b,rs in q['accepted'].items():
 s=json.load(open(b+'.json'));by={u['id']:u for u in s['units']};p={}
 for x in rs:
  u=by[x['id']];z=[]
  for k in x['zeroControls']:
   v=by[k]
   z.append([k,v['nameOfficial'],v['stationIds']])
  p[u['id']]=[u['nameOfficial'],u['town'],u['stationIds'],u['statistics'],u['votes'],[[a,b,c] for a,b,c in zip(x['mapCodes'],x['mapNames'],x['members'])],z]
 pins[b]=p
s=Path('candidate/history-village-core.js').read_text()
code="""// Nantou: only the individually proven subset of original combined returns.
const nantou2026WholeGroupPins=Object.freeze(PINS);
function nantou2026Scope(s) {
 if(s?.year!==2026||s.electionDate!=='2026-11-28'||s.office!=='council'||s.countyCode!=='10008'||s.nature!=='regular'||!Object.hasOwn(nantou2026WholeGroupPins,s.ballot))return null;
 const p=nantou2026WholeGroupPins[s.ballot],want=s.ballot==='plains'?[186,32,104,27]:[222,17,132,12];
 if(s.units.length!==want[0]||s.units.filter(u=>u.unitType==='combined').length!==want[1]||Object.keys(p).length!==want[3])return null;
 const by=new Map(s.units.map(u=>[u.id,u])),zero=new Set(),claims=new Set(),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(by.size!==s.units.length)return null;
 for(const [id,a] of Object.entries(p)){
  const u=by.get(id);if(!u||u.unitType!=='combined'||u.verification!=='source_and_parent_reconciled'||u.sourceCode!==null||u.nameOfficial!==a[0]||u.town!==a[1]||!eq(u.stationIds,a[2])||!eq(u.statistics,a[3])||!eq(u.votes,a[4]))return null;
  const raw=u.nameOfficial.split('、');if(raw.length!==a[5].length||!a[5].every(x=>raw.includes(x[2])&&!claims.has(x[0])&&claims.add(x[0])))return null;
  for(const [k,name,stations] of a[6]){
   const z=by.get(k);if(zero.has(k)||!z||z.unitType!=='unresolved'||z.town!==u.town||z.nameOfficial!==name||!eq(z.stationIds,stations)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every(k=>z.statistics?.[k]===0)||!z.votes?.length||z.votes.some(([,n])=>n!==0))return null;zero.add(k);
  }
 }
 return {p,want};
}
function nantou2026Combined(s,features){
 const q=nantou2026Scope(s),out=new Map();if(!q||features.length!==263)return out;
 const by=new Map(features.map(f=>[f.id,f])),single=shardReferenceMatches(s,features);
 if(by.size!==features.length||single.size!==q.want[2])return out;
 const used=new Set([...single.values()].map(f=>f.id)),us=new Map(s.units.map(u=>[u.id,u]));
 for(const [id,a] of Object.entries(q.p)){
  const u=us.get(id),members=[];
  for(const [code,name] of a[5]){const f=by.get(code);if(!f||used.has(code)||f.canonicalSource!=='nlsc-2026-11-26-unsimplified'||f.county!==u.county||f.town!==u.town||f.name!==name||typeof f.d!=='string'||!f.d.endsWith('Z')||!Array.isArray(f.box)||f.box.length!==4||!f.box.every(Number.isFinite))return new Map();used.add(code);members.push(f);}
  const box=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...members.map(f=>f.box[i])));
  out.set(id,{id,county:u.county,town:u.town,name:u.name,box,center:members[0].center,labelAnchor:members[0].labelAnchor,memberIds:members.map(f=>f.id),d:members.map(f=>f.d).join(' '),wholeGroupOnly:true});
 }
 return out;
}
""".replace('PINS',json.dumps(pins,ensure_ascii=False,separators=(',',':')))
s=s.replace('function shardGeometrySelection(registry,s){',''+code+'\nfunction shardGeometrySelection(registry,s){\n if(nantou2026Scope(s)&&registry.reference?.version===\'nlsc-2026-11-26\'&&registry.reference?.date===\'2026-11-26\')return {status:\'current_reference\',version:registry.reference.version,date:registry.reference.date,source:registry.reference.source,sha256:\'892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d\',exactElectionDayBoundary:false,files:[\'assets/village-history/2026-11-26-council-canonical/10008.json\']};',1)
s=s.replace('function shardCombinedReferences(s,features){','function shardCombinedReferences(s,features){\n if(s?.year===2026&&s.office===\'council\'&&s.countyCode===\'10008\'&&Object.hasOwn(nantou2026WholeGroupPins,s.ballot))return nantou2026Combined(s,features);',1)
Path('candidate/history-village-core.js').write_text(s)
