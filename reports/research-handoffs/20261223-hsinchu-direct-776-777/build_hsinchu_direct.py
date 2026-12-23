import json,pathlib
D=pathlib.Path('extra2026-candidate');p=json.load(open('hsinchu-direct-geometry-proof.json'));G={x['id']:x for x in json.load(open('extra2026-canonical/10004.json'))};proof='reports/research-handoffs/20261223-hsinchu-direct-776-777/proof.json'
assert all(x['sameVersionGeometrySafe'] for x in p['groups'])
for b in ('plains','mountain'):
 a=json.load(open('10004-'+b+'.json'));c=[x for x in p['groups'] if x['ballot']==b];old=len(a['units']);pins=a['scopedReference']['unitCodes']
 for x in c:
  cid='council:10004:'+str(x['district']);id=':'.join([a['electionDate'],cid,x['town'],x['name']]);assert id not in {u['id']for u in a['units']};f=G[x['refCode']];assert f['townId']==x['formalTownCode']
  assert len(x['archiveExactKeys'])==1 and not x['archiveOtherKeys']
  u=dict(id=id,county='新竹县',countyOfficial='新竹縣',countyCode='10004',town=f['town'],townOfficial=x['town'],townCode=f['townId'],townCodeStatus='same_election_cec_directory',name=f['name'],nameOfficial=x['name'],sourceCode=None,sourceCodeStatus='same_election_cec_code_attached_as_scoped_reference',cecTownId=f['townId'][-3:],districtCode=str(x['district']),contestId=cid,unitType='village',statistics=x['stats'],votes=sorted(x['votes'].items()),stationIds=[s['station']for s in x['stations']],stationEvidence=[{'id':s['station'],'sourcePR':776 if b=='plains'else 777,'originalWorkbookSha256':'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd','worksheet':'第'+str(x['district'])+'選舉區','workbookRows':s['rows']}for s in x['stations']],sourceRows=[r for s in x['stations']for r in s['rows']],sourceId='776-777-direct-20261223',sourceGrain='original_single_village_reporting_unit',sourceReportingKey=x['archiveExactKeys'][0],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  x['id']=id;x['displayName']=f['name'];x['displayTown']=f['town'];a['units'].append(u);pins[id]=[f['id'],f['name']]
 a['coverage']['directExtensionRows']=len(c)
 a['acceptance']['directExtensionUnits']=len(c);a['acceptance']['directExtensionEvidence']=proof
 a['provenance'].append({'id':'776-777-direct-20261223','file':proof,'url':'https://vote.cec.gov.tw/home/assets/all.zip','sha256':'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd','locator':'第12、13、14選舉區原印村里、逐所原件與正票專用轄區；僅同票種直接單村','delivery':'official_source_reconciliation','access':'record'})
 json.dump(a,open(D/('10004-'+b+'.json'),'w'),ensure_ascii=False,separators=(',',':'))
 print(b,old,len(a['units']),len(pins))
p['sourceWorkbook']={'archiveUrl':'https://vote.cec.gov.tw/home/assets/all.zip','archiveSha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d','workbookSha256':'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd','plainsTboxSha256':'cd16f53a4ab7d7a624fa51c65589bcf5e40cc4dad283f120616d94d244fc6045','mountainTboxSha256':'db4f6c7e26778474fe00742c08a4f74b9cb520edf461e1c7c1b48c01ab2037ba'}
p['held']=json.load(open('hsinchu-direct-screen.json'))['held']
json.dump(p,open(D/'hsinchu-proof.json','w'),ensure_ascii=False,indent=1)
