import zipfile,csv,io,hashlib,json,sys
from pathlib import Path
from collections import defaultdict
if len(sys.argv)!=3:
 raise SystemExit("usage: replay_cec_2023plus_village_preflight.py <pinned-project-checkout> <evidence-dir-with-cec-votedata.zip>")
site=Path(sys.argv[1]); D=Path(sys.argv[2])
archive=D/'cec-votedata.zip'; z=zipfile.ZipFile(archive)
sha=lambda b:hashlib.sha256(b).hexdigest()
zh=sha(archive.read_bytes())
assert zh=='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'
normalize=lambda s:s.strip().replace('臺','台')
number=lambda value:int(value.strip().replace(',',''))
contests=json.loads((site/'assets/history-by-elections.json').read_text())['contests']
existing={}
for p in (site/'assets/historical-by-election-returns').glob('*village*.json'):
 j=json.loads(p.read_text())
 if j.get('contestId'):existing[j['contestId']]=p.name
out=[]
for n in z.namelist():
 if '鄉鎮市長及議員補選(2023年後)/' not in n or not n.endswith('/prof.csv'):continue
 filedir=n.rsplit('/',1)[0]; c=filedir+'/cand.csv'
 def read(member):
  b=z.read(member)
  for encoding in ('utf-8-sig','cp950','big5hkscs'):
   try:return list(csv.reader(io.StringIO(b.decode(encoding))))
   except UnicodeDecodeError:continue
  raise ValueError(member)
 meta=read(c)
 votes=read(n)
 assert meta[0][:3]==['號次','名字','政黨名稱']
 ordered=[(int(r[0]),r[1],r[2]) for r in meta[1:]]
 size=len(ordered)
 assert [i for i,_,_ in ordered]==list(range(1,size+1))
 f=3+size
 assert votes[0][:3]==['行政區別','村里別','投開票所別'] and all(votes[0][f+i].startswith(k) for i,k in [(0,'有效票數'),(1,'無效票數'),(2,'投票數'),(6,'選舉人數')])
 by=defaultdict(lambda:[0]*(size+4)); stations=set(); printed=[]; complex_scope=set()
 for r in votes[1:]:
  town,village,station=map(normalize,r[:3]); ns=int(station)
  values=[*map(number,r[3:f]),*[number(r[f+i]) for i in [6,2,0,1]]]
  a,b,v,iv=values[-4:]
  assert ns not in stations and min(values)>=0 and sum(values[:-4])==v and v+iv==b<=a
  stations.add(ns)
  key=(town,village)
  if not village.endswith(('村','里')) or any(q in village for q in (',','、','及','(','（','?','','�','／')):
   complex_scope.add(key)
  for i,x in enumerate(values):by[key][i]+=x
  printed.append([town,village,ns,values])
 if stations!=set(range(min(stations),1+max(stations))): print('NONCONTIGUOUS STATIONS',filedir,len(stations),min(stations),max(stations))
 totals=[sum(u[i] for u in by.values()) for i in range(size+4)]
 keys=['electorate','ballots','valid','invalid']
 def typ(x):return 'council' if '議員' in x else 'township'
 year=filedir.rsplit('/',1)[-1][:4]
 matches=[]
 for q in contests:
  if q['office']!=typ(filedir.rsplit('/',1)[-1]) or not q['date'].startswith(year):continue
  cand=sorted(q.get('candidates') or [],key=lambda x:x['number'])
  if [d['votes'] for d in cand]!=totals[:-4]:continue
  if [q.get('turnout',{}).get(k) for k in keys]!=totals[-4:]:continue
  matches.append(q)
 name=filedir.split('/')[-1]
 if len(matches)!=1:
  print('HOLD',name,len(printed),len(by),len(complex_scope),len(matches));continue
 match=matches[0]; scope=match.get('id','')
 tv={'宜蘭縣議會':0,'新竹縣議會':1,'臺中市議會':2}
 tvpath=next((D/f'tv{i}.csv' for s,i in tv.items() if s in name),None)
 sibling=None
 if tvpath and tvpath.is_file():
  tvdict=defaultdict(dict)
  for row in csv.DictReader(io.StringIO(tvpath.read_text(encoding='utf-8-sig'))):
   k=(normalize(row['鄉鎮市區']),normalize(row['村里']))
   no=int(row['號次']); assert no not in tvdict[k];tvdict[k][no]=int(row['得票數'])
  tx={k:[row[i] for i in range(1,size+1)] for k,row in tvdict.items()}
  ox={k:row[:-4] for k,row in by.items()}
  sibling={'sha256':sha(tvpath.read_bytes()),'matchedPrintedGroups':sum(ox.get(k)==v for k,v in tx.items()),'groups':len(tx),'sameTotals':all(sum(x[i] for x in tx.values())==totals[i] for i in range(size)),'geographyIsDerivative':True}
 cand=[(x['number'],x['name']) for x in sorted(match['candidates'],key=lambda q:q['number'])]
 detail={'contestId':scope,'existingVillageAsset':existing.get(scope),'sourceDirectory':filedir,'members':[(x,sha(z.read(x))) for x in (c,n)],'ballot':ordered,'candidateLabelsMatch':[normalize(x[1])==normalize(y[1]) for x,y in zip(cand,ordered)],'stations':len(stations),'officialLabels':len(by),'complexLabels':len(complex_scope),'sameTotals':True,'totals':totals,'turnoutFieldOrder':keys,'overlapWithTaiwanVotes':sibling,'publicationStatus':'existing-map-replay-only' if scope in existing else ('hold-cross-village-official-units-no-chop' if complex_scope else 'preflight-only-not-published'),'units':[{'townName':k[0],'villageOrCombinedLabelAsPrinted':k[1],'ballotVotes':u[:-4],'turnout':dict(zip(keys,u[-4:])),'combinedOrUnreadable':k in complex_scope} for k,u in sorted(by.items())]}
 out.append(detail)
 print(name,scope,len(printed),len(by),len(complex_scope),detail['existingVillageAsset'],sibling)
(D/'cec-next-preflight.json').write_text(json.dumps({'schemaVersion':1,'sourceUrl':'https://data.cec.gov.tw/選舉資料庫/votedata.zip','archiveSha256':zh,'productionIncrement':False,'cases':out},ensure_ascii=False,indent=2)+'\n')
