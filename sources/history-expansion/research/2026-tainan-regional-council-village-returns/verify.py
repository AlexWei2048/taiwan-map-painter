from table import *
from collections import Counter,defaultdict
from hashlib import sha256
import re,subprocess
sources=j('sources.json')
for fn,x in sources.items():assert sha256(Path(fn).read_bytes()).hexdigest()==x['sha256'],fn
candidate6=subprocess.check_output(['pdftotext','-f','1','-l','1','-r','72','-x','787','-y','1216','-W','183','-H','310','-layout','candidate-bulletin.pdf','-']).decode()
assert re.search(r'(^|\n)\s*6\s*林乃立\s',candidate6)
assert re.search(r'性別：女',candidate6)
scope={r['station']:r for r in j('raw/scope.json.gz')}
assert len(scope)==1563
towns={r['townCecId']:r['town'] for r in scope.values()}
legal=subprocess.check_output(['pdftotext','-f','5','-l','5','-layout','legal.pdf','-']).decode().split('三、山地原住民：2名')[1].split('三、山地原住民：1名')[0]
L={}
for d,ts in D.items():
 a=re.split(fr'第{d}選舉區',legal,1)[1]
 a=re.split(r'第\d+選舉區',a,1)[0]
 m=re.search(r'(\d+)\s+(\d+)\s+[\d,]{5,}',a)
 assert m,(d,a)
 mi=re.search(fr'第{d}選舉區',legal); scope_text=re.sub(r'\s+','',legal[max(0,mi.start()-95):mi.end()+112])
 assert all(towns[t] in scope_text for t in ts),(d,a,ts)
 L[d]=(int(m[1]),int(m[2]))
ann=[]
pdf=subprocess.check_output(['pdftotext','-layout','winners.pdf','-']).decode().split('\f')
wp0=next(p for p,page in enumerate(pdf,1) if re.search(r'\(五\)臺南市第 5 屆議員選舉當選人名單',page))
wpEnd=next(p for p,page in enumerate(pdf,1) if p>=wp0 and re.search(r'\(六\)高雄市第 5 屆議員選舉當選人名單',page))
for p in range(wp0,wpEnd+1):
 text=pdf[p-1]
 if p==wp0:text=re.split(r'\(五\)臺南市第 5 屆議員選舉當選人名單[^\n]*\n',text,1)[1]
 if p==wpEnd:text=re.split(r'\(六\)高雄市第 5 屆議員選舉當選人名單',text,1)[0]
 text=re.split(r"第12 選舉區",text,1)[0]
 for line in text.splitlines():
  if m:=re.search(r'(\S+(?:\s+[A-Za-z][A-Za-z \’\'-]*)?)\s+(男|女)\s+\d{2,3}\.\d{2}\.\d{2}\s+(\S+)\s+([\d,]+)\s*$',line):
   nm=' '.join(m[1].split())
   if '區' in nm: raise AssertionError(line)
   ann.append(dict(name=nm,gender=m[2],party=m[3],votes=num(m[4]),pdfPage=p))
assert len(ann)==55,len(ann)
tv=defaultdict(dict)
for i,r in enumerate(csv.DictReader(open('raw/tv.csv',encoding='utf-8-sig')),2):
 assert r['縣市']=='臺南市' and r['屆期']=='2026'
 g=(r['鄉鎮市區'],r['村里']);n=r['號次'];d=int(re.search(r'第(\d+)選舉區',r['選區'])[1])
 assert d in D and r['鄉鎮市區'] in {towns[t] for t in D[d]}
 assert n not in tv[g]
 tv[g][n]=dict(votes=num(r['得票數']),csvLine=i,name=r['候選人'],party=r['政黨'])
assert tv.keys()=={(r['town'],r['village']) for r in scope.values()} and len(tv)==650
m=j('history-2026.json')
keys='registered_voters ballots_cast valid_votes invalid_votes'.split()
def st(r):
 z=dict(zip(keys,map(num,r[1:5]))); a,b,e,i=map(z.get,keys);assert a>=b==e+i;return z
def roll(rr,key):
 c=Counter()
 for r in rr:c.update(r[key])
 return dict(c)
pageIndex={}
def page(k,d,t='000',sid='0000'):
 fn,title,b,rr=read(k,d,t,sid)
 if t!='000':assert towns[t] in title
 pageIndex[fn]=dict(url='https://vote.cec.gov.tw/2026-local/zh-TW/'+file(k,d,t,sid),sha256=sha256(b).hexdigest(),table=title)
 return fn,rr
def normparty(x):return x.replace('無黨籍及未經政黨推薦','無').replace('臺','台')
allss=[];allvv=[];allrec=[];diffs=[];candidateSourceDiffs=[];marks=0;mainMatches=0;woff=0;target=[]
for d,ts in D.items():
 cid=f'council:67000:{d:02}'
 co,=[r for r in m['contests'] if r['contest_id']==cid and r['electorate']=='regional']
 assert (co['seats'],co['reserved_seats'])==L[d]
 assert {pname(towns[t]).removesuffix('区') for t in ts}=={pname(x.strip()).removesuffix('区') for u in co['scope_names'] for x in u.split('、')},(d,co['scope_names'])
 mainMatches+=2
 mr=[r for r in m['rows'] if r['type']=='council' and r['county']=='台南市' and r['district']==co['district_name'] and r['electorate']=='regional']
 binds={str(r['number']):r for r in mr if r['level']=='district'}
 vf,vr=page('T1',d);cand=votes(vr)
 assert binds.keys()==cand.keys()
 def mapped(v):return {binds[n]['candidateId']:a['votes'] for n,a in v.items()}
 cVotes=mapped(cand)
 sf,sr=page('ST',d);cStats=st(sr[0]);assert sr[0][0]=='總計'
 assert {k:co[k] for k in keys}==cStats
 mainMatches+=4
 assert cStats['valid_votes']==sum(cVotes.values())
 winners=ann[woff:woff+L[d][0]];woff+=L[d][0]
 used=set()
 for n,c in cand.items():
  mainc=binds[n]
  assert (mainc['votes'],mainc['elected'])==(c['votes'],c['mark'] in ('◎','●')),(d,n,mainc,c)
  mainMatches+=2
  if mainc['gender']==c['gender']:mainMatches+=1
  else:
   assert (d,n,c['name'],mainc['gender'],c['gender'])==(7,'6','林乃立','男','女')
   diffs.append(dict(contestId=cid,candidateId=mainc['candidateId'],field='gender',oldValue=mainc['gender'],newValue=c['gender'],countingTableValue=c['gender'],sourcePage=vf,candidateNumber=n,candidateName=c['name'],bulletinEvidence=dict(file='candidate-bulletin.pdf',page=1,section='6號 基本資料 性別',value='女'),resolution='candidate bulletin and official vote table agree; recommend 女 for all instances of this candidate ID'))
  if c['mark'] in ('◎','●'):
   match=[(i,w) for i,w in enumerate(winners) if (c['votes'],c['gender'],normparty(c['party']))==(w['votes'],w['gender'],normparty(w['party']))]
   assert len(match)==1 and match[0][0] not in used,(d,n,c,match)
   i,w=match[0];used.add(i)
   if w['name']!=c['name']:diffs.append(dict(contestId=cid,candidateId=mainc['candidateId'],countingTableName=c['name'],signedAnnouncementName=w['name'],pdfPage=w['pdfPage'],scope='evidence only; no name edit'))
 assert len(used)==L[d][0];marks+=len(used)
 ss=[];vv=[];rec=[]
 for t in ts:
  town=towns[t];fp,vt=page('T1',d,t); ct=votes(vt); assert ct.keys()==cand.keys()
  ft,stt=page('ST',d,t)
  assert stt[0][0]=='總計'
  stat=st(stt[0]);assert [st(rr) for rr in sr[1:] if rr[0]==town]==[stat]
  stmap={r[0]:st(r) for r in stt[1:]}
  assert len(stmap)==len(stt)-1 and set(stmap)=={s for s,v in scope.items() if v['townCecId']==t}
  mv={r['candidateId']:r['votes'] for r in mr if r['level']=='town' and r['town']==pname(town)}
  assert mv==mapped(ct),(d,town,mv,mapped(ct));mainMatches+=len(mv)
  tvtotal=Counter()
  for g,raw in tv.items():
   if g[0]==town:tvtotal.update({n:r['votes'] for n,r in raw.items()})
  needsOfficial=dict(tvtotal)!={n:r['votes'] for n,r in ct.items()}
  sx=[];vx=[];groups=defaultdict(list)
  for s,x in sorted(stmap.items()):
   f=scope[s]
   b={k:f[k] for k in ('town','townCecId','village','villageCecId','referenceMapId','scopeNoticeFile','scopeNoticePage','scopeGeneralVillageRaw','scopeGeneralNeighborsRaw')}
   r=dict(electionDate='2026-11-28',office='council',electorate='regional',countyCode='67000',contestId=cid,unit='precinct',station=s,statistics=x,statisticsPage=ft,statisticsRow=s,scopeEvidenceBatch='2026-tainan-mayor-village-returns',**b)
   if needsOfficial:
    pf,pr=page('T1',d,t,s);z=votes(pr);assert z.keys()==cand.keys() and all(c['name']==cand[n]['name'] and c['gender']==cand[n]['gender'] for n,c in z.items())
    r['candidateVotes']=mapped(z);r['candidatePage']=pf
    assert sum(r['candidateVotes'].values())==x['valid_votes']
    target.append(r)
   sx.append(r);groups[r['village']].append(r)
  for v,rr in sorted(groups.items()):
   n=rr[0];src=tv[town,v]; assert src.keys()==cand.keys()
   rawV=mapped(src)
   cv=roll(rr,'candidateVotes') if needsOfficial else rawV
   source={'file':'raw/tv.csv','rows':{binds[k]['candidateId']:u['csvLine'] for k,u in src.items()}}
   for no,r in src.items():
    if (r['name'],normparty(r['party']))!=(cand[no]['name'],normparty(cand[no]['party'])):
     e=dict(contestId=cid,candidateId=binds[no]['candidateId'],TaiwanVotesName=r['name'],TaiwanVotesParty=r['party'],officialName=cand[no]['name'],officialParty=cand[no]['party'])
     if e not in candidateSourceDiffs:candidateSourceDiffs.append(e)
   if needsOfficial:
    source['officialPrecinctPages']=[r['candidatePage'] for r in rr]
    for g, val in cv.items():
     if val!=rawV[g]:
      diffs.append(dict(contestId=cid,town=town,village=v,candidateId=g,originalTaiwanVotes=rawV[g],officialPrecinctDerived=val,source=source))
   stv=roll(rr,'statistics');assert stv['valid_votes']==sum(cv.values()),(d,town,v,stv,cv)
   vx.append(dict(**{k:n[k] for k in ('electionDate','office','electorate','countyCode','contestId','town','townCecId','village','villageCecId','referenceMapId')},unit='village',stationNumbers=[r['station'] for r in rr],statistics=stv,candidateVotes=cv,candidateSource=source))
  assert roll(sx,'statistics')==roll(vx,'statistics')==stat
  assert roll(vx,'candidateVotes')==mapped(ct)
  ss+=sx;vv+=vx;rec.append(dict(town=town,townId=t,statistics=stat,statisticsPage=ft,votePage=fp,stations=len(sx),villages=len(vx),candidateVotes=mapped(ct)))
 assert roll(ss,'statistics')==roll(vv,'statistics')==cStats and roll(vv,'candidateVotes')==cVotes
 allss+=ss;allvv+=vv
 allrec.append(dict(contestId=cid,statistics=cStats,statisticsPage=sf,votePage=vf,candidates={binds[n]['candidateId']:{**r,'number':n,'projectName':binds[n]['name']} for n,r in cand.items()},seats=L[d][0],womenReserved=L[d][1],legalScopePdfPage=5,signedWinners=winners,administrativeDistricts=rec))
assert len(allss)==1563 and len({r['station'] for r in allss})==1563 and len(allvv)==650 and marks==55
mismatchMayor=sum(r['statistics'][keys[0]]!=scope[r['station']]['statistics'][keys[0]] for r in allss)
metrics=dict(stations=len(allss),villages=len(allvv),districts=len(allrec),administrativeDistricts=len(towns),candidates=sum(len(r['candidates']) for r in allrec),villageCandidateCells=sum(len(r['candidateVotes']) for r in allvv),stationStatisticFields=len(allss)*4,villageStatisticFields=len(allvv)*4,mainFieldMatches=mainMatches,certifiedWinners=marks,countyRegionalStats=roll(allss,'statistics'),stationDenominatorDifferencesVsMayor=mismatchMayor,exactPollingDayBoundary=False,certifiedWinnerPages=sorted({w['pdfPage'] for r in allrec for w in r['signedWinners']}),voteConflictCells=sum('originalTaiwanVotes' in r for r in diffs),officialTextVariants=sum('signedAnnouncementName' in r for r in diffs),taiwanVotesCandidateTextVariants=len(candidateSourceDiffs),precinctCandidatePages=len(target))
out=Path('out');out.mkdir(exist_ok=True)
def write(f,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (out/f).write_bytes(gzip.compress(b,mtime=0) if f.endswith('.gz') else b)
write('station-statistics.json.gz',allss)
write('village-returns.json.gz',allvv)
write('official-page-index.json.gz',pageIndex)
write('reconciliation.json.gz',allrec)
write('source-differences.json',dict(valueAndAnnouncementDifferences=diffs,taiwanVotesText=candidateSourceDiffs))
write('metrics.json',metrics)
print(json.dumps(metrics,ensure_ascii=False))
