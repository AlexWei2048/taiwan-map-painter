import gzip,json,xlrd,re,unicodedata as U,hashlib
from pathlib import Path
import sys
from collections import Counter
root=Path(sys.argv[1])
G=lambda p:json.loads(gzip.decompress(Path(p+'.json.gz').read_bytes()))
J=lambda p:json.loads((root/p).read_bytes())
N=lambda x:U.normalize('NFC',x).strip()
A=lambda town,ns:(town,tuple(sorted(N(x) for x in ns)))
num=lambda x:int(str(x).replace(',','').strip())
K=('registered_voters','ballots_cast','valid_votes','invalid_votes')
def stat(a):
 w=list(map(num,a[:7])); assert w[0]+w[1]==w[2] and w[2]<=w[6]; return dict(zip(K,[w[6],w[2],w[0],w[1]]))
w=xlrd.open_workbook('ty.xls')
wb=hashlib.sha256(Path('ty.xls').read_bytes()).hexdigest()
git={p:hashlib.sha256(Path(p).read_bytes()).hexdigest() for p in ['original-village-units.json.gz','station-ballot-statistics.json.gz','reconciliation.json.gz']}
out={'schemaVersion':1,'source':{'archiveUrl':'https://vote.cec.gov.tw/home/assets/all.zip','archiveSha256':'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d','memberSha256':wb},'researchPR':790,'fixedHead':'817587cd010fc0dd8bd6bdb1496db3de432896e8','frozenSources':git,'ballots':{}}
for ballot,district in [('plains','13'),('mountain','14')]:
 cid='council:68000:'+district
 sh=w.sheet_by_name('第'+district+'選舉區');assert '桃園市議會議員選舉第'+district+'選舉區' in sh.cell_value(0,0)
 first=next(i for i,x in enumerate(sh.row_values(1)) if '有效票數' in str(x))
 src={x['ballot_number']:x for x in J('assets/history-2026.json')['candidacies'] if x['contest_id']==cid}
 cols=[]
 for h in sh.row_values(2)[3:first]:
  o,name,party=h.split('\n');assert re.sub(r'[（）() ]','',N(name))==re.sub(r'[（）() ]','',N(src[o]['candidate_name_official'])),(name,src[o]['candidate_name_official'])
  cols.append(src[o]['candidacy_id'])
 archived={r['station']:r for r in G('station-ballot-statistics') if r['contestId']==cid}
 prod={r['station']:r for r in J('assets/village-precincts/2026-council-'+ballot+'.json')['stations'] if r['contestId']==cid}
 official={};town=None;last=None;towns={}
 for i in range(5,sh.nrows):
  t,v,sid,*data=sh.row_values(i)
  if not any([t,v,sid,*data]):continue
  if t:town=t;last=None;towns[t]={'votes':dict(zip(cols,map(num,data[:len(cols)]),strict=True)),'stats':stat(data[len(cols):])};continue
  if not sid and not any(data) and v and last is not None:official[last]['labels'].append(v);official[last]['rows'].append(i+1);continue
  sid=sid.zfill(4);assert town and sid.isdecimal() and sid not in official
  z=dict(town=town,labels=[v],rows=[i+1],votes=dict(zip(cols,map(num,data[:len(cols)]),strict=True)),statistics=stat(data[len(cols):]))
  assert z['statistics']==archived[sid]['statistics']==prod[sid]['statistics'] and z['town']==archived[sid]['town'],(sid,z,archived[sid])
  assert sum(z['votes'].values())==z['statistics']['valid_votes']
  official[sid]=z;last=sid
 assert len(official)==len(archived)==len(prod)==1479
 for k in cols:assert sum(z['votes'][k] for z in official.values())==next(x['votes'] for x in src.values() if x['candidacy_id']==k)
 for t,o in towns.items():
  batch=[z for z in official.values() if z['town']==t]
  assert o['votes']=={k:sum(z['votes'][k] for z in batch) for k in cols}
  assert o['stats']=={k:sum(z['statistics'][k] for z in batch) for k in K}
 units=[x for x in G('original-village-units') if x['contestId']==cid]
 base=J('assets/village-precincts/2026-council-reporting-68000-'+ballot+'.json')['units']; old={A(r['townOfficial'],r['originalMembers']):r for r in base};assert len(base)==len(old)
 oldStations={x['station'] for u in base for x in u['stationEvidence']}
 accepted=[]; held=[]; reused=[]
 for u in units:
  if u['fullyMappedStatistics'] is None:continue
  idx=A(u['town'],u['memberVillages']);ids=u['mappedStationNumbers'];origins=[official[sid] for sid in ids]
  assert all(o['town']==u['town'] for o in origins)
  votes={k:sum(o['votes'][k] for o in origins) for k in cols};stats={k:sum(o['statistics'][k] for o in origins) for k in K}
  names={N(x) for r in origins for label in r['labels'] for x in re.split(r'[、，,\n]+',label) if x.strip()}
  z=dict(town=u['town'],members=u['memberVillages'],stationRows={s:official[s]['rows'] for s in ids},officialLabels=sorted(names),candidateVotes=votes,statistics=stats)
  z.update(nameExact=names==set(idx[1]),voteExact=votes==u['candidateVotes'],statisticsExact=stats==u['fullyMappedStatistics'],oldOverlap=bool(idx in old or set(ids)&oldStations))
  if z['oldOverlap'] and idx in old and old[idx]['candidateVotesControlOnly']==votes and old[idx]['statisticsAfter']==stats and z['voteExact'] and z['statisticsExact']:
   reused.append(z)
  elif z['oldOverlap'] or not(z['nameExact'] and z['voteExact'] and z['statisticsExact']):
   held.append(z)
  else:accepted.append(z)
 parsedMissing=[{k:u[k] for k in ['town','rawVillageLabel','memberVillages','sourceValidVotes','mappingStatus']} for u in units if u['fullyMappedStatistics'] is None and u['sourceValidVotes']]
 newIds=[i for u in accepted for i in u['stationRows']]; assert len(newIds)==len(set(newIds)) and not oldStations.intersection(newIds)
 out['ballots'][ballot]={'contestId':cid,'sameBallotStations':len(official),'officialParentStats':{k:sum(z['statistics'][k] for z in official.values()) for k in K},'townControls':len(towns),'townParents':towns,'unresolvedStations':[{ 'station':k, 'town':v['town'],'validVotes':v['statistics']['valid_votes']} for k,v in sorted(archived.items()) if v['scopeStatus']=='unresolved_ballot_scope'],'researchScopedUnits':len(units),'previousPrintedGroups':len(old),'previousIdentical':reused,'eligibleDisjoint':accepted,'held':held,'scopeMissingPositive':parsedMissing}
 print(ballot,len(units), len(accepted),sum(len(u['members'])==1 for u in accepted),len(reused),len(held),len(parsedMissing),sum(u['statistics']['valid_votes'] for u in accepted),len(cols)*len(accepted),4*len(accepted),'uncovered research positive',sum(u['sourceValidVotes'] for u in parsedMissing))
Path('taoyuan-790-workbook-preflight.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
