import json,collections as C
from pathlib import Path
prefix='reports/research-handoffs/20261224-hsinchu-original-notice/'
geo=json.load(open('geometry-proof.json')); assert len(geo['records'])==145
for b,N in [('plains',73),('mountain',72)]:
 d=json.load(open(b+'.json'));p=json.load(open('verified-'+b+'.json'))
 assert len(p['accepted'])==N
 prior=list(d['units']); oldids={u['id']for u in prior};maps={v[0] for v in d['scopedReference']['unitCodes'].values()}
 station={(u['contestId'],s) for u in prior for s in u['stationIds']}
 for q in p['accepted']:
  c=q['contest'];u='2026-11-28:'+c+':'+q['town']+':'+q['name']
  assert u not in oldids and q['mapCode'] not in maps
  raw=next(x for x in geo['records'] if x['contest']==c and x['village']==q['name'] and x['town']==q['town'])
  assert raw['sourceValid'] and raw['renderValid'] and not(raw['rawOverlap'] or raw['invalidNeighbors'] or raw['renderOverlap'])
  ids=[s['station']for s in q['stations']]; assert not any((c,x) in station for x in ids)
  refs=[dict(id=x['station'],sourcePR=822,originalWorkbookSha256=p['originalWorkbookSha256'],worksheet='第'+str(int(c[-2:]))+'選舉區',workbookRows=x['rows'],officialNoticePage=q['initialNotice'][x['station']]['page'])for x in q['stations']]
  d['units'].append(dict(id=u,county='新竹县',countyOfficial='新竹縣',countyCode='10004',town=q['mapTown'],townOfficial=q['town'],townCode=q['townCode'],townCodeStatus='same_election_cec_directory',name=q['mapName'],nameOfficial=q['name'],sourceCode=None,sourceCodeStatus='same_election_cec_code_attached_as_scoped_reference',cecTownId=q['townCode'][-3:],districtCode=c[-2:],contestId=c,unitType='village',statistics=q['statistics'],votes=sorted(q['votes'].items()),stationIds=ids,stationEvidence=refs,sourceRows=sorted({r for x in q['stations']for r in x['rows']}),sourceId='822-official-notice-20261224',sourceGrain='original_single_village_reporting_unit',sourceReportingKey=q['reportingKey'],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
  d['scopedReference']['unitCodes'][u]=[q['mapCode'],q['mapName']]
  oldids.add(u);maps.add(q['mapCode']);station.update((c,x)for x in ids)
 d['provenance'].append(dict(id='822-official-notice-20261224',url=p['initialPdf'],file='sources/villages/2026-hsinchu-indigenous-original-notice/official-initial-notice.pdf',sha256=p['initialSha256'],locator='初始44页原住民村里及票种范围，五所修正公告不涉及新增单元；原票表与正式站级证据回放；回放证明见 '+prefix+'verified-'+b+'.json.gz',delivery='official_source_reconciliation',access='record'))
 d['coverage']['noticeExtensionRows']=N
 d['acceptance']['noticeExtensionUnits']=N
 d['acceptance']['noticeExtensionEvidence']=prefix+'verified-'+b+'.json.gz'
 assert len(d['units'])==(167 if b=='plains' else 176)
 Path('new-'+b+'.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
 print(b,len(d['units']),len(d['scopedReference']['unitCodes']))
