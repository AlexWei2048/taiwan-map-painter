from pathlib import Path
import json
p=Path(__file__).parent;repo=p.parent/'repo';core=(repo/'history-village-core.js').read_text()
a=core.index('function checkedMatsu1996');b=core.index('const matsuMayorSpec',a);src=core[a:b]
spec=json.load(open(p/'scope-evidence.json'))['spec']
src=src.replace('Matsu1996','MatsuLater').replace('matsu1996','matsuLater').replace('matsuLaterSpec[s?.office]',"matsuLaterSpec[[s?.year,s?.office,s?.ballot].join('-')]").replace('matsuLaterSpec[s.office]',"matsuLaterSpec[[s.year,s.office,s.ballot].join('-')]").replace("s.year!==1996||!['president','national-assembly'].includes(s.office)||s.ballot!=='regional'||","").replace('matsuLater_official_station_scope_corrected','matsu2004_2012_verified_whole_group_reference').replace('u.stationIds?.length!==1||u.stationIds[0]!==r[3]','u.originalReportingCode!==r[3]')
core=core[:b]+'const matsuLaterSpec=Object.freeze('+json.dumps(spec,ensure_ascii=False,separators=(',',':'))+');\n'+src+core[b:]
for suffix in ['Plan(registry,s)','Matches(s,features)','Combined(s,features)']:
 before=" if(s?.coverageScope==='matsu1996_official_station_scope_corrected')return matsu1996"+suffix+";"
 assert before in core
 core=core.replace(before,before+"\n"+before.replace('matsu1996_official_station_scope_corrected','matsu2004_2012_verified_whole_group_reference').replace('matsu1996','matsuLater'))
(p/'history-village-core-later-candidate.js').write_text(core)
reg=json.loads((repo/'assets/village-geography.json').read_text());v=next(x for x in reg['versions'] if x['version']=='atlas-segis-201101-2001-lienchiang-regional-corroborated');out=[]
for y in [2004,2008,2009,2012]:
 scope={}
 for key,z in spec.items():
  if int(key[:4])!=y:continue
  _,o,b=key.split('-',2);scope.setdefault(z['electionDate'],{}).setdefault(o,[]).append(b)
 d=dict(v);d.update(version=f'atlas-segis-201101-{y}-lienchiang-confirmed-combined',displayDate=f'2011-01（{y}连江整组合报历史参考）',electionScope=scope,notes='当届配置与原表组名一致；六村形状重叠组仅表；非当届法定边界。')
 out.append(d)
(p/'registry-later-candidate.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
