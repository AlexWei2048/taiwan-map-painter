import json,xlrd,gzip,hashlib,collections,pathlib
p=pathlib.Path('cec.xls.gz');raw=gzip.decompress(p.read_bytes());h=hashlib.sha256(raw).hexdigest();assert h=='6c13e69e43e10e5134ffd435e9a6ca612c752c8ff1c827fd6b03d07feb23d22c';w=xlrd.open_workbook(file_contents=raw);cnt=collections.Counter();used=set();num=lambda v:int(str(v).replace(',',''))
for b in ['plains','mountain']:
 s=json.load(open(b+'.json'));P={x['reportingKey']:x for x in json.load(open('reporting-'+b+'.json'))['units']};assert len(P)==len(s['units'])==139
 for u in s['units']:
  a=P[u['sourceReportingKey']];v=collections.Counter();f=collections.Counter()
  for e in a['stationEvidence']:
   sh=w.sheet_by_name(e['sheet']);headers=sh.row_values(2);lookup={str(c['number']):c['id'] for c in s['candidates'] if c['contestId']==u['contestId']};cids={i:lookup[z.split('\n')[0]] for i,z in enumerate(headers) if i>=3 and z and z.split('\n')[0].isdigit()};N=len(cids);row=sh.row_values(e['rows'][0]-1);assert str(row[2]).zfill(4)==e['station'],(row[2],e);assert row[1]==u['nameOfficial'],(row[1],u['nameOfficial']);key=(e['sheet'],e['station']);assert key not in used;used.add(key)
   for i,k in cids.items():v[k]+=num(row[i]);cnt['stationCandidateCells']+=1
   for k,i in [('valid_votes',3+N),('invalid_votes',4+N),('ballots_cast',5+N),('registered_voters',9+N)]:f[k]+=num(row[i]);cnt['stationStatistics']+=1
  assert dict(v)==dict(u['votes']) and dict(f)==u['statistics'],(u['id'],v,f,u['statistics']);cnt['village']+=1;cnt['candidateCells']+=len(u['votes']);cnt['statistics']+=4
 print(b,'groups',len(P))
print(cnt,'stations×ballot',len(used));assert len(used)==472;assert cnt['candidateCells']==799 and cnt['statistics']==1112
