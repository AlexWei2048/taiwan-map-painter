import json,collections,hashlib,zipfile,csv,gzip
from pathlib import Path
M=Path('main');L=Path('live');J=lambda p:json.loads(p.read_bytes());B=lambda b:hashlib.sha256(b).hexdigest();P=J(M/'assets/village-precincts/2026-mayor-five-city-regional.json');Z=zipfile.ZipFile('original/all.zip');assert B(Path('original/all.zip').read_bytes())==P['source']['sha256'];results={}
for c,o in P['source']['counties'].items():
 w=o['originalWorkbook'];b=Z.read(w['member']);assert B(b)==w['sha256'];s=J(M/f'assets/village-elections/2026-mayor-regional/{c}.json');d=collections.defaultdict(list)
 for r in P['stations']:
  if r['countyCode']==c:d[r['unitId']].append(r)
 assert len(d)==len(s['units'])==o['villagesReconciled'];assert len({r['station'] for rs in d.values() for r in rs})==o['stationRows'];
 for u in s['units']:
  rs=d[u['id']];assert sorted(r['station'] for r in rs)==sorted(u['stationIds']);v=collections.Counter();t=collections.Counter()
  for r in rs:v.update({x[0]:x[2] for x in r['votes']});t.update(r['statistics'])
  assert dict(v)==dict(u['votes']) and dict(t)==u['statistics'],u['id']
 results[c]={'villages':len(d),'stationRows':o['stationRows'],'originalWorkbook':w,'memberCRC32':format(Z.getinfo(w['member']).CRC,'08x'),'memberBytes':len(b)}
print(json.dumps(results,ensure_ascii=False))
S={(r['countyCode'],r['station']):r for r in P['stations']}; scopes={}; sets={}
for d in (M/'sources/history-expansion/research').glob('2026-*mayor*'):
 for f in d.glob('*candidate-votes.csv.gz'):
  a=f.name.replace('-candidate-votes.csv.gz','');g=d/(a+'-station-controls.csv.gz');rows=list(csv.DictReader(gzip.open(f,'rt'))); ctrl=list(csv.DictReader(gzip.open(g,'rt')));k=set()
  for x in rows:
   q=S[x['county_code'],x['station']];assert q['sourceRow']==int(x['source_excel_row']);assert (x['candidate_id'],int(x['ballot_number']),int(x['votes'])) in [tuple(v[:3]) for v in q['votes']];k.add((x['county_code'],x['station']))
  for x in ctrl:
   q=S[x['county_code'],x['station']];assert q['sourceRow']==int(x['source_excel_row']) and q['unitId']==x['baseline_village_unit_id'] and q['townOfficial']==x['town_original'];assert q['statistics']=={n:int(x[n]) for n in P['statisticsFields']}
  assert k=={(x['county_code'],x['station']) for x in ctrl};sets[a]=k;scopes[a]={'stations':len(k),'voteCells':len(rows),'statisticsFields':len(ctrl)*4,'townOfficial':sorted(set(x['town_original'] for x in ctrl))}
assert ('63000','0929') not in sets['taipei'];assert not sets['seven-district']&sets['64000'];assert len(sets['seven-district']|sets['64000'])==2089
print(json.dumps(scopes,ensure_ascii=False))
