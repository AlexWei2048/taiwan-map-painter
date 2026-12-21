import json,hashlib,gzip,xlrd,sys,re,unicodedata
from pathlib import Path
from collections import Counter
R=Path(sys.argv[1])
def J(f):return json.loads((R/f).read_bytes())
def sha(b):return hashlib.sha256(b).hexdigest()
w=gzip.decompress((R/'sources/history-expansion/research/2026-tainan-council-precinct-votes/cec-67000-council.xls.gz').read_bytes())
assert sha(w)=='e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047'
P='reports/pr-backlog/20261221-798-replay/printed-zero-withheld.json'
A='assets/village-precincts/2026-council-reporting-67000-plains-expanded.json'
S='assets/village-elections/2026-council-plains/67000.json'
F='assets/village-precincts/2026-council-plains.json'
p,a,s,f=J(P),J(A)['units'],J(S)['units'],J(F)['stations']
contest='council:67000:12'
stations={x['station']:x for x in f if x['contestId']==contest}
assert len(stations)==1563
sh=xlrd.open_workbook(file_contents=w,formatting_info=True).sheet_by_name('第12選舉區')
ai={(x['townOfficial'],x['originalMembers'][0]):x for x in a if len(x['originalMembers'])==1}
assert len(p)==len(a)==len(ai)==110
seen=set()
table=[]
held=[]
for x in p:
 town,unit=x['townOfficial'],x['unitAsPrinted']
 y=ai[town,unit]
 assert all(v==0 for v in x['candidateVotes'].values())
 assert y['candidateVotesControlOnly']==x['candidateVotes']
 aliases=set(y.get('rawOriginalMembers',[])+[unit])
 if y.get('priorCandidateSource')!=x['candidateSource']:
  assert unit=='石𥕢里' and set(y['taiwanVotesCsvRows'])==set(x['candidateSource']['rows'].values())
 assert len(y['statisticsAfter'])==4 and not any(y['statisticsAfter'].values())
 assert all(u['townOfficial']!=town or not set(u['printedVillageLabels'] if u['unitType']=='combined' else [u['nameOfficial']])&aliases for u in s)
 per=[]
 for e in y['stationEvidence']:
  sid=e['station']; z=stations[sid]
  i=e['rows'][0]-1
  assert sid not in seen and z['townOfficial']==town and z['sourceRow']==i+1
  seen.add(sid)
  labels=[sh.cell_value(j-1,1).strip() for j in e['rows']]
  assert labels==e['originalLabelLines'] and set(labels)<=aliases
  row=sh.row_values(i)
  assert int(sid)==int(row[2])
  values=dict(zip(('valid_votes','invalid_votes','ballots_cast','registered_voters'),[int(str(row[idx]).replace(',','')) for idx in (-8,-7,-6,-2)]))
  assert values==z['statistics'] and not any(values.values())
  # Explicit original workbook cells per candidate, not a sum/inferred zero.
  for cid,order,val,col in z['votes']:
   assert val==0 and int(sh.cell_value(i,ord(col)-65))==0 and cid in x['candidateVotes']
  assert len(z['votes'])==2
  per.append([sid,e['rows'],labels])
 overlap=[z['station'] for z in stations.values() if z['townOfficial']==town and z['station'] not in {e[0] for e in per} and {q.strip() for q in re.split('[、，,\n]', z['originalVillageLabel'])}&aliases]
 if overlap:held.append([town,unit,overlap])
 table.append([town,unit,per])
geo_bytes=Path(sys.argv[2]).read_bytes()
city_bytes=Path(sys.argv[3]).read_bytes()
assert sha(city_bytes)=='72d954b7067f0fdbd2c7fc6e3bf282cd063be8827a4a1645e008b08b83cdcb00'
features=[f['properties'] for f in json.loads(geo_bytes)['features']]
assert len(features)==650 and all(r['COUNTYCODE']=='67000' for r in features)
city=[l.split(',') for l in city_bytes.decode('utf-8-sig').splitlines()[1:]]
refs=[]
for town,unit,_ in table:
 hits=[p for p in features if p['TOWNNAME']==town and p['VILLNAME']==unit]
 if not hits and (town,unit)==('龍崎區','石𥕢里'):
  hit=[p for p in features if p['VILLCODE']=='67000300008' and p['TOWNNAME']==town and p['VILLNAME']=='石[曹]里' and p['TOWNCODE']=='67000300']
  assert len(hit)==1 and ['67000','67000300',unit,'67000300008'] in city
  hits=hit
 assert len(hits)==1,(town,unit,len(hits))
 refs.append([town,unit,hits[0]['VILLNAME'],hits[0]['VILLCODE']])
assert len({r[-1] for r in refs})==len(table)
out={'workbookSha256':sha(w),'files':{p:sha((R/p).read_bytes()) for p in (P,A,S,F)},'contest':contest,'recordCount':len(table),'stationCount':len(seen),'sameLabelOtherStations':held,'table':table,'referenceIdentityOnly':refs,'referenceSources':{'nlsc':{'url':'https://data.gov.tw/dataset/7438','date':'2026-11-26','geojsonSHA256':sha(geo_bytes)},'cityRegistry':{'url':'https://data.tainan.gov.tw/Resource/496ee2db-8883-486b-b947-1d7250ba5a26','SHA256':sha(city_bytes)}},'disposition':'candidate-only; zeroes reconcile as original reporting groups, not legal village scope or new votes'}
Path('tainan-zero-candidate-replay.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print({k:v for k,v in out.items() if k not in ('table','files','referenceIdentityOnly')})
