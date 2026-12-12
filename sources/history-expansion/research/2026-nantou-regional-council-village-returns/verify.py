"""Rebuild the 2026 Nantou County mayor station and village research (Python + lxml)."""
from pathlib import Path
from lxml import html
from hashlib import sha256
from collections import Counter,defaultdict
from queries import D,path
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
def read(k,d,t='000',s='0000'):
 p=path(k,d,t,s)
 f=p.replace('/','_')
 b=(Path('raw')/f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '南投縣 縣議員選舉' in title and f'第{d}選舉區' in title and ('候選人得票數' if k=='T1' else '選舉概況') in title and (t=='000' or TOWN[t][0] in title),(p,title)
 source[f]={'url':CEC+p,'sha256':sha256(b).hexdigest(),'table':title}
 table=[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
 assert table
 return f,table
def votes(tab):
 assert all(len(r)==7 and r[0] in ('','◎','●') for r in tab)
 out={r[1]:{'rawName':r[2],'markRaw':r[0],'gender':r[3],'votes':num(r[4]),'recommendation':r[6]} for r in tab}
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
main=j(sys.argv[1]); e=j('legal-evidence.json')
assert j('reference-match.json')['rows']==ref
assert sha256(Path('scope-originals.tgz').read_bytes()).hexdigest()=='7649b72afb2a3c743058dad9547704175cd1c2bec0d9cff89e6e56422a3984b1'
assert sha256(Path('reference-match.json').read_bytes()).hexdigest()=='61a1abcf2ec6ab76cf62beefe357d7c4e6161be05afe098018802a17b8e6537c'
assert e['legal']['sha256']=='827bd5169868721cd45186c88ddc4206e17d6f202be07d02ebba80797b144629' and e['winners']['sha256']=='0200a50191f8d473a620b4d0122251b0bd6d7ca826f61df3ef5bb4a2c7e87794'
st=[];vis=[];results=[];used=set();differences=[]
for d,ts in D.items():
 cid=f'council:{CO}:{d:02}'
 c,=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']=='regional']
 law=e['legal']['districts'][str(d)]
 assert ts==law['townCecIds'] and law['officialTownNames']==[TOWN[t][0] for t in ts]
 assert set(TOWN[t][1] for t in ts)=={a for s in c['scope_names'] for a in s.split('、')},(cid,c['scope_names'])
 assert (c['seats'],c['reserved_seats'])==(law['seats'],law['womenReserved'])
 df,dr=read('T1',d)
 names=votes(dr)
 pair=lambda a:(re.sub(r'\s+','',a['rawName']),a['gender'],a['recommendation'].replace('無黨籍及未經政黨推薦','無'),a['votes'])
 announced={(w['name'],w['gender'],w['recommendation'],w['votes']) for w in e['winners']['rows'] if w['district']==d}
 assert len(announced)==law['seats'] and announced=={pair(a) for a in names.values() if a['markRaw']},(d,announced,{pair(a) for a in names.values() if a['markRaw']})
 flds=[r for r in main['rows'] if r['type']=='council' and r['county']=='南投县' and r['district']==c['district_name'] and r['level']=='district' and r['electorate']=='regional']
 byn={str(r['number']):r for r in flds}
 assert len(byn)==len(flds)==len(names)
 assert {n:(a['votes'],a['elected']) for n,a in byn.items()}=={n:(a['votes'],bool(a['markRaw'])) for n,a in names.items()}
 dv={byn[n]['candidateId']:r['votes'] for n,r in names.items()}
 ds=[]; dvis=[]; checks=[]; registeredSources=[]
 for t in ts:
  town,normtown=TOWN[t]
  tf,tr=read('T1',d,t)
  town_official=votes(tr)
  sf,sr=read('ST',d,t)
  assert sr[0][0]=='總計' and all(len(r)==6 for r in sr),(d,t,sr[:2])
  stats_by_station={r[0]:stats(r) for r in sr[1:]}
  registeredSources.append({'url':source[sf]['url'],'table':source[sf]['table'],'sha256':source[sf]['sha256'],'reportedTownSubtotal':stats(sr[0])['registered_voters']})
  assert set(stats_by_station)=={s for s,x in vill.items() if x['townCecId']==t} and len(stats_by_station)==len(sr)-1,(d,t)
  ut=[r for r in main['rows'] if r['type']=='council' and r['county']=='南投县' and r['district']==c['district_name'] and r['level']=='town' and r['town']==normtown and r['electorate']=='regional']
  tv={byn[n]['candidateId']:x['votes'] for n,x in town_official.items()}
  assert tv=={x['candidateId']:x['votes'] for x in ut},(d,t,tv)
  def shape(r): return {n:(x['rawName'],x['gender'],x['recommendation']) for n,x in r.items()}
  assert shape(town_official)==shape(names)
  rows=[]; groups=defaultdict(list)
  for sid,stat in sorted(stats_by_station.items()):
   assert sid not in used;used.add(sid)
   vf,vr=read('T1',d,t,sid)
   vv=votes(vr)
   assert shape(vv)==shape(names),(d,t,sid)
   ballot={byn[n]['candidateId']:x['votes'] for n,x in vv.items()}
   check(stat,ballot)
   g=vill[sid]
   idv=g['villageCecId']
   base={'electionDate':'2026-11-28','office':'council','electorate':'regional','countyCode':CO,'contestId':cid,'town':town,'townCecId':t,'village':g['village'],'villageCecId':idv,'referenceMapId':CO+t+idv}
   row={**base,'unit':'precinct','station':sid,'statistics':stat,'candidateVotes':ballot,'neighborRaw':g['neighborRaw'],'source':{'votePage':vf,'statsPage':sf,'statsRow':sid,'scopeFile':'0110008.json','voterCode':'01'}}
   rows.append(row);groups[idv].append(row)
  vv=[]
  for k,batch in sorted(groups.items()):
   sig,val=add_group(batch);check(sig,val)
   vv.append({**{a:batch[0][a] for a in base},'unit':'village','stationNumbers':[z['station'] for z in batch],'statistics':sig,'candidateVotes':val,'method':'whole-station rollup within legal election district; explicit general electorate scope'})
  assert add_group(rows)==add_group(vv)==(stats(sr[0]),tv)
  ds+=rows;dvis+=vv
  checks.append({'town':town,'townCecId':t,'stations':len(rows),'villages':len(vv),'statistics':stats(sr[0]),'votesPage':tf,'statsPage':sf,'mainComparedFields':len(tv)})
 st+=ds;vis+=dvis
 totals,vc=add_group(ds)
 assert add_group(dvis)==(totals,vc) and vc==dv
 for k,x in totals.items():
  if c[k]!=x:
   differences.append({'contestId':cid,'field':k,'projectMain':c[k],'officialSum':x,'source':'CEC ST township totals; each town reconciles to precincts'})
 results.append({'contestId':cid,'stats':totals,'candidates':names,'districtVotePage':df,'townChecks':checks,'seats':law['seats'],'womenReserved':law['womenReserved'],'officialRegisteredEvidence':{'field':'registered_voters','oldValue':c['registered_voters'],'currentMainSource':c.get('registered_voters_source'),'officialValue':totals['registered_voters'],'sumsFrom':registeredSources},'certifiedWinners':len(announced),'mainFieldsCompared':6+2*len(names)+sum(a['mainComparedFields'] for a in checks)})
assert used==set(vill) and len(st)==496 and len(vis)==263 and len(source)==531
def dump(f,x):Path(f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
for n,items in [('station-returns',st),('village-returns',vis)]:
 Path(n+'.json.gz').write_bytes(gzip.compress(json.dumps(items,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'districts':len(results),'towns':sum(len(r['townChecks']) for r in results),'candidates':sum(len(r['candidates']) for r in results),'stations':len(st),'villages':len(vis),'stationCandidateCells':sum(len(r['candidateVotes']) for r in st),'villageCandidateCells':sum(len(r['candidateVotes']) for r in vis),'stationStatisticCells':len(st)*4,'villageStatisticCells':len(vis)*4,'mainComparedFields':sum(r['mainFieldsCompared'] for r in results),'mainDifferences':len(differences),'certifiedWinners':sum(r['certifiedWinners'] for r in results),'countyRegionalStatistics':add_group(vis)[0]}
dump('crosscheck.json',{'metrics':metrics,'districtChecks':results,'differences':differences,'neighborOverlaps':overlap,'splitScopeRows':repeated_scope,'independentSources':{'nccu':'unchecked','taiwanvotes':'unchecked'},'boundary':'map reference only'})
dump('source-manifest.json',source)
print(metrics)
