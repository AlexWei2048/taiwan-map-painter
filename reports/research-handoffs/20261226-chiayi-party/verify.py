if not __debug__: raise RuntimeError("Run without -O")
import csv,gzip,json,hashlib,sys
from pathlib import Path
from collections import Counter,defaultdict
base=Path('sources/villages/raw/2024/party')
assets=Path('assets/village-elections/2024-legislative-party')
def rows(f):
 return csv.reader(gzip.open(base/f,'rt',encoding='utf-8-sig'))
def nccu(code):
 s=gzip.open(base/f'nccu/{code}.gz','rt').read().strip()
 prefix=f'NP.add("2024/{code}",' if code!='2024' else 'NP.add("2024",'
 assert s.startswith(prefix) and s.endswith(');')
 return json.loads(s[len(prefix):-2])
def unique(rows,key):
 a={}
 for r in rows:
  k=key(r)
  assert k not in a,k
  a[k]=r
 return a
def nv(r):return [x[0] for x in r['v']]+r['prof'][:4]
def total(rows):return [sum(x) for x in zip(*rows,strict=True)]
nat=nccu('2024')
assert nat['date']=='2024-01-13'
parties={int(x[5]):x[6] for x in rows('elcand.csv.gz')}
assert parties=={x['seq']:x['name'] for x in nat['parties']} and len(parties)==16
cec=defaultdict(dict)
for r in rows('elctks.csv.gz'):
 if r[5]!='0000' or r[4]=='0000':continue
 key=':'.join(r[:5])
 assert int(r[6]) not in cec[key]
 cec[key][int(r[6])]=int(r[7])
prof=unique((r for r in rows('elprof.csv.gz') if r[5]=='0000' and r[4]!='0000'),lambda r:':'.join(r[:5]))
cities=unique(nat['cities'],lambda x:x['k'])
summary=[];national=[];seen=set()
for code,city in cities.items():
 path=assets/(code+'.json')
 s=json.loads(path.read_text())
 assert s['year']==2024 and s['countyCode']==code and s['ballot']=='party' and s['electionDate']==nat['date']
 n=nccu(code)
 towns=unique(n['towns'],lambda x:x['k'])
 villages=unique(((t,u) for t,vs in n['vills'].items() for u in vs),lambda x:(x[0],x[1]['k']))
 it=rows('taiwanvotes/'+code+'.gz');next(it)
 tv=unique(it,lambda x:tuple(x[2:6]))
 bytown=defaultdict(list)
 for u in s['units']:
  k=u['id'];t,v=k.split(':')[-2:]
  assert k not in seen and u['unitType'] in ('village','combined')
  seen.add(k)
  nn=villages.pop((t,v))[1]
  assert (nn['name'],towns[t]['name'])==(u['nameOfficial'],u['townOfficial']),(code,k,nn['name'],u['nameOfficial'])
  vv=unique(u['votes'],lambda x:int(x[0].split(':')[-1]))
  assert len(vv)==len(cec[k])==16
  vals=[vv[i][1] for i in range(1,17)]+[u['statistics'][x] for x in ['valid_votes','invalid_votes','ballots_cast','registered_voters']]
  assert vals==nv(nn)==[cec[k][i] for i in range(1,17)]+list(map(int,prof[k][6:10])),(code,k,vals,nv(nn))
  assert sum(vals[:16])==vals[16] and vals[16]+vals[17]==vals[18]<=vals[19]
  for i in range(1,17):
   name={'公\ue006里':'公塭里','\ue006南里':'塭南里'}.get(u['nameOfficial'],u['nameOfficial']) if code=='67000' and u['townOfficial']=='安南區' else u['nameOfficial']
   r=tv.pop((u['countyOfficial'],u['townOfficial'],name,parties[i]))
   assert r[1]=='2024' and int(r[6])==vals[i-1]
  bytown[t].append(vals)
 assert not villages and not tv and set(bytown)==set(towns)
 assert all(total(v)==nv(towns[t]) for t,v in bytown.items())
 result=total([total(v) for v in bytown.values()])
 assert result==nv(city)
 national.append(result)
 summary.append((code,len(towns),len(s['units'])))
assert seen==set(cec)==set(prof) and len(summary)==22
assert total(national)==[x[0] for x in nat['nat']]+nat['prof'][:4]
print(summary,len(seen),sum(x[1] for x in summary),total(national))
# Match archived checks to delivery and update only stale source descriptions.
intake=json.loads(Path('reports/village-precinct-intake.json').read_text())
reports=next(x['counties'] for x in intake['datasets'] if x['file']=='assets/village-precincts/2024-legislative-party.json')
changes={}
for code,_,count in summary:
 path=assets/(code+'.json')
 s=json.loads(path.read_text())
 v=s['verification']
 for src in ['taiwanvotes','nccu']:
  evidence=reports[code][src]
  assert evidence['status']=='record' and evidence['sha256']==hashlib.sha256(gzip.open(base/src/(code+'.gz'),'rb').read()).hexdigest()
  assert v[src] in ({'status':'unchecked'},evidence)
  v[src]=evidence
 assert v['taiwanvotes']['matchingCells']==count*16
 v['decision']='中选会原格式、政大、TaiwanVotes逐原统计单元政党票一致。四项统计与中选会及政大一致，乡镇、县市与全台总计闭合。合报不拆分，分发来源可能同源，未核定当届村界。'
 changes[path]=s
if sys.argv[1:]==['--apply']:
 for path,s in changes.items():
  path.write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
