#!/usr/bin/env python3
"""Build only Yunlin 2026 regular regional station candidates; stdout JSON, no production writes."""
import csv, hashlib, json, subprocess, sys
from collections import Counter,defaultdict
from pathlib import Path
office, *args=sys.argv[1:]
assert office in {'township','council'}
pdf,root=map(Path,args)
base='611307d54ecf108dd913fb5f5fe8e535f657eb06'
n,head,expected,checks,digest,table,marker=({
 'township':(699,'90be1f3bc581ec9d5b2aa04114b56c8ba112b8ef',1568,973,'a44e4aa80ea85ae85e47a0316bdbd6eae27ab3f63c70866d500588f1b8521358','縣表3-3','township:10009:'),
 'council':(700,'44ccd08e55cbdeb7d2d822fbae3058804d0fc12c',7150,4230,'193669e156b700ea1ebbc7ec06e4dcd2d6074c7784cfab28225db1ad24a20e59','縣表3-2','council:10009:')
})[office]
read=lambda p:json.loads(p.read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def rows(p):
 with p.open(newline='') as f: return list(csv.DictReader(f))
research=root/'sources/history-expansion/research'
d=research/f'2026-yunlin-{office}-precincts'
vfile=root/f'assets/village-elections/2026-{office}-regional/10009.json'
history=root/'assets/history-2026.json'
assert sha(vfile)==digest and sha(history)=='e674ec410d4998676ae6c9d205e22f7574f49e3a5b8f0dfca38377bff5e5be92'
subprocess.run([sys.executable,str(d/'verify.py'),str(pdf),str(history)],stdout=sys.stderr,check=True)
src=read(d/'ledger-entry.json')['source']
assert sha(pdf)==src['sha256']=='2c8424c927872bcdcd7148b99321f9e6c46781652575c2a03ae254ed74c56a2f'
source_pdf=src.get('pdf') or src.get('url'); assert source_pdf and source_pdf.startswith('https://web.cec.gov.tw/api/file/')
known_files=sorted((root/'assets/village-precincts').glob(f'2026-{office}-regional*.json'))
assert len(known_files)>=(4 if office=='township' else 3)
for b in known_files:
 for x in read(b).get('stations',[]):
  assert x.get('countyCode')!='10009' and not x.get('contestId','').startswith(marker),('already published',b)
def unique(items,key):
 a={}
 for x in items:
  k=key(x);assert k not in a,k;a[k]=x
 return a
scopes=unique(rows(research/'2026-yunlin-precinct-scope/general-village-reference.csv'),lambda x:x['precinct'])
v=read(vfile); assert (v['office'],v['ballot'],v['countyCode'],v['electionDate'])==(office,'regional','10009','2026-11-28')
units={}
for u in v['units']:
 assert u['sourceId']==str(n) and u['sourceGrain']=='explicit_station_village_mapping'
 for s in u['stationIds']:
  assert s not in units;units[s]=u
hids=unique((x for x in read(history)['candidacies'] if x['contest_id'] in {u['contestId'] for u in v['units']}),lambda x:(x['contest_id'],int(x['ballot_number'])))
cids={k:x['candidacy_id'] for k,x in hids.items()}
ids=read(d/'candidate-key.json')
if office=='township':
 decoded={(c['contest_id'],v['ballot_number']):v['candidacy_id'] for c in ids.values() for v in c['candidates']}
 chunks=[(None,rows(d/'precincts.csv'))]
else:
 decoded={(marker+f'{int(k.split(":")[0]):02}',v['ballot_number']):v['candidacy_id'] for k,v in ids.items() if int(k.split(':')[0])<=6}
 chunks=[(marker+f'{i:02}',rows(d/f'd{i}-precincts.csv')) for i in range(1,7)]
assert decoded==cids
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
out=[];seen=set(); sums=defaultdict(Counter)
for district,chunk in chunks:
 for r in chunk:
  s=r['precinct'];assert s not in seen;seen.add(s);u=units[s];c=district or r['contest_id'];mp=scopes[s]
  label=r.get('village_original',r.get('source_village_scope'))
  assert u['contestId']==c and u['townOfficial']==r['town_original']==mp['town_original'],s
  assert u['nameOfficial']==label==mp['village_original'] and int(s) in u['sourceRows'],s
  vote={int(k[5:]):int(w) for k,w in r.items() if k.startswith('vote_') and w!=''}
  assert set(vote)=={k[1] for k in decoded if k[0]==c}
  st={k:int(r[k]) for k in fields}
  assert sum(vote.values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
  sums[u['id']].update(st);sums[u['id']].update({decoded[c,i]:x for i,x in vote.items()})
  page=int(r.get('page',r.get('pdf_first_page')));p2=int(r.get('pdf_page_with_statistics',page))
  loc=dict(url=source_pdf.split('#')[0],sha256=src['sha256'],table=table,station=s)
  out.append(dict(countyCode='10009',contestId=c,station=s,townOfficial=u['townOfficial'],townCode=u['townCode'],
   existingVillageId=u['id'],scopeStatus='already_published_same_ballot_station_reference',villageOriginal=label,statistics=st,
   statisticsSource={**loc,'pdfPage':p2},
   votes=[dict(candidateId=decoded[c,i],number=i,votes=w,source={**loc,'pdfFirstPage':page,'pdfStatisticsPage':p2,'printedBallotNumber':i}) for i,w in sorted(vote.items())],
   ballotAccountingResearchOnly={k:int(r[k]) for k in ('issued_not_cast','issued','unused')}))
assert seen==set(units)==set(scopes) and len(out)==638 and len(sums)==392
assert sum(len(r['votes']) for r in out)==expected
assert sum(len(u['votes']) for u in v['units'])==checks
for u in v['units']: assert sums[u['id']]==Counter({**u['statistics'],**dict(u['votes'])}),u['id']
result=dict(schemaVersion=1,status='candidate_not_production',baselineMain=base,date='2026-11-28',office=office,ballot='regional',county='云林县',countyCode='10009',
 noNewVillageMapping=True,source=dict(pr=n,head=head,mappingPR=701,pdf=source_pdf,sha256=src['sha256'],table=table),
 primary=dict(cec='record',nccu='unchecked',taiwanvotes='unchecked'),stationRows=len(out),voteCells=expected,statisticsFields=2552,existingVillageUnitsVerified=392,
 newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,stations=out)
print(json.dumps(result,ensure_ascii=False,separators=(',',':')))
