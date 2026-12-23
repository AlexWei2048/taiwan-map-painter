import json,hashlib
from pathlib import Path
proof=json.load(open('geometry-proof.json'))
geom={x['id']:x for x in json.load(open('geometry.json'))}
P='reports/research-handoffs/20261224-changhua-combined-notice/'
date='2026-11-28'; workbook=proof['originalWorkbookSHA256']; src='783-original-notice-covered-20261224'
for b,d in [('plains','09'),('mountain','10')]:
 s=json.load(open('formal-'+b+'.json'));old=s['units'][:]; group={};existing={u['id'] for u in old};used={n for u in old for n in u['stationIds']};claims={p[0] for p in s['scopedReference']['unitCodes'].values()};towns={u['townOfficial']:u for u in old}
 for q in proof['accepted'][b]:
  name='、'.join(q['members']);town=q['town'];prototype=towns[town];id=f'{date}:council:10007:{d}:{town}:{name}';assert id not in existing and not used.intersection(q['stations']) and not claims.intersection(q['mapCodes']);existing.add(id);used.update(q['stations']);claims.update(q['mapCodes'])
  u={k:prototype[k] for k in ('county','countyOfficial','countyCode','town','townOfficial','townCode','townCodeStatus','districtCode','contestId','sourceCode','sourceCodeStatus','boundaryStatus','comparability','verification')}
  assert u['town']==geom[q['mapCodes'][0]]['town']
  u.update(id=id,name='、'.join(q['mapNames']),nameOfficial=name,unitType='combined' if len(q['members'])>1 else 'village',statistics=q['statistics'],votes=sorted(q['votes'].items()),stationIds=q['stations'],sourceRows=[i for rows in q['sourceRows'] for i in rows],stationEvidence=[dict(id=st,sourcePR=783,originalWorkbookSha256=workbook,worksheet=f'第{int(d)}選舉區',workbookRows=rs) for st,rs in zip(q['stations'],q['sourceRows'])],sourceId=src,sourceGrain='original_combined_village_reporting_unit' if len(q['members'])>1 else 'original_single_village_reporting_unit')
  if len(q['members'])>1:
   u['printedVillageLabels']=q['members'];group[id]=[[c,n,m] for c,n,m in zip(q['mapCodes'],q['mapNames'],q['members'])]
  else:s['scopedReference']['unitCodes'][id]=[q['mapCodes'][0],q['mapNames'][0]]
  s['units'].append(u)
 ref=s['scopedReference'];s['wholeGroupReference2026']={k:ref[k] for k in ('version','date','sha256','electionDayLegalBoundary')};s['wholeGroupReference2026'].update(kind='nlsc-2026-11-26-original-combined-return',unitCodes=group)
 s['acceptance']['noticeExtensionUnits']=len(proof['accepted'][b]);s['acceptance']['noticeExtensionEvidence']=P+'geometry-proof.json'
 s['provenance'].append({'id':src,'file':P+'geometry-proof.json','url':'https://web.cec.gov.tw/api/file/bf50f838-0df6-4915-917f-6745458e9fcb.pdf','sha256':'4b9454fe0eedeae3fa14c6a2534b86031ea3f75ba699230542ef43efe0decaf5','locator':'同版設所公告PDF、ODS合併儲存格及完整第9、10區原始工作簿逐所對帳','delivery':'official_original','access':'record'})
 s['verification']['decision']+=' 新增同票種原件明确覆盖的单村及整组合报，原票整组保留，不拆票；参考图不代表投票日法定边界。'
 Path('candidate-'+b+'.json').write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
 print(b,len(s['units']),len(s['scopedReference']['unitCodes']),len(group))
