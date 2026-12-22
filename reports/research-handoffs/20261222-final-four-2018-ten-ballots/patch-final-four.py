from pathlib import Path
import json
root=Path('.');a=json.load(open('assets/village-geography.json'));v=next(x for x in a['versions'] if x['version']=='atlas-10711-final-four-corroborated')
d={c:dict(county=n,rows=r,n=m,held=h,file=v['countyFiles'][c],hash=v['renderSHA256ByCounty'][c]) for c,n,r,m,h in [('10014','台东县',147,146,['100141500003']),('10017','基隆市',157,157,[]),('10018','新竹市',122,122,[]),('09007','连江县',9,1,[])]}
s=json.load(open('assets/village-elections/2018-council-regional/09007.json'));gm=s['historicalReferenceScope']['combinedCodes'];groups={u['nameOfficial']:[u['townCode'],gm[u['id']]] for u in s['units'] if u['unitType']=='combined'}
p=Path('history-village-core.js');t=p.read_text()
part='const finalFour2018References=Object.freeze('+json.dumps(d,ensure_ascii=False,separators=(',',':'))+');\nconst matsu2018Groups=Object.freeze('+json.dumps(groups,ensure_ascii=False,separators=(',',':'))+');\n'
part+='''
function checkedFinalFour2018Reference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,b=s?.ballot,c=finalFour2018References[s?.countyCode],g=a?.combinedCodes||{};
 if(!c||s.year!==2018||s.electionDate!=='2018-11-24'||s.nature!=='regular'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10711-final-four-corroborated'||a.date!=='2018-11-30'||!m||Array.isArray(m))return false;
 const co=s.countyCode,allowed=s.office==='council'&&(b==='regional'||b==='plains'&&co!=='09007'||b==='mountain'&&co==='10014')||s.office==='township'&&b==='regional'&&['10014','09007'].includes(co)||s.office==='mayor'&&b==='regional'&&['10018','09007'].includes(co);
 if(!allowed||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n||s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(g).length!==(co==='09007'?8:0))return false;
 return s.units.every(u=>{
 if(u.county!==s.county||u.countyCode!==co||!u.votes?.every(([id])=>id.startsWith('2018-'+s.office+':'+s.county+':'+b+':')))return false;
 if(u.unitType==='combined'){
  const w=matsu2018Groups[u.nameOfficial];
  return co==='09007'&&u.sourceCode===null&&w?.[0]===u.townCode&&JSON.stringify(w[1])===JSON.stringify(g[u.id])&&!Object.hasOwn(m,u.id);
 }
 return u.unitType==='village'&&new RegExp('^'+co+'[0-9]{7}$').test(u.sourceCode)&&!Object.hasOwn(g,u.id)&&(c.held.includes(u.sourceCode)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)&&m[u.id].startsWith(u.townCode));
 });
}
function finalFour2018Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedFinalFour2018Reference(s))return pending;
 const a=s.historicalReferenceScope,c=finalFour2018References[s.countyCode],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='HASH'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function finalFour2018Matches(s,features){
 const out=new Map();if(!checkedFinalFour2018Reference(s))return out;const byId=new Map();
 for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
function matsu2018Combined(s,features){
 const out=new Map();if(s?.countyCode!=='09007'||!checkedFinalFour2018Reference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units.filter(u=>u.unitType==='combined')){
  const ids=s.historicalReferenceScope.combinedCodes[u.id],names=u.nameOfficial.split('、'),members=ids.map(id=>byId.get(id));
  if(members.some((f,i)=>!f||!f.d||f.county!==s.county||f.townId!==u.townCode||f.nameOfficial!==names[i]))continue;
  const box=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...members.map(f=>f.box[i])));
  out.set(u.id,{id:u.id,county:u.county,town:u.town,name:u.name,box,center:members[0].center,labelAnchor:members[0].labelAnchor,memberIds:ids,d:members.map(f=>f.d).join(' ')});
 }
 return out;
}
'''.replace('HASH',v['sha256'])
t=t.replace('const threeMunicipal2018References=',part+'\nconst threeMunicipal2018References=')
t=t.replace(" if(s?.historicalReferenceScope?.version==='atlas-10711-three-municipal-corroborated')return threeMunicipal2018Plan", " if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return finalFour2018Plan(registry,s);\n if(s?.historicalReferenceScope?.version==='atlas-10711-three-municipal-corroborated')return threeMunicipal2018Plan")
t=t.replace(" if(s?.historicalReferenceScope?.version==='atlas-10711-three-municipal-corroborated')return threeMunicipal2018Matches", " if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return finalFour2018Matches(s,features);\n if(s?.historicalReferenceScope?.version==='atlas-10711-three-municipal-corroborated')return threeMunicipal2018Matches")
t=t.replace('function shardCombinedReferences(s,features){if(s?.historicalReferenceScope)',"function shardCombinedReferences(s,features){if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return matsu2018Combined(s,features);if(s?.historicalReferenceScope)")
p.write_text(t)
p=Path('scripts/village-reconciliation.cjs');t=p.read_text()
t=t.replace(' const threeMunicipal2018='," const finalFour2018=['10014','10017','10018','09007'].includes(s.countyCode)&&((s.office==='council'&&(s.ballot==='regional'||s.ballot==='plains'&&s.countyCode!=='09007'||s.ballot==='mountain'&&s.countyCode==='10014'))||s.office==='township'&&s.ballot==='regional'&&['10014','09007'].includes(s.countyCode));\n const threeMunicipal2018=")
t=t.replace('||threeMunicipal2018)&&','||threeMunicipal2018||finalFour2018)&&')
t=t.replace('expectedUnits=threeMunicipal2018?', "expectedUnits=finalFour2018?({'10014':147,'10017':157,'10018':122,'09007':9}[s.countyCode]):threeMunicipal2018?")
t=t.replace("scopeFlag=threeMunicipal2018?", "scopeFlag=finalFour2018?'cec_2018_final_four':threeMunicipal2018?")
t=t.replace("const e=read(threeMunicipal2018?", "const e=read(finalFour2018?'reports/research-handoffs/20261222-final-four-2018-ten-ballots/scope-index.json':threeMunicipal2018?")
t=t.replace('||threeMunicipal2018)?s.countyCode','||threeMunicipal2018||finalFour2018)?s.countyCode')
t=t.replace("u.contestId!==id||!batch.has(id)||u.unitType!=='village'", "u.contestId!==id||!batch.has(id)||u.unitType!==(finalFour2018?want[3]:'village')")
p.write_text(t)
