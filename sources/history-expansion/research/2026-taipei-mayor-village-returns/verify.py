from pathlib import Path
from hashlib import sha256
from lxml import html
from collections import Counter,defaultdict
from bulletin import rows
import csv,json,gzip,re,unicodedata,subprocess
def j(f):return json.loads(Path(f).read_bytes())
src=j('sources.json')
for f,r in src.items():assert sha256(Path(f).read_bytes()).hexdigest()==r['sha256'],f
base=rows('notice.pdf'); am1=rows('amend1.pdf');am2=rows('amend2.pdf')
assert len(base)==1790 and len({p['station'] for p in base})==1790
latest={}
for f,rr in [('notice.pdf',base),('amend1.pdf',am1),('amend2.pdf',am2)]:
 assert rr
 for p in rr:latest.setdefault(p['station'],[]).append({**p,'file':f})
assert len(latest)==1790
districts={r['deptCode']:r['deptName'] for r in j('raw/deptLi.json')['depts']}
dirset={(a['deptCode'],v['liCode']):v['liName'] for a in j('raw/deptLi.json')['depts'] for v in a['lis']}
reg={r['id']:r for i in (1,2) for r in j(f'map-villages-current-{i}.json') if r['county']=='台北市'}
scope={}; diff=[]; changes=[]
def norm(s):return re.sub(r'\s+','',unicodedata.normalize('NFKC',s or '')).replace('～','-').replace('、',',').replace('－','-').replace('~','-')
for a in j('raw/scope.json')['depts']:
 t=a['deptCode'];town=districts[t]
 for v in a['lis']:
  n=v['liName']; vc=v['liCode'];assert dirset[t,vc]==n
  mid='63000'+t+vc;assert mid in reg
  for z in v['tboxs']:
   sid=z['tboxNo'];p=latest[sid][-1]; assert sid not in scope and z['ScopeLiName']==n and p['district']==town
   raw=p['columns']
   assert len(raw)>=5
   if norm(raw[3])!=norm(n) or norm(z['neighbor'])!=norm(raw[4]):
    diff.append(dict(station=sid,district=town,jsonVillage=n,jsonNeighbors=z['neighbor'],announcedVillage=raw[3],announcedNeighbors=raw[4],source=p['file'],page=p['page']))
   if p['file']!='notice.pdf':changes.append(dict(station=sid,district=town,originalPage=latest[sid][0]['page'],original=latest[sid][0]['columns'][:5],latestFile=p['file'],latestPage=p['page'],updated=raw[:5]))
   scope[sid]=dict(town=town,townCecId=t,village=n,villageCecId=vc,referenceMapId=mid,scopeNoticeFile=p['file'],scopeNoticePage=p['page'],scopeGeneralVillageRaw=raw[3],scopeGeneralNeighborsRaw=raw[4],officialOnlineNeighbors=z['neighbor'])
assert scope.keys()==latest.keys()
assert {r['referenceMapId'] for r in scope.values()}==reg.keys() and len(reg)==456
# Mismatched village names must be resolved independently before aggregation.
assert all(norm(r['jsonVillage'])==norm(r['announcedVillage']) for r in diff),diff[:10]
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
def num(x):return int(x.replace(',',''))
def st(r):
 s=dict(zip(K,map(num,r[1:5])));a,b,c,d=map(s.get,K);assert a>=b==c+d;return s
def sumcols(rows,k):
 r=Counter()
 for x in rows:r.update(x[k])
 return dict(r)
pages={}
def page(k,t='000',station='0000'):
 p=f'{k}/6300000{t}000{station}.html'; fn=p.replace('/','_'); b=Path('raw',fn).read_bytes();h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '臺北市 直轄市長選舉' in title and ('候選人得票數' if k=='TC' else '選舉概況') in title
 if t!='000':assert districts[t] in title
 pages[fn]=dict(url='https://vote.cec.gov.tw/2026-local/zh-TW/'+p,sha256=sha256(b).hexdigest(),table=title)
 return fn,[[c.text_content().strip() for c in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
def votes(tab):
 assert all(len(r)==7 for r in tab)
 return {r[1]:dict(rawName=r[2],gender=r[3],recommendation=r[6],votes=num(r[4]),electedMark=r[0]) for r in tab}
main=j('history-2026.json'); contest,=[r for r in main['contests'] if r['contest_id']=='mayor:63000']
mf=[r for r in main['rows'] if r['county']=='台北市' and r['type']=='mayor' and r['electorate']=='regional']
bound={str(r['number']):r for r in mf if r['level']=='county'}
sf,sr=page('SC'); cf,cr=page('TC')
can=votes(cr); assert can.keys()==bound.keys() and len(can)==6
marked,=[r for r in can.values() if r['electedMark']]
assert (marked['rawName'],marked['votes'],marked['gender'],marked['recommendation'])==('蔣萬安',781665,'男','中國國民黨')
wp=subprocess.check_output(['pdftotext','-f','1','-l','1','-layout','winners.pdf','-']).decode()
assert re.search(r'臺北市\s+蔣萬安\s+男\s+\S+\s+中國國民黨\s+781,665',wp)
assert sr[0][0]=='總計'
cs=st(sr[0]); assert cs=={k:contest[k] for k in K}
mcount=4
for n,x in can.items():
 p=bound[n]; assert (x['votes'],bool(x['electedMark']),x['gender'])==(p['votes'],p['elected'],p['gender']);mcount+=3
def bind(n):return bound[n]['candidateId']
tv=defaultdict(dict);raw_diffs=[]
for i,r in enumerate(csv.DictReader(open('raw/tv.csv',encoding='utf-8-sig')),2):
 assert r['縣市']=='臺北市' and r['屆期']=='2026' and r['選區']=='臺北市'
 n=r['號次'];geo=r['鄉鎮市區'],r['村里']
 assert n not in tv[geo];tv[geo][n]=(num(r['得票數']),i)
 if (can[n]['rawName'],can[n]['recommendation'])!=(r['候選人'],r['政黨']):
  d=(n,can[n]['rawName'],r['候選人'],can[n]['recommendation'],r['政黨'])
  if d not in raw_diffs:raw_diffs.append(d)
assert len(tv)==456
ss=[];vv=[];tt=[];voteDiff=[];targetedPrecinct=[]
def name(t):return t.translate(str.maketrans('區義萬內華','区义万内华'))
for t,town in sorted(districts.items()):
 ssub,stb=page('SC',t);vsub,vtb=page('TC',t)
 ats=st(stb[0]); tv0=votes(vtb);assert tv0.keys()==can.keys() and stb[0][0]=='總計'
 assert [st(rr) for rr in sr[1:] if rr[0]==town]==[ats]
 os={r[0]:st(r) for r in stb[1:]}
 assert set(os)=={sid for sid,s in scope.items() if s['townCecId']==t} and len(os)==len(stb)-1
 districtVotes={bind(n):v['votes'] for n,v in tv0.items()}
 pm={r['candidateId']:r['votes'] for r in mf if r['level']=='town' and r['town']==name(town)}
 assert pm==districtVotes,(town,pm,districtVotes)
 mcount+=len(pm)
 rs=[];rvs=[];groups=defaultdict(list)
 for sid,stats in sorted(os.items()):
  s=scope[sid]; r=dict(electionDate='2026-11-28',office='mayor',electorate='regional',countyCode='63000',contestId='mayor:63000',unit='precinct',station=sid,statistics=stats,**s,statisticsPage=ssub,statisticsRow=sid)
  if t=='040':
   fp,rv=page('TC',t,sid); vc=votes(rv)
   assert vc.keys()==can.keys() and all((u['rawName'],u['gender'],u['recommendation'])==(can[n]['rawName'],can[n]['gender'],can[n]['recommendation']) for n,u in vc.items()),(t,sid)
   r['candidateVotes']={bind(n):x['votes'] for n,x in vc.items()}
   r['candidatePage']=fp
   assert sum(r['candidateVotes'].values())==stats['valid_votes'],(sid,r['candidateVotes'],stats)
   targetedPrecinct.append(r)
  rs.append(r);groups[s['village']].append(r)
 for v,rr in sorted(groups.items()):
  x=rr[0]; ts=sumcols(rr,'statistics')
  tv1=tv[town,v]; assert tv1.keys()==can.keys()
  tvote={bind(n):r[0] for n,r in tv1.items()}
  if t=='040':
   cv=sumcols(rr,'candidateVotes')
   source={'method':'whole-fixed-precinct-rollup from CEC candidate pages','pages':[z['candidatePage'] for z in rr],'taiwanVotesRows':{bind(n):l for n,(_,l) in tv1.items()}}
   for cid,ve in cv.items():
    if tvote[cid]!=ve:voteDiff.append(dict(town=town,village=v,candidateId=cid,originalTaiwanVotes=tvote[cid],officialDerived=ve,source=source))
  else:
   cv=tvote; source={'file':'raw/tv.csv','rows':{bind(n):l for n,(_,l) in tv1.items()}}
  assert ts['valid_votes']==sum(cv.values()),(town,v,ts,cv)
  rvs.append(dict(**{k:x[k] for k in ('electionDate','office','electorate','countyCode','contestId','town','townCecId','village','villageCecId','referenceMapId')},unit='village',stationNumbers=[z['station'] for z in rr],statistics=ts,candidateVotes=cv,candidateSource=source))
 assert sumcols(rs,'statistics')==sumcols(rvs,'statistics')==ats
 assert sumcols(rvs,'candidateVotes')==districtVotes
 ss+=rs;vv+=rvs;tt.append(dict(town=town,townCecId=t,statistics=ats,candidateVotes=districtVotes,precincts=len(rs),villages=len(rvs),statisticsPage=ssub,votePage=vsub))
assert len(ss)==1790 and len(vv)==456 and {r['station'] for r in ss}==scope.keys()
assert sumcols(vv,'statistics')==sumcols(ss,'statistics')==cs
assert sumcols(vv,'candidateVotes')=={bind(n):r['votes'] for n,r in can.items()}
out=Path('out');out.mkdir(exist_ok=True)
def w(f,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (out/f).write_bytes(gzip.compress(b,mtime=0) if f.endswith('.gz') else b)
metrics=dict(precincts=len(ss),villages=len(vv),districts=len(tt),candidates=len(can),stationStatisticFields=len(ss)*4,villageStatisticFields=len(vv)*4,villageCandidateVotes=len(vv)*len(can),mainFieldMatches=mcount,total=cs,precinctCandidateVotesCoverage='Zhongshan only',targetedPrecincts=len(targetedPrecinct),targetedPrecinctVoteCells=sum(len(x['candidateVotes']) for x in targetedPrecinct),candidateCellsDifferingFromTaiwanVotes=len(voteDiff),exactPollingDayBoundary=False,octoberAmendedRows=len(am1),novemberAmendedRows=len(am2),unionOfAmendedRows=len(changes),rawNeighborDifferences=len(diff),candidateTextDifferences=raw_diffs,winner=marked['rawName'],winnerVotes=marked['votes'])
w('station-statistics.json.gz',ss);w('village-returns.json.gz',vv);w('official-page-index.json.gz',pages);w('scope-amendments.json.gz',{'amended':changes,'differences':diff});w('reconciliation.json.gz',dict(candidateList={bind(n):r for n,r in can.items()},cityStatisticsPage=sf,cityVotePage=cf,certifiedWinnerPage=1,districts=tt));w('metrics.json',metrics);w('candidate-conflicts.json',voteDiff)
print(json.dumps(metrics,ensure_ascii=False))
