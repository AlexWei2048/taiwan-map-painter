from layout import *
from collections import Counter,defaultdict
from hashlib import sha256
from lxml import html
import subprocess,gzip
for name,entry in j("sources-ch.json").items():
 assert sha256(Path(name).read_bytes()).hexdigest()==entry["sha256"],name
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
CEC='https://vote.cec.gov.tw/2026-local/zh-TW/'
def pdf(p):return subprocess.check_output(['pdftotext','-layout',p,'-']).decode().split('\f')
rules=[
('彰化市 花壇鄉 芬園鄉',12,3),('鹿港鎮 福興鄉 秀水鄉',7,1),('和美鎮 伸港鄉 線西鄉',6,1),('員林市 大村鄉 永靖鄉',9,2),('溪湖鎮 埔鹽鄉 埔心鄉',5,1),('田中鎮 社頭鄉 二水鄉',4,1),('北斗鎮 田尾鄉 埤頭鄉 溪州鄉',5,1),('二林鎮 大城鄉 芳苑鄉 竹塘鄉',5,1)]
legalpages=pdf('raw/legal.pdf')
lp=next(i for i,p in enumerate(legalpages,1) if '彰化市、花壇鄉、' in p)
p=legalpages[lp-1]+legalpages[lp]
for d,(towns,seat,w) in enumerate(rules,1):
 for t in towns.split(): assert t in p
 assert re.search(fr'第{d}選舉區\s+(?:\S+\s+)?{seat}\s+{w}\s+[\d,]+',p[p.index('彰化市、花壇鄉、'):]),d
wp=pdf('raw/winners.pdf')
wp0=next(i for i,p in enumerate(wp,1) if '彰化縣第 21 屆議員選舉當選人名單' in p)
win=[]
for i in range(wp0,wp0+3):
 s=wp[i-1]
 if i==wp0:s=s.split('彰化縣第 21 屆議員選舉當選人名單')[1]
 s=s.split('(四)')[0]
 for line in s.splitlines():
  m=re.search(r'(\S+)\s+([男女])\s+\d{2,3}\.\d{2}\.\d{2}\s+(\S+)\s+([\d,]+)\s*$',line)
  if m: win.append((m[1],m[2],m[3],int(m[4].replace(',','')),i))
assert len(win)==55,len(win)
src={}
def num(t):return int(t.replace(',',''))
def read(k,d,t='000',s='0000'):
 p=path(k,d,t,s); fn=p.replace('/','_'); b=Path('raw',fn).read_bytes(); h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '彰化縣 縣議員選舉' in title and f'第{d}選舉區' in title and ('候選人得票數' if k=='T1' else '選舉概況') in title,(p,title)
 if t!='000':assert D[d][t][0]['town'] in title,(p,title)
 src[fn]={'url':CEC+p,'sha256':sha256(b).hexdigest(),'table':title}
 return fn,[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
def vs(tab):
 assert all(len(r)==7 and r[0] in ('','◎','●') for r in tab)
 z={r[1]:dict(name=r[2],electedMark=r[0],gender=r[3],votes=num(r[4]),recommendation=r[6]) for r in tab}
 assert len(z)==len(tab) and z
 return z
def sig(z):return {n:(v['name'],v['gender'],v['recommendation']) for n,v in z.items()}
def stats(r): assert len(r)==6; return dict(zip(K,map(num,r[1:5])))
def check(s,v):
 a,b,e,i=map(s.get,K)
 assert a>=b==e+i and e==sum(v.values()),(s,v)
def add(z,k):
 c=Counter()
 for r in z:c.update(r[k])
 return dict(c)
def agg(z):return add(z,'statistics'),add(z,'candidateVotes')
def pname(s):return s.translate(str.maketrans('温溫台臺姬姫','溫溫臺臺姫姫'))
main=j('history-2026.json'); current={r['id'] for r in j('map-villages-current-3.json') if r['county']=='彰化县'}
assert len(current)==591 and current=={r['referenceMapId'] for r in scopes}
rawVillage=defaultdict(dict)
for line,r in enumerate(vr,2):
 r['csvLine']=line
 d=int(re.search(r'第(\d+)選舉區',r['選區'])[1]); k=(d,*key(r['鄉鎮市區'],r['村里']))
 n=r['號次']; assert n not in rawVillage[k]
 rawVillage[k][n]=r
def normtown(t):return t.translate(str.maketrans('臺鎮鄉員鹽線壇園興頭','台镇乡员盐线坛园兴头'))
ss=[]; vv=[]; dd=[]; diffs=[]; woff=0; matches=0
for d,ts in sorted(D.items()):
 towns,seat,wr=rules[d-1]
 assert {rs[0]['town'] for rs in ts.values()}==set(towns.split())
 cid=f'council:10007:{d:02}'
 co,=[r for r in main['contests'] if r['contest_id']==cid and r['electorate']=='regional']
 assert (co['seats'],co['reserved_seats'])==(seat,wr); matches+=2
 mf=[r for r in main['rows'] if r['type']=='council' and r['county']=='彰化县' and r['district']==co['district_name'] and r['electorate']=='regional']
 byn={str(r['number']):r for r in mf if r['level']=='district'}
 df,dt=read('T1',d)
 cand=vs(dt); assert cand.keys()==byn.keys()
 rawWin=win[woff:woff+seat];woff+=seat
 def normalized(n,g,p,v):return pname(n),g,pname(p.replace('無黨籍及未經政黨推薦','無')),v
 assert {normalized(*x[:4]) for x in rawWin}=={normalized(x['name'],x['gender'],x['recommendation'],x['votes']) for x in cand.values() if x['electedMark']}, (d,rawWin,cand)
 for name,gender,party,v,page in rawWin:
  x,=[x for x in cand.values() if x['electedMark'] and normalized(name,gender,party,v)==normalized(x['name'],x['gender'],x['recommendation'],x['votes'])]
  if name!=x['name']:diffs.append(dict(contestId=cid,field='winnerName',winnerNotice=name,cecResults=x['name'],page=page,resolution='retain original forms; no production rename'))
 def bind(z):return {byn[n]['candidateId']:v['votes'] for n,v in z.items()}
 def cmp(a,b,**scope):
  global matches
  if a==b:matches+=1
  else: diffs.append(dict(contestId=cid,projectMain=a,official=b,**scope))
 for n,x in cand.items():
  for k,v in [('votes',x['votes']),('elected',bool(x['electedMark'])),('gender',x['gender'])]:cmp(byn[n][k],v,field=k,candidateId=byn[n]['candidateId'])
 start=len(ss); vstart=len(vv); tc=[]
 for t,rs in sorted(ts.items()):
  town=rs[0]['town']; tf,tr=read('T1',d,t); tv=vs(tr); assert sig(tv)==sig(cand)
  sf,sr=read('ST',d,t); assert sr[0][0]=='總計',(sf,sr[:2])
  srmap={r[0]:stats(r) for r in sr[1:]}; assert len(srmap)==len(sr)-1 and srmap.keys()=={x['station'] for x in rs},(sf,list(srmap)[:9])
  nt={r['candidateId']:r['votes'] for r in mf if r['level']=='town' and r['town']==normtown(town)}
  assert nt.keys()==bind(tv).keys(), (cid,town,nt)
  for id,v in bind(tv).items():cmp(nt[id],v,field='townVotes',town=town,candidateId=id)
  st=[]; groups=defaultdict(list)
  for x in sorted(rs,key=lambda y:y['station']):
   sid=x['station']; stat=srmap[sid]
   assert stat[K[0]]>=stat[K[1]]==stat[K[2]]+stat[K[3]]
   base=dict(electionDate='2026-11-28',office='council',electorate='regional',countyCode='10007',contestId=cid,town=town,townCecId=t,village=x['rawVillage'],villageCecId=x['villageCecId'],referenceMapId=x['referenceMapId'])
   b=dict(**base,unit='precinct',station=sid,statistics=stat,neighborRaw=x['rawNeighbors'],source=dict(statisticsPage=sf,statisticsRow=sid,scopeSourcePR=779,scopePdfPage=x['source']['scopePdfPage'],scopeOdsSheet=x['source']['sheet'],scopeOdsRow=x['source']['odsRow']))
   st.append(b);groups[x['villageCecId']].append(b)
  villages=[]
  for v,rs2 in sorted(groups.items()):
   stat=add(rs2,'statistics')
   vv0=rawVillage[d,*key(town,rs2[0]['village'])]
   assert vv0.keys()==cand.keys()
   cv={byn[n]['candidateId']:num(r['得票數']) for n,r in vv0.items()}
   check(stat,cv)
   villages.append(dict(**{k:rs2[0][k] for k in base},unit='village',stationNumbers=[r['station'] for r in rs2],statistics=stat,candidateVotes=cv,source=dict(candidateFile='raw/tv.csv',candidateRows={byn[n]['candidateId']:r['csvLine'] for n,r in vv0.items()},statisticsMethod='sum official ST rows for explicitly mapped whole precincts')))
  assert add(st,'statistics')==stats(sr[0]) and agg(villages)==(stats(sr[0]),bind(tv)),(d,t)
  ss+=st;vv+=villages
  tc.append(dict(town=town,townId=t,stations=len(st),villages=len(villages),stats=stats(sr[0]),votePage=tf,statisticsPage=sf))
 st,cv=agg(vv[vstart:]);assert add(ss[start:],'statistics')==st and cv==bind(cand);check(st,cv)
 for k,v in st.items():cmp(co[k],v,field=k)
 dd.append(dict(contestId=cid,seats=seat,womenReserved=wr,townTotals=tc,statistics=st,officialCandidatePage=df,candidates=[dict(number=n,candidateId=byn[n]['candidateId'],projectName=byn[n]['name'],**v) for n,v in cand.items()],winners=[dict(name=n,gender=g,recommendation=p,votes=v,page=i) for n,g,p,v,i in rawWin]))
assert len(ss)==1087 and len(vv)==591 and woff==53
ident={(int(r['contestId'][-2:]),*key(r['town'],r['village'])):r for r in vv}
ids={(int(r['contestId'][-2:]),c['number']):c['candidateId'] for r in dd for c in r['candidates']}
tvkeys=set()
for r in vr:
 d=int(re.search(r'第(\d+)選舉區',r['選區'])[1]); geo=(d,*key(r['鄉鎮市區'],r['村里'])); id=ids[d,r['號次']]
 assert (geo,id) not in tvkeys and ident[geo]['candidateVotes'][id]==num(r['得票數']),(geo,id,r)
 tvkeys.add((geo,id))
assert len(tvkeys)==sum(len(r['candidateVotes']) for r in vv)
out=Path('out');out.mkdir(exist_ok=True)
def write(f,d,z=False):
 b=(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (out/f).write_bytes(gzip.compress(b,mtime=0) if z else b)
write('station-statistics.json.gz',ss,True);write('village-returns.json.gz',vv,True);write('district-reconciliation.json.gz',dd,True);write('page-index.json.gz',src,True)
mayor={m["station"]:m["statistics"][K[0]] for m in scopes}
metrics=dict(electionDate='2026-11-28',scope='2026 Changhua County regional councillors (D01–D08)',districts=8,towns=26,stations=len(ss),villages=len(vv),candidates=sum(len(r['candidates']) for r in dd),precinctVoteCells=0,precinctStatsCells=len(ss)*4,villageVoteCells=len(tvkeys),villageStatsCells=len(vv)*4,mainFieldAgreements=matches,precinctDenominatorDifferencesVsMagistrate=sum(r["statistics"][K[0]]!=mayor[r["station"]] for r in ss),certifiedWinners=woff,legalPdfPages=[lp,lp+1],winnerPdfPages=list(range(wp0,wp0+3)),countyRegionalStats=agg(vv)[0],referenceMapMatches=len(current),electionDayBoundaryVerified=False,differences=diffs)
write('metrics.json',metrics); print(json.dumps(metrics,ensure_ascii=False))
