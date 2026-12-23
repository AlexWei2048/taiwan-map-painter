import json,pathlib
D=pathlib.Path('extra2026-candidate');p=json.load(open('taipei-combined-geometry-proof.json'));G={x['id']:x for x in json.load(open('extra2026-canonical/63000.json'))};assert all(x['sameVersionGeometrySafe']for x in p['groups']+p['zeros'])
proof='reports/research-handoffs/20261223-taipei-786-zero-groups/proof.json'
for b in ('plains','mountain'):
 a=json.load(open('63000-'+b+'.json'));c=[x for x in p['zeros']if x['ballot']==b];pins=a['scopedReference']['unitCodes'];gr=[x for x in p['groups']if x['ballot']==b];g={}
 for x in c:
  cid='council:63000:'+('07'if b=='plains'else'08');id=cid+':'+x['town']+':'+x['name'];assert id not in {u['id']for u in a['units']};f=G[x['refCode']];u=dict(id=id,county='台北市',countyOfficial='臺北市',countyCode='63000',town=f['town'],townOfficial=x['town'],townCode='source:2026-council:63000:'+x['town'],townCodeStatus='internal_source_key_not_official_code',name=f['name'],nameOfficial=x['name'],sourceCode=None,sourceCodeStatus='not_in_source_pending',districtCode=cid.rsplit(':',1)[1],contestId=cid,unitType='village',statistics=x['statistics'],votes=sorted(x['candidateVotes'].items()),stationIds=[],stationEvidence=[{'id':r['station'],'sourceFile':proof,'worksheet':'第'+str(int(cid.rsplit(':',1)[1]))+'選舉區','workbookRows':r['rows'],'originalPrintedZero':True}for r in x['rows']],sourceId='786-831-direct-zero-20261223',sourceGrain='original_single_village_reporting_unit',sourceReportingKey=x['reportingKey'],referenceMapIds=[f['id']],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  x['id']=id;x['displayName']=f['name'];x['displayTown']=f['town'];a['units'].append(u);pins[id]=[f['id'],f['name']]
 for x in gr:
  u=next(u for u in a['units']if u['id']==x['id']);assert x['members']==u['nameOfficial'].split('、');g[x['id']]=[[i[0],G[i[0]]['name'],n]for i,n in zip(x['codes'],x['members'])]
 a['wholeGroupReference2026']={'kind':'nlsc-2026-11-26-original-combined-return','version':'nlsc-2026-11-26','date':'2026-11-26','sha256':p['sourceSha256'],'electionDayLegalBoundary':False,'unitCodes':g}
 a['provenance'].append({'id':'786-831-direct-zero','file':proof,'url':'https://vote.cec.gov.tw/home/assets/all.zip','sha256':'d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612','locator':'臺北市縣表3-2第7／8選区18原印零所行；原印8组真实零，19组原票整组显示','delivery':'official_source_reconciliation','access':'record'})
 json.dump(a,open(D/('63000-'+b+'.json'),'w'),ensure_ascii=False,separators=(',',':'));print(b,len(a['units']),len(pins),len(g))
p['sourceWorkbook']={'url':'https://vote.cec.gov.tw/home/assets/all.zip','archiveSha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d','workbookSha256':'d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612'}
json.dump(p,open(D/'taipei-proof.json','w'),ensure_ascii=False,indent=1)
