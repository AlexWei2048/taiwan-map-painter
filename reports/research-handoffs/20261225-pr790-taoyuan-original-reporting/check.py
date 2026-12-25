import collections, gzip, json, zipfile, xlrd, re, hashlib
from pathlib import Path
def N(s):return int(str(s).replace(',','').strip())
def prior_key(x):return x['contestId'],x['town'],tuple(sorted(x['memberVillages']))
def formal_key(x):return x['contestId'],x['townOfficial'],tuple(sorted(x['originalMembers']))
root=Path(__file__).parent
original=json.load(gzip.open(root/'original.gz','rt'))
formal=[u for f in ['plains.json','mountain.json'] for u in json.load(open(root/f))['units']]
F={formal_key(x):x for x in formal}
print('existing',len(formal),len(F))
z=zipfile.ZipFile(root/'all.zip');member=next(n for n in z.namelist() if '68000' in n and '3-2' in n);book=xlrd.open_workbook(file_contents=z.read(member));D=collections.defaultdict(list)
for sheet in book.sheets()[-2:]:
 district=int(re.search(r'\d+',sheet.name).group());contest=f'council:68000:{district:02d}';count=6 if district==13 else 8
 cands=[x for x in json.load(open('history-2026.json'))['candidacies'] if x['contest_id']==contest];byNum={int(x['ballot_number']):x for x in cands};assert len(byNum)==count
 for j in range(count):
  head=sheet.cell_value(2,3+j).split('\n');assert int(head[0])==j+1 and head[1]==byNum[j+1]['candidate_name_official'],(head,byNum[j+1])
 town=None;last=None;rows=[]
 for i in range(5,sheet.nrows):
  a=sheet.row_values(i);t,label,station=map(lambda x:str(x).strip(),a[:3])
  if t and not station:town=t;last=None
  if station.isdigit():
   assert town and label
   n=[N(v) for v in a[3:3+count+7]]
   v={byNum[j+1]['candidacy_id']:n[j] for j in range(count)};st=dict(zip(['valid_votes','invalid_votes','ballots_cast','registered_voters'],[n[count],n[count+1],n[count+2],n[count+6]]))
   assert sum(v.values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast'] and st['registered_voters']>=st['ballots_cast']
   last=dict(contestId=contest,town=town,station=station.zfill(4),originalLabelLines=[label],rows=[i+1],votes=v,statistics=st,sheet=sheet.name)
   rows.append(last)
  elif label and not station and not t:
   assert last is not None and all(not str(v).strip() for v in a[3:]),(i,a)
   last['originalLabelLines'].append(label);last['rows'].append(i+1)
 for v in rows:
  names=tuple(sorted(x for x in re.split(r'、', ''.join(v['originalLabelLines'])) if x))
  D[v['contestId'],v['town'],names].append(v)
 print(sheet.name,len(rows),len({r['station'] for r in rows}),sum(r['statistics']['valid_votes'] for r in rows))
def agg(rows,k):
 return {a:sum(x[k][a] for x in rows) for a in rows[0][k]}
ready=[];held=[];zero=[];adopted=[]
for o in original:
 if o['fullyMappedStatistics'] is None:continue
 key=prior_key(o);rows=D.get(key,[]);reason=[]
 if key in F:reason.append('already formal')
 if not rows:reason.append('exact original label absent')
 if rows:
  previous=set(o['mappedStationNumbers']);current={x['station'] for x in rows};extra=[x for x in rows if x['station'] not in previous]
  if previous-current or any(any(x['statistics'].values()) or any(x['votes'].values()) for x in extra):reason.append('station set differs with nonzero or missing station')
 if rows and agg(rows,'votes')!=o['candidateVotes']:reason.append('candidate votes differ')
 if rows and agg(rows,'statistics')!=o['fullyMappedStatistics']:reason.append('statistics differ')
 if reason:held.append([key,reason]);continue
 # exclude exact per-contest station overlap with currently published original groups
 fstation={r['stationNumber'] if 'stationNumber' in r else r.get('station') for x in formal if x['contestId']==o['contestId'] for r in x['stationEvidence']}
 if {x['station'] for x in rows}&fstation:held.append([key,['existing station overlap']]);continue
 ready.append(dict(original=o,stationEvidence=rows))
print('accepted',len(ready), collections.Counter(x['original']['electorate'] for x in ready),'held',len(held),collections.Counter(r for x,rs in held for r in rs),'groups',sum(len(x['original']['memberVillages'])>1 for x in ready),'positive',sum(x['original']['fullyMappedStatistics']['valid_votes']>0 for x in ready))
print('held examples',held[:20]);json.dump(dict(ready=ready,held=held,originalWorkbook=member,workbookSha256=hashlib.sha256(z.read(member)).hexdigest(),archiveSHA256=hashlib.sha256((root/'all.zip').read_bytes()).hexdigest()),open(root/'candidate.json','w'),ensure_ascii=False)
