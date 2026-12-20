# Invocation: python scripts/replay_2009_miaoli_d1_villages.py <pinned base checkout> <CEC ZIP> <temporary output>
# Rebuilds direct village subtotals only; precinct data are not published or allocated.
from pathlib import Path
import json,csv,io,zipfile,collections,hashlib,sys
site=Path(sys.argv[1]); src=Path(sys.argv[2]); out=Path(sys.argv[3]); out.mkdir(parents=True,exist_ok=True)
h=lambda b:hashlib.sha256(b).hexdigest()
assert h(src.read_bytes())=='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'
C=json.loads((site/'assets/history-by-elections.json').read_text())['contests']; Z=zipfile.ZipFile(src)
fields=['electorate','ballots','valid','invalid']
def decode(b):
 for e in ['utf-8-sig','cp950','big5hkscs']:
  try:return list(csv.reader(io.StringIO(b.decode(e))))
  except UnicodeDecodeError:pass
 raise ValueError('source encoding')
def uniq(a):
 d={}
 for k,v in a:
  assert k not in d,(k,'duplicate source key')
  d[k]=v
 return d
def norm(s):return s.replace('臺','台').strip()
def fieldsOf(v):return {k:int(v[i]) for k,i in zip(fields,[9,8,6,7])}
def data(units):
 return [*[sum(u['ballotVotes'][i] for u in units) for i in range(len(units[0]['ballotVotes']))],*[sum(u['turnout'][k] for u in units) for k in fields]]
def expected(r):return [*[x['votes'] for x in sorted(r['candidates'],key=lambda x:x['number'])],*[r['turnout'][k] for k in fields]]
old={}
for p in (site/'assets/historical-by-election-returns').glob('*village*.json'):
 j=json.loads(p.read_text())
 if j.get('contestId') and 'units' in j:old[j['contestId']]=j
good=[]
for f in sorted(n.rsplit('/',1)[0] for n in Z.namelist() if '立委補選' in n and n.endswith('/2009苗栗縣1/elbase.csv')):
 try:
  members=[f+'/'+k+'.csv' for k in ['elbase','elctks','elprof','elcand']]
  blobs=[Z.read(n) for n in members]
  base,tickets,prof,cand=map(decode,blobs)
  a=sorted((int(r[5]),r[6].strip()) for r in cand)
  matches=[c for c in C if c['office']=='legislative' and sorted((x['number'],norm(x['name'])) for x in (c.get('candidates') or []))==[(i,norm(n)) for i,n in a]]
  assert len(matches)==1,('candidate match',a,len(matches))
  c,=matches
  k=lambda r:tuple(r[:5])
  stats=uniq((k(r),fieldsOf(r)) for r in prof if int(r[5])==0)
  T=collections.defaultdict(dict)
  for r in tickets:
   if int(r[5])!=0: continue
   assert int(r[6]) not in T[k(r)]
   T[k(r)][int(r[6])]=int(r[7])
  names=uniq((k(r),r[5].strip()) for r in base)
  units=[]
  for key,nm in names.items():
   if int(key[4])==0:continue
   town=names[(*key[:4],'0000')]
   assert set(T[key])==set(i for i,n in a)
   votes=[T[key][i] for i,n in a]; t=stats[key]
   assert min([*votes,*t.values()])>=0 and sum(votes)==t['valid'] and t['valid']+t['invalid']==t['ballots']<=t['electorate']
   units.append({'sourceKey':list(key),'rawTownName':town,'rawVillageName':nm,'townNameAsPrinted':town,'villageNameAsPrinted':nm,'ballotVotes':votes,'turnout':t})
  assert len(units)==len({(norm(r['townNameAsPrinted']),norm(r['villageNameAsPrinted'])) for r in units})
  total=data(units); assert total==expected(c),('district diff',total,expected(c))
  oldRows=old.get(c['id'],{}).get('units',[])
  def namekey(u):return (norm(u['townNameAsPrinted']),norm(u['villageNameAsPrinted']))
  curr={namekey(u):u for u in units}; same=0; dif=[]
  for u in oldRows:
   v=curr.get(namekey(u))
   if v and u['turnout']==v['turnout'] and u['ballotVotes']==v['ballotVotes']:same+=1
   else:dif.append((namekey(u),u['ballotVotes'],v['ballotVotes'] if v else None))
  by=collections.defaultdict(list)
  for u in units:by[norm(u['townNameAsPrinted'])].append(u)
  towns=uniq((norm(t['name']),t) for t in c.get('town_results',[]))
  td=[]
  for n in sorted(set(by)|set(towns)):
   actual=data(by[n]) if n in by else None; exp=expected(towns[n]) if n in towns else None
   if actual!=exp:td.append((n,actual,exp))
  print(f.split('/')[-1],c['id'],len(units),len(oldRows),same,'towndiff',td,'old diff',dif[:8],flush=True)
  if td or dif or len(oldRows)>=len(units):continue
  if any(not u['villageNameAsPrinted'].endswith(('里','村')) or any(s in u['villageNameAsPrinted'] for s in ('、','、','／','．','(' ,'（','','�')) for u in units):continue
  d={'schemaVersion':1,'contestId':c['id'],'date':c['date'],'office':'legislative','nature':'by-election','ballot':'regional','scope':'official-cec-database-village-results','publicationStatus':'official-cec-database-village-results','mapRenderable':False,'source':{'url':'https://data.cec.gov.tw/選舉資料庫/votedata.zip','sha256':h(src.read_bytes()),'license':'https://data.gov.tw/license','name':'中央選舉委員會 選舉資料庫（含選舉區資料）','members':[{'file':Path(m).name,'member':m,'sha256':h(b)} for m,b in zip(members,blobs)],'catalog':'https://data.gov.tw/dataset/13119'},'ballotOrder':[{'number':i,'name':n} for i,n in a],'units':units}
  (out/(c['id'].replace(':','_')+'.json')).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
  good.append((c['id'],len(units),len(oldRows),len(towns),len(a)))
 except (AssertionError,KeyError,ValueError) as e: print('HOLD',f,repr(e),flush=True)
assert len(good) == 1 and good[0][0]=='by:legislative:2009-03-14:苗栗县:1' and good[0][1:]==(130,0,8,2)
print('stock',good)
