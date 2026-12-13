"""Rebuild the 2026 Nantou County township executive station and village research (Python + lxml)."""
from pathlib import Path
from lxml import html
from hashlib import sha256
from collections import Counter,defaultdict
import json,gzip,re,sys

CO='10008'
TOWN={'010':('南投市','南投市'),'020':('埔里鎮','埔里镇'),'030':('草屯鎮','草屯镇'),'040':('竹山鎮','竹山镇'),'050':('集集鎮','集集镇'),'060':('名間鄉','名间乡'),'070':('鹿谷鄉','鹿谷乡'),'080':('中寮鄉','中寮乡'),'090':('魚池鄉','鱼池乡'),'100':('國姓鄉','国姓乡'),'110':('水里鄉','水里乡'),'120':('信義鄉','信义乡'),'130':('仁愛鄉','仁爱乡')}
KEYS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
CEC='https://vote.cec.gov.tw/2026-local/zh-TW/'
INFO='https://info.cec.gov.tw/vote2026/static/json/'
scope_paths={'voter.json':'tbox/voter.json','0110008.json':'tbox/10008/0110008.json','0110008_deptLiNeighbor.json':'tbox/10008/0110008_deptLiNeighbor.json','10008_deptLi.json':'dist/10008_deptLi.json'}
source={}
def j(p):
 b=Path(p).read_bytes()
 if p in scope_paths:
  source[p]={'url':INFO+scope_paths[p],'sha256':sha256(b).hexdigest()}
 return json.loads(b)
assert {x['voterCode']:x['voterName'] for x in j('voter.json')['voters']}['01']=='一般選舉人'
vill={}; li={}; nb={}; overlap=[]; repeated_scope={}
for d in j('10008_deptLi.json')['depts']:
 assert d['deptName']==TOWN[d['deptCode']][0]
 for v in d['lis']: li[d['deptCode'],v['liCode']]=v['liName']
for d in j('0110008_deptLiNeighbor.json')['depts']:
 for v in d['lis']: nb[d['deptCode'],v['liCode']]=(v['liName'],v['neighbors'])
for d in j('0110008.json')['depts']:
 for v in d['lis']:
  key=d['deptCode'],v['liCode']
  assert li[key]==v['liName'] and nb[key]==(v['liName'],[x['neighbor'] for x in v['tboxs']])
  seen=defaultdict(list)
  for s in v['tboxs']:
   id=s['tboxNo']
   assert s['ScopeLiName']==v['liName'],(key,s)
   if id in vill:
    assert id=='0436' and (vill[id]['townCecId'],vill[id]['villageCecId'])==key and v['liName']=='廣興村'
    vill[id]['neighborRaw'].append(s['neighbor'])
    repeated_scope[id]=vill[id]['neighborRaw']
   else:
    vill[id]={'townCecId':key[0],'villageCecId':key[1],'village':v['liName'],'neighborRaw':[s['neighbor']],'source':'0110008.json','voterCode':'01'}
   for tok in s['neighbor'].split(','):
    z=re.fullmatch(r'(\d+)(?:-(\d+))?',tok.strip())
    if z:
     lo,hi=z.groups()
     for x in range(int(lo),int(hi or lo)+1):seen[x].append(id)
  overlap.extend({'townCecId':key[0],'villageCecId':key[1],'village':v['liName'],'neighbor':x,'stations':ss} for x,ss in seen.items() if len(ss)>1)
assert set(vill)=={f'{i:04d}' for i in range(1,497)}
assert len(li)==len(nb)==len({(v['townCecId'],v['villageCecId']) for v in vill.values()})==263
assert repeated_scope=={'0436':['1-11','19-20']}
maps={r['id']:r for r in j(sys.argv[2]) if r['county']=='南投县'}
assert len(maps)==263 and set(maps)=={CO+t+v for t,v in li}
norm=str.maketrans('乾內勢吳國圍壽崙廣張強復愛東榮溝濁營發籃羅義聲腳興華萬蘭親豐車軍輝農達鄉鉅鐵長門陽雙雲頂頭魚鯉鳳鳴龍龜','干内势吴国围寿仑广张强复爱东荣沟浊营发篮罗义声脚兴华万兰亲丰车军辉农达乡巨铁长门阳双云顶头鱼鲤凤鸣龙龟')
ref=[]
for (t,v),n in sorted(li.items()):
 k=CO+t+v
 r=maps[k]
 expected=n.translate(norm)
 if k=='10008040005' and n=='硘磘里':
  expected='硘[磘]里'
 assert (r['townId'],r['town'],r['name'])==(CO+t,TOWN[t][1],expected),(r['name'],expected)
 ref.append({'townCecId':t,'villageCecId':v,'cecTown':TOWN[t][0],'cecVillage':n,'referenceMapId':k,'referenceTown':r['town'],'referenceVillage':r['name']})
def num(v):return int(v.replace(',',''))
def read(k,t='000',s='0000'):
 p=f'{k}/{CO}00{t}000{s}.html'
 f=p.replace('/','_')
 b=(Path('raw')/f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '南投縣 鄉鎮市長選舉' in title and ('候選人得票數' if k=='TD' else '選舉概況') in title and (t=='000' or TOWN[t][0] in title),(p,title)
 source[f]={'url':CEC+p,'sha256':sha256(b).hexdigest(),'table':title}
 table=[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
 assert table
 return f,table
def votes(tab):
 assert all(len(r)==7 and r[0] in ('','◎') for r in tab)
 out={r[1]:{'markRaw':r[0],'rawName':r[2],'gender':r[3],'votes':num(r[4]),'recommendation':r[6]} for r in tab}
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
assert j('reference-match.json')['rows']==ref
st=[];vis=[];results=[];used=set()
for t,(town,town_short) in TOWN.items():
 cid='township:'+CO+':'+CO+t
 h,rows=read('TD',t)
 full=votes(rows)
 ct=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']=='regional']
 assert len(ct)==1 and ct[0]['seats']==1 and ct[0]['scope_names']==[town_short],(cid,ct)
 c=ct[0]
 pr=[r for r in main['rows'] if r['type']=='township' and r['county']=='南投县' and r['town']==town_short and r['level']=='town']
 pr={str(r['number']):r for r in pr}
 assert set(pr)==set(full)
 assert {n:(x['votes'],x['elected']) for n,x in pr.items()}=={n:(x['votes'],x['markRaw']=='◎') for n,x in full.items()}
 assert sum(x['markRaw']=='◎' for x in full.values())==1
 cv={pr[n]['candidateId']:r['votes'] for n,r in full.items()}
 sf,ss=read('SD',t)
 assert ss[0][0]=='總計' and all(len(r)==6 for r in ss)
 stats_by_station={r[0]:stats(r) for r in ss[1:]}
 assert len(stats_by_station)==len(ss)-1 and set(stats_by_station)=={s for s,x in vill.items() if x['townCecId']==t}
 q=stats(ss[0])
 assert q==add(stats_by_station.values())=={k:c[k] for k in KEYS},(cid,q,ct)
 station_rows=[];grouped=defaultdict(list)
 for sid,stat in sorted(stats_by_station.items()):
  assert sid not in used
  used.add(sid)
  f,rs=read('TD',t,sid)
  observed=votes(rs)
  def shape(v):return {n:(r['rawName'],r['gender'],r['recommendation']) for n,r in v.items()}
  assert shape(observed)==shape(full),(sid,shape(observed),shape(full))
  vv={pr[n]['candidateId']:r['votes'] for n,r in observed.items()}
  check(stat,vv)
  sv=vill[sid]
  rec={'electionDate':'2026-11-28','office':'township','electorate':'regional','countyCode':CO,'contestId':cid,'town':town,'townCecId':t,'village':sv['village'],'villageCecId':sv['villageCecId'],'referenceMapId':CO+t+sv['villageCecId']}
  row={**rec,'unit':'precinct','station':sid,'statistics':stat,'candidateVotes':vv,'neighborRaw':sv['neighborRaw'],'source':{'votePage':f,'statsPage':sf,'statsRow':sid,'scopeFile':'0110008.json','voterCode':'01'}}
  station_rows.append(row)
  grouped[sv['villageCecId']].append(row)
 village_rows=[]
 for k,g in sorted(grouped.items()):
  gstat,gv=add_group(g)
  check(gstat,gv)
  village_rows.append({**{a:g[0][a] for a in rec},'unit':'village','stationNumbers':[r['station'] for r in g],'statistics':gstat,'candidateVotes':gv,'method':'whole-station rollup using explicit voting-date general elector village'})
 assert add_group(station_rows)==add_group(village_rows)==(q,cv)
 st+=station_rows;vis+=village_rows
 results.append({'town':town,'contestId':cid,'statistics':q,'candidates':full,'stationCount':len(station_rows),'villageCount':len(village_rows),'parentFieldsCompared':4+2*len(full),'statsPage':sf,'votesPage':h})
assert len(st)==496 and len(vis)==263 and len(source)==526 and len(results)==13 and set(vill)==used
expected={'scope-originals.tgz':'7649b72afb2a3c743058dad9547704175cd1c2bec0d9cff89e6e56422a3984b1','reference-match.json':'61a1abcf2ec6ab76cf62beefe357d7c4e6161be05afe098018802a17b8e6537c','compare-mayor.json.gz':'d8b4619b294d025122bc93f2025981c17a6abcaa60d1ee4a55e647d062265f22'}
for f,sha in expected.items():
 assert sha256(Path(f).read_bytes()).hexdigest()==sha, f
mr={r['station']:r['statistics']['registered_voters'] for r in json.loads(gzip.decompress(Path('compare-mayor.json.gz').read_bytes()))}
assert set(mr)==used
diff=[]
for r in st:
 sid=r['station']; tv=r['statistics']['registered_voters']
 if tv!=mr[sid]:
  diff.append({'station':sid,'townCecId':r['townCecId'],'townshipRegisteredVoters':tv,'magistrateRegisteredVoters':mr[sid]})
assert len(diff)==240 and sum(x['magistrateRegisteredVoters']-x['townshipRegisteredVoters'] for x in diff)==425

def dump(path,obj):
 Path(path).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
for name,rows in [('station-returns',st),('village-returns',vis)]:
 Path(name+'.json.gz').write_bytes(gzip.compress(json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'contests':len(results),'candidates':sum(len(r['candidates']) for r in results),'stations':len(st),'villages':len(vis),'stationCandidateCells':sum(len(r['candidateVotes']) for r in st),'villageCandidateCells':sum(len(r['candidateVotes']) for r in vis),'stationStatisticsCells':4*len(st),'villageStatisticsCells':4*len(vis),'parentFieldsCompared':sum(r['parentFieldsCompared'] for r in results),'totalStatistics':add_group(vis)[0],'referenceMapMatches':len(ref),'differingElectorates':len(diff)}
dump('crosscheck.json',{'metrics':metrics,'contests':results,'repeatScopeRows':repeated_scope,'neighborOverlaps':overlap,'independentSources':{'nccu':'unchecked','taiwanvotes':'unchecked'},'boundary':'reference only'})
dump('source-manifest.json',source)
dump('electorate-differences.json',{'otherBallot':'mayor','sourcePR':765,'scope':'both registered electorates, no correction or extrapolation','rows':diff})
print(metrics)
