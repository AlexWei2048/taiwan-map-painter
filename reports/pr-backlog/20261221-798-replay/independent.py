from pathlib import Path
import json,csv,gzip,hashlib,collections,sys
D=json.load(open(sys.argv[1]))
read=lambda x:json.load(open(x))
J=json.load(gzip.open('original-village-units.json.gz','rt'))
keys=['registered_voters','ballots_cast','valid_votes','invalid_votes']
pp=read('sources-special.json')
result={}
for d,e,tag in [(12,'plains','平地'),(13,'mountain','山地')]:
 cid=f'council:67000:{d}';v=[r for r in J if r['contestId']==cid]
 p=Path(tag+'原住民議員.csv'); assert hashlib.sha256(p.read_bytes()).hexdigest()==pp[str(p)]['sha256']
 official={(r['number']):r['candidateId'] for r in D['rows'] if r['level']=='district' and r['candidateId'].startswith(cid+':')}
 source={};towns=collections.defaultdict(collections.Counter)
 for idx,x in enumerate(csv.DictReader(p.open(encoding='utf-8-sig')),2):
  if x['選區']!=f'臺南市第{d:02d}選舉區':continue
  assert x['縣市']=='臺南市' and x['屆期']=='2026'
  t,n,k=x['鄉鎮市區'],x['村里'],official[x['號次']]
  z=(t,n,k); assert z not in source
  source[z]=(int(x['得票數']),idx)
  towns[t][k]+=int(x['得票數'])
 assert len(source)==len(v)*2
 for x in v:
  assert len(x['memberVillages'])==1 if x['unit']=='village' else len(x['memberVillages'])>1
  assert set(x['candidateVotes'])==set(official.values())
  for k,n in x['candidateVotes'].items():
   assert source.pop((x['town'],x['rawVillageLabel'],k))==(n,x['candidateSource']['rows'][k])
  f=x.get('fullyMappedStatistics')
  if f:
   assert sum(x['candidateVotes'].values())==f['valid_votes']
   assert 0<=f['valid_votes']+f['invalid_votes']==f['ballots_cast']<=f['registered_voters']
 assert not source
 votes=sum(towns.values(),collections.Counter())
 expected={r['candidateId']:r['votes'] for r in D['rows'] if r['level']=='district' and r['candidateId'].startswith(cid+':')}
 assert all(votes[k]==n for k,n in expected.items())
 cont=next(c for c in D['contests'] if c['contest_id']==cid)
 assert sum(votes.values())==cont['valid_votes']
 groups=collections.Counter(x['unit'] for x in v)
 st=collections.Counter(x['unit'] for x in v if x.get('fullyMappedStatistics') is not None)
 result[e]={'contestId':cid,'sourceDigest':pp[str(p)]['sha256'],'townCount':len(towns),'candidateVotes':dict(votes),'unitCounts':dict(groups),'scopeVotes':{k:sum(sum(r['candidateVotes'].values()) for r in v if r['unit']==k) for k in groups},'fullStatisticsUnitsInResearchOnly':dict(st),'unitsOfUnresolvedMapping':sum(x['mappingStatus']=='partial_or_unresolved_mapping' for x in v)}
print(json.dumps(result,ensure_ascii=False,indent=2))
