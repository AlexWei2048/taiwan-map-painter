"""Table-only loader candidate; explicit evidence appendix for printed zero rows lacking turnout."""
import collections,gzip,json,pathlib
r=pathlib.Path('.')
def read(f):return json.loads((r/f).read_text())
a=read('main26.json'); p=json.load(gzip.open('tp.gz','rt')); geo={v['id']:v for f in ['map1.json','map2.json'] for v in read(f) if v['id'].startswith('63000')}
keys=['registered_voters','ballots_cast','valid_votes','invalid_votes']
def write(f,v): (r/f).write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
rows=[]
for ballot,num,expected in [('plains','07',444),('mountain','08',441)]:
 cid='council:63000:'+num
 parent=next(c for c in a['contests'] if c['contest_id']==cid)
 cs={c['candidacy_id']:c for c in a['candidacies'] if c['contest_id']==cid}
 candidates=[dict(id=i,candidacyRef=i,contestId=cid,number=c['ballot_number'],name=c['candidate_name'],party=c['party_name'],gender=c['gender'],incumbent=c['incumbent_at_election'],officialElected=c['elected_official']) for i,c in cs.items()]
 units=[]
 for x in [z for z in p if z['contestId']==cid]:
  s=x.get('fullyMappedStatistics')
  refs=[geo[i] for i in x['referenceMapIds']]
  assert refs and len({g['town'] for g in refs})==1
  town=refs[0]['town']
  if s is None:
   assert set(x['candidateVotes'])==set(cs) and sum(x['candidateVotes'].values())==0
   rows.append(dict(contestId=cid,townOfficial=x['town'],nameOfficial=x['rawVillageLabel'],printedVotes=x['candidateVotes'],statistics=None,source=x['candidateSource']))
   continue
  kind='combined' if x['unit']=='combined_villages' else 'village'
  units.append(dict(id=cid+':'+x['town']+':'+x['rawVillageLabel'],county='台北市',countyOfficial='臺北市',countyCode='63000',town=town,townOfficial=x['town'],townCode='source:2026-council:63000:'+x['town'],townCodeStatus='internal_source_key_not_official_code',name='、'.join(g['name'] for g in refs) if kind=='village' else x['rawVillageLabel'],nameOfficial=x['rawVillageLabel'],unitType=kind,sourceCode=None,sourceCodeStatus='not_in_source_pending',memberSourceCodes=[],referenceMapIds=x['referenceMapIds'],districtCode=num,contestId=cid,statistics={k:s[k] for k in keys},votes=sorted(x['candidateVotes'].items()),stationIds=x['mappedStationNumbers'],sourceRows=x['candidateSource']['rows'],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 assert len(units)==expected
 assert all(sum(u['statistics'][k] for u in units)==parent[k] for k in keys)
 assert all(sum(dict(u['votes'])[c] for u in units)==x['votes'] for c,x in cs.items())
 gj=dict(schemaVersion=1,year=2026,electionDate='2026-11-28',nature='regular',office='council',ballot=ballot,countyCode='63000',county='台北市',mapRenderable=False,verification='source_and_parent_reconciled',provenance={'researchPR':786,'researchHead':'5abf8d40f1c930caaddbe0190bfefe4bb7407aed','assetsVerifiedAgainst':'26d91276138c7e53eaea32696f17b01d80b47171','zeroRowsAppendix':'taipei-printed-zero-missing-statistics.json','referenceIdsAreNotLegalGeometry':True},candidates=candidates,units=units)
 gj['sourceReview']=gj['provenance']
 src='sources/history-expansion/research/2026-taipei-special-council-village-returns/original-village-units.json.gz'
 gj['provenance']=[dict(file=src,url='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/5abf8d40f1c930caaddbe0190bfefe4bb7407aed/'+src,sha256='d624c6a15bc4969ecd303ee95d35f1fbc9983dcd69cd0072e74a1e0f5ceebcbf',access='record',locator='Original report units, checked against pinned parent and town totals',delivery='official_source_reconciliation',researchPR=786)]
 write('taipei-'+ballot+'.json',gj)
assert len(rows)==8
write('taipei-printed-zero-missing-statistics.json',dict(schemaVersion=1,meaning='Printed candidate zeros retained as evidence; lack of voting statistics is not zero.',rows=rows))
