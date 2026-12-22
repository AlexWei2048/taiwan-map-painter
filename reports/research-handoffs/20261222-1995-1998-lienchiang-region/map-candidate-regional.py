from pathlib import Path
import json
p=Path(__file__).parent
r=p.parent/'repo'
core=(r/'history-village-core.js').read_text()
base='atlas-segis-201101-'
spec={}
for y in [1995,1998]:
 s=json.loads((p/f'{y}-regional-candidate.json').read_text())
 a=s['historicalReferenceScope'];rows={}
 for u in s['units']:
  uid=u['id'];rows[uid]=[u['townCode'],u['nameOfficial'],u['unitType'],u['stationIds'][0],a['unitCodes'].get(uid),a['combinedCodes'].get(uid),u['referenceMemberNames'],u.get('historicalHouseholdMemberCodes', [u.get('historicalHouseholdVillageCode')])]
 spec[y]=dict(version=a['version'],electionDate=s['electionDate'],rows=rows,counts=[len(rows),len(a['unitCodes']),len(a['combinedCodes'])])
at=core.index('function checkedEarlyLegislative')
s='const matsuEarlySpec=Object.freeze('+json.dumps(spec,ensure_ascii=False,separators=(',',':'))+');\n'+'''function checkedMatsuEarly(s){
 const p=matsuEarlySpec[s?.year],a=s?.historicalReferenceScope,m=a?.unitCodes,c=a?.combinedCodes;
 if(!p||s.electionDate!==p.electionDate||s.office!=='legislative'||s.ballot!=='regional'||s.nature!=='regular'||s.countyCode!=='09007'||s.county!=='连江县'||s.coverageScope!=='matsu1995_1998_official_station_scope_corrected'||s.mapRenderable!==false||a?.version!==p.version||a.date!=='2011-01-01'||!m||!c||s.units.length!==p.counts[0]||Object.keys(m).length!==p.counts[1]||Object.keys(c).length!==p.counts[2]||new Set(s.units.map(u=>u.id)).size!==p.counts[0])return false;
 const claims=[];
 for(const u of s.units){
  const r=p.rows[u.id],members=u.historicalHouseholdMemberCodes||[u.historicalHouseholdVillageCode];
  if(!r||u.county!==s.county||u.countyCode!==s.countyCode||u.sourceCode!==null||u.townCode!==r[0]||u.nameOfficial!==r[1]||u.unitType!==r[2]||u.stationIds?.length!==1||u.stationIds[0]!==r[3]||(m[u.id]??null)!==r[4]||JSON.stringify(c[u.id]??null)!==JSON.stringify(r[5])||JSON.stringify(u.referenceMemberNames)!==JSON.stringify(r[6])||JSON.stringify(members)!==JSON.stringify(r[7])||members.some(k=>!k.startsWith(u.townCode)))return false;
  claims.push(...members);
 }
 return claims.length===22&&new Set(claims).size===22;
}
function matsuEarlyPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedMatsuEarly(s))return pending;
 const p=matsuEarlySpec[s.year],file='assets/village-history/2011-01-01/09007-2001-legislative-reference.json',hash='9ccd249742497dd5f4adfc930b47577a6001a804a400cac879768e5ccd4f55d1';
 const v=registry.versions?.find(q=>q.version===p.version&&q.date==='2011-01-01'&&q.available===true&&q.status==='historical_reference'&&q.exactElectionDayBoundary===false);
 if(!v||v.sha256!=='1bf22f9f8690b889f5c5b93932b2939a75634fa4d6c90813741dc978494f4522'||v.countyFiles?.['09007']!==file||v.renderSHA256ByCounty?.['09007']!==hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[file],source:v.source,sha256:hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function matsuEarlyMatches(s,features){
 const out=new Map();if(!checkedMatsuEarly(s))return out;const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const f=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(u.unitType==='village'&&f&&f.nameOfficial===u.referenceMemberNames[0]&&f.county===s.county&&f.townId===u.townCode&&f.townOfficial===u.townOfficial&&f.d)out.set(u.id,f);}
 return out;
}
function matsuEarlyCombined(s,features){
 const out=new Map();if(!checkedMatsuEarly(s))return out;const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units.filter(u=>u.unitType==='combined')){
  const ids=s.historicalReferenceScope.combinedCodes[u.id];if(!ids)continue;const names=u.referenceMemberNames,members=ids.map(id=>byId.get(id));
  if(members.length!==names.length||members.some((f,i)=>!f||!f.d||f.county!==s.county||f.townId!==u.townCode||f.townOfficial!==u.townOfficial||f.nameOfficial!==names[i]))continue;
  const box=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...members.map(f=>f.box[i])));
  out.set(u.id,{id:u.id,county:u.county,town:u.town,name:u.name,box,center:members[0].center,labelAnchor:members[0].labelAnchor,memberIds:ids,d:members.map(f=>f.d).join(' ')});
 }
 return out;
}
'''
core=core[:at]+s+core[at:]
for suffix in ['Plan(registry,s)','Matches(s,features)','Combined(s,features)']:
 before=" if(s?.coverageScope==='matsu2001_official_station_scope_corrected')return matsu2001"+suffix+";"
 assert before in core
 core=core.replace(before,before+"\n"+before.replace('matsu2001_official_station_scope_corrected','matsu1995_1998_official_station_scope_corrected').replace('matsu2001','matsuEarly'))
(p/'history-village-core-early-candidate.js').write_text(core)
reg=json.loads((r/'assets/village-geography.json').read_text())
v=next(x for x in reg['versions'] if x['version']==base+'2001-lienchiang-regional-corroborated')
entries=[]
for year in [1995,1998]:
 y=spec[year];entries.append(dict(v,version=y['version'],electionScope={y['electionDate']:{'legislative':['regional']}},displayDate=f'2011-01（{year}连江区域民代历史参考）',notes='当届纸本整组范围及官方历史别名核对；六村参考图重叠，整组仅票表；非法律界、不得拆票。'))
(p/'early-registry-candidate.json').write_text(json.dumps(entries,ensure_ascii=False,indent=2)+'\n')
