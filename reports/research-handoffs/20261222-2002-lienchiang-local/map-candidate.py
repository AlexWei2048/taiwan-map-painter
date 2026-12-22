from pathlib import Path
import json,hashlib
p=Path(__file__).parent
r=p.parent/'repo'
core=(r/'history-village-core.js').read_text()
a=core.index('const matsu2001Spec=');b=core.index('function checkedEarlyLegislative',a)
old=core[a:b]
oldspec=json.loads(old.split('Object.freeze(',1)[1].split(');',1)[0])
new={k:v for k,v in oldspec.items() if k!='rows'}
new['version']='atlas-segis-201101-2002-lienchiang-local-corroborated'
for o in ['council','township']:
 s=json.loads((p/(o+'-candidate.json')).read_text());rows={}
 for u in s['units']:
  uid=u['id'];rows[uid]=[u['townCode'],u['nameOfficial'],u['unitType'],u['stationIds'][0],s['historicalReferenceScope']['unitCodes'].get(uid),s['historicalReferenceScope']['combinedCodes'].get(uid)]
 new[o]=rows
body=old[old.index('function checkedMatsu2001'):].replace('Matsu2001','Matsu2002').replace('matsu2001','matsu2002')
body=body.replace("s?.year!==2001||s.electionDate!=='2001-12-01'||s.office!=='legislative'","s?.year!==2002||s.electionDate!=='2002-01-26'||!['council','township'].includes(s.office)").replace('s.units.length!==9||Object.keys(m).length!==3||Object.keys(c).length!==5||new Set(s.units.map(u=>u.id)).size!==9','s.units.length!==8||Object.keys(m).length!==1||Object.keys(c).length!==6||new Set(s.units.map(u=>u.id)).size!==8').replace('p.rows[u.id]','p[s.office][u.id]')
patch='// 2002 local results: separate ballots, same explicitly printed village allocation.\nconst matsu2002Spec=Object.freeze('+json.dumps(new,ensure_ascii=False,separators=(',',':'))+');\n'+body
core=core[:b]+patch+core[b:]
for suffix in ['Plan(registry,s)','Matches(s,features)','Combined(s,features)']:
 before=" if(s?.coverageScope==='matsu2001_official_station_scope_corrected')return matsu2001"+suffix+";"
 assert before in core
 core=core.replace(before,before+"\n"+before.replace('matsu2001','matsu2002'))
(p/'history-village-core.candidate.js').write_text(core)
reg=json.loads((r/'assets/village-geography.json').read_text())
v=next(x for x in reg['versions'] if x['version']==oldspec['version'])
v=dict(v,version=new['version'],electionScope={'2002-01-26':{'council':['regional'],'township':['regional']}})
# geometry unchanged, audit is tied to its exact fixed digest and date
(p/'registry-entry-candidate.json').write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
