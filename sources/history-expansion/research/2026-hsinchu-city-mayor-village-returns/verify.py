"""Rebuild the 2026 Hsinchu City mayor station and village research (Python + lxml)."""
from pathlib import Path
from lxml import html
from hashlib import sha256
from collections import Counter,defaultdict
import json,gzip,re,sys

CO='10018'
TOWN={'010':('東區','东区'),'020':('北區','北区'),'030':('香山區','香山区')}
KEYS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
CEC='https://vote.cec.gov.tw/2026-local/zh-TW/'
INFO='https://info.cec.gov.tw/vote2026/static/json/'
scope_paths={'voter.json':'tbox/voter.json','0110018.json':'tbox/10018/0110018.json','0110018_deptLiNeighbor.json':'tbox/10018/0110018_deptLiNeighbor.json','10018_deptLi.json':'dist/10018_deptLi.json'}
source={}
def j(p):
 b=Path(p).read_bytes()
 if p in scope_paths:
  source[p]={'url':INFO+scope_paths[p],'sha256':sha256(b).hexdigest()}
 return json.loads(b)
assert {x['voterCode']:x['voterName'] for x in j('voter.json')['voters']}['01']=='一般選舉人'
vill={}; li={}; nb={}; overlap=[]
for d in j('10018_deptLi.json')['depts']:
 assert d['deptName']==TOWN[d['deptCode']][0]
 for v in d['lis']: li[d['deptCode'],v['liCode']]=v['liName']
for d in j('0110018_deptLiNeighbor.json')['depts']:
 for v in d['lis']: nb[d['deptCode'],v['liCode']]=(v['liName'],v['neighbors'])
for d in j('0110018.json')['depts']:
 for v in d['lis']:
  key=d['deptCode'],v['liCode']
  assert li[key]==v['liName'] and nb[key]==(v['liName'],[x['neighbor'] for x in v['tboxs']])
  seen=defaultdict(list)
  for s in v['tboxs']:
   id=s['tboxNo']
   assert id not in vill and s['ScopeLiName']==v['liName'],(key,s)
   vill[id]={'townCecId':key[0],'villageCecId':key[1],'village':v['liName'],'neighborRaw':s['neighbor'],'source':'0110018.json','voterCode':'01'}
   for tok in s['neighbor'].split(','):
    z=re.fullmatch(r'(\d+)(?:-(\d+))?',tok.strip())
    if z:
     lo,hi=z.groups()
     for x in range(int(lo),int(hi or lo)+1):seen[x].append(id)
  overlap.extend({'townCecId':key[0],'villageCecId':key[1],'village':v['liName'],'neighbor':x,'stations':ss} for x,ss in seen.items() if len(ss)>1)
assert set(vill)=={f'{i:04d}' for i in range(1,360)}
assert len(li)==len(nb)==len({(v['townCecId'],v['villageCecId']) for v in vill.values()})==122
def num(v):return int(v.replace(',',''))
def read(k,t='000',s='0000'):
 p=f'{k}/{CO}00{t}000{s}.html'
 f=p.replace('/','_')
 b=(Path('raw')/f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '新竹市' in title and ('候選人得票數' if k=='TC' else '選舉概況') in title and (t=='000' or TOWN[t][0] in title),(p,title)
 source[f]={'url':CEC+p,'sha256':sha256(b).hexdigest(),'table':title}
 table=[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
 assert table
 return f,table
def votes(tab):
 assert all(len(r)==7 for r in tab)
 out={r[1]:{'rawName':r[2],'gender':r[3],'votes':num(r[4]),'recommendation':r[6]} for r in tab}
 assert len(out)==len(tab)
 return out
def stats(r): return dict(zip(KEYS,map(num,r[1:5])))
def add(seq):
 c=Counter()
 for r in seq:c.update(r)
 return dict(c)
def check(s,v):
 a,b,e,i=map(s.get,KEYS)
 assert a>=b==e+i and e==sum(v.values()),(s,v)
def add_group(units):
 return add(r['statistics'] for r in units),add(r['candidateVotes'] for r in units)
main=j(sys.argv[1])
f,rr=read('TC')
names=votes(rr)
p=[r for r in main['rows'] if r['type']=='mayor' and r['county']=='新竹市' and r['level']=='county']
p={str(r['number']):r for r in p}
assert set(p)==set(names)
to_id={n:x['candidateId'] for n,x in p.items()}
county_votes={to_id[n]:r['votes'] for n,r in names.items()}
assert county_votes=={r['candidateId']:r['votes'] for r in p.values()}
st=[]; vis=[]; checks=[]
for t,(town,town_short) in TOWN.items():
 sf,ss=read('SC',t)
 assert ss[0][0]=='總計' and all(len(r)==6 for r in ss)
 bys={r[0]:stats(r) for r in ss[1:]}
 assert len(bys)==len(ss)-1 and set(bys)=={s for s,x in vill.items() if x['townCecId']==t}
 assert add(bys.values())==stats(ss[0])
 tf,tr=read('TC',t)
 townvotes={to_id[n]:r['votes'] for n,r in votes(tr).items()}
 main_rows=[r for r in main['rows'] if r['type']=='mayor' and r['county']=='新竹市' and r['level']=='town' and r['town']==town_short]
 assert len(main_rows)==len(names) and {r['candidateId']:r['votes'] for r in main_rows}==townvotes
 pf=[r for r in main['townProfiles'] if r['office']=='mayor' and r['county']=='新竹市' and r['town']==town_short]
 assert len(pf)==1 and {x:pf[0][x] for x in KEYS}==stats(ss[0])
 byv={}
 for sn,q in sorted(bys.items()):
  a=vill[sn]
  vf,vr=read('TC',t,sn)
  vv=votes(vr)
  assert {n:{k:v for k,v in r.items() if k!='votes'} for n,r in vv.items()}=={n:{k:v for k,v in r.items() if k!='votes'} for n,r in names.items()},vf
  converted={to_id[n]:r['votes'] for n,r in vv.items()}
  check(q,converted)
  common={'electionDate':'2026-11-28','office':'mayor','electorate':'regional','countyCode':CO,'contestId':'mayor:'+CO,'town':town,'townCecId':t,'village':a['village'],'villageCecId':a['villageCecId']}
  st.append({**common,'unit':'precinct','station':sn,'statistics':q,'candidateVotes':converted,'source':{'votePage':vf,'statsPage':sf,'statsRow':sn,'scopeFile':'0110018.json','voterCode':'01'},'neighborRaw':a['neighborRaw']})
  byv.setdefault(a['villageCecId'],[]).append(st[-1])
 batch=[]
 for k,ll in sorted(byv.items()):
  x,y=add_group(ll)
  check(x,y)
  batch.append({**{z:ll[0][z] for z in common},'unit':'village','stationNumbers':[r['station'] for r in ll],'statistics':x,'candidateVotes':y,'method':'whole-station rollup using explicit voting-date general elector village'})
 assert add_group(batch)==(stats(ss[0]),townvotes)==add_group([r for ll in byv.values() for r in ll])
 vis.extend(batch)
 checks.append({'town':town,'villageCount':len(batch),'stations':len(bys),'statistics':stats(ss[0]),'candidateVotes':townvotes,'statisticsSource':sf,'votesSource':tf,'mainFieldsMatched':4+len(names)})
cc=[r for r in main['contests'] if r['contest_id']=='mayor:'+CO]
assert len(cc)==1 and add_group(st)==add_group(vis)==({k:cc[0][k] for k in KEYS},county_votes)
assert len(st)==359 and len(vis)==122 and len(source)==370
def dump(path,obj):
 Path(path).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
for target,items in [('station-returns',st),('village-returns',vis)]:
 Path(target+'.json.gz').write_bytes(gzip.compress(json.dumps(items,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'stationRecords':len(st),'villageRecords':len(vis),'stationCandidateCells':len(st)*len(names),'villageCandidateCells':len(vis)*len(names),'stationStatisticsCells':4*len(st),'villageStatisticsCells':4*len(vis),'projectMainFieldsMatched':4*(4+len(names))}
dump('crosscheck.json',{'metrics':metrics,'checks':checks,'countyStatistics':add_group(vis)[0],'countyCandidateVotes':county_votes,'candidateSource':f,'candidateRaw':names,'neighborOverlaps':overlap,'verification':'CEC then arithmetic and project totals only, not an independent three-source reconciliation; geometry untested'})
dump('source-manifest.json',source)
print(metrics)
