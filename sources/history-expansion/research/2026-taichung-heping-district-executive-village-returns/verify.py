from pathlib import Path
from hashlib import sha256
from lxml import html
from collections import defaultdict,Counter
import json,gzip,csv,subprocess
P='https://vote.cec.gov.tw/2026-local/zh-TW/'
C='township:66000:66000290'
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
sources=json.loads(Path('sources.json').read_bytes())
for f,x in sources.items():assert sha256(Path(f).read_bytes()).hexdigest()==x['sha256'],f
pg=subprocess.check_output(['pdftotext','-f','34','-l','34','-layout','operations.pdf','-']).decode()
assert '其他地方公職人員選舉權' in pg and '分赴兩地投票' in pg
def num(x):return int(x.replace(',',''))
def stat(r):
 x=dict(zip(K,map(num,r[1:5])))
 a,b,c,d=(x[k] for k in K);assert a>=b==c+d
 return x
pages={}
def read(f,url,s):
 b=Path(f).read_bytes(); h=html.fromstring(b.decode('utf-8-sig'));title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '臺中市 直轄市原住民區長選舉 和平區 ' in title and s in title,(f,title)
 pages[f]=dict(url=P+url,sha256=sha256(b).hexdigest(),table=title)
 return [[c.text_content().strip() for c in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
g=read('SD.html','SD/66000002900000000.html','選舉概況')
rs=read('TD.html','TD/66000002900000000.html','候選人得票數')
official={r[1]:r for r in rs}
assert len(official)==len(rs)==5
assert g[0][0]=='總計'
tot=stat(g[0]);cohort={x[0]:stat(x) for x in g[1:]}
assert len(cohort)==len(g)-1==17
scope={x['station']:x for x in json.loads(gzip.decompress(Path('scope.json.gz').read_bytes())) if x['townCecId']=='290'}
assert scope.keys()==cohort.keys()
m=json.loads(Path('history-2026.json').read_bytes()); co,=[x for x in m['contests'] if x['contest_id']==C]
assert tot=={k:co[k] for k in K}
cands={str(x['number']):x for x in m['rows'] if x['type']=='township' and x['county']=='台中市' and x['candidateId'].startswith(C+':')}
assert cands.keys()==official.keys()
for n,r in official.items():
 c=cands[n]
 assert c['votes']==num(r[4]) and c['gender']==r[3] and c['elected']==(r[0]=='◎'),(c,r)
tot_votes={c['candidateId']:c['votes'] for c in cands.values()}
assert sum(tot_votes.values())==tot['valid_votes']
precinct_notices=[]
for i in (61,62):
 p=subprocess.check_output(['pdftotext','-f',str(i),'-l',str(i),'-layout','notice.pdf','-']).decode()
 for s,x in scope.items():
  if x['scopeNoticePage']!=i:continue
  rows=[j for j,line in enumerate(p.splitlines()) if s+'投開票所' in line]
  assert len(rows)==1,(s,rows)
  ix=rows[0]; assert x['village'] in '\n'.join(p.splitlines()[ix-1:ix+2]),(x,p.splitlines()[ix-1:ix+2])
st=[];vv=[];groups=defaultdict(list)
for s,statistic in sorted(cohort.items()):
 rr=read('precinct/'+s+'.html',f'TD/6600000290000{s}.html','候選人得票數')
 assert len(rr)==5 and {r[1] for r in rr}==official.keys()
 for r in rr:
  assert r[1:4]==official[r[1]][1:4] and r[6]==official[r[1]][6]
 votes={cands[r[1]]['candidateId']:num(r[4]) for r in rr}
 assert sum(votes.values())==statistic['valid_votes']
 p=scope[s]
 q=dict(electionDate='2026-11-28',office='township',electionKind='indigenous_district_executive',electorate='regional',countyCode='66000',contestId=C,town='和平區',townCecId='290',unit='precinct',station=s,village=p['village'],villageCecId=p['villageCecId'],referenceMapId=p['referenceMapId'],statistics=statistic,candidateVotes=votes,statisticsPage='SD.html',statisticsRow=s,candidatePage=f'precinct/{s}.html',scopeEvidence={'generalRegistryPR':792,'pdf':p['scopeNoticeFile'],'page':p['scopeNoticePage'],'row':p['scopeNoticeRow'],'rawVillage':p['scopeGeneralVillageRaw'],'rawNeighbors':p['scopeGeneralNeighborsRaw'],'scopeCaveat':'national operations p34 distinguishes district chief and relocated council ballots'})
 groups[p['village']].append(q);st.append(q)
tv=defaultdict(dict)
for i,v in enumerate(csv.DictReader(open('village.csv',encoding='utf-8-sig')),2):
 n=v['號次']
 assert (v['屆期'],v['縣市'],v['鄉鎮市區'],v['選區'],v['候選人'],v['政黨'])==('2026','臺中市','和平區','和平區',official[n][2],official[n][6])
 assert n not in tv[v['村里']]
 tv[v['村里']][n]=(num(v['得票數']),i)
assert tv.keys()==groups.keys() and len(tv)==8
def sums(r,k):
 d=Counter()
 for x in r:d.update(x[k])
 return dict(d)
for v,rr in sorted(groups.items()):
 fs=sums(rr,'statistics');vs=sums(rr,'candidateVotes')
 assert tv[v].keys()==official.keys()
 assert fs['valid_votes']==sum(vs.values()) and vs=={cands[n]['candidateId']:d[0] for n,d in tv[v].items()},(v,fs,vs,tv[v])
 p=rr[0]
 row={k:p[k] for k in ('electionDate','office','electionKind','electorate','countyCode','contestId','town','townCecId','village','villageCecId','referenceMapId')}
 vv.append(dict(**row,unit='village',stationNumbers=[x['station'] for x in rr],statistics=fs,candidateVotes=vs,taiwanVotesCsvRows={cands[n]['candidateId']:d[1] for n,d in tv[v].items()}))
assert sums(vv,'statistics')==sums(st,'statistics')==tot
assert sums(vv,'candidateVotes')==sums(st,'candidateVotes')==tot_votes
metrics=dict(candidates=[dict(number=n,rawName=r[2],candidateId=cands[n]['candidateId'],gender=r[3],votes=num(r[4]),recommendationRaw=r[6],elected=(r[0]=='◎')) for n,r in official.items()],precincts=len(st),villages=len(vv),statistics=tot,precinctCandidateCells=len(st)*len(cands),precinctStatisticsFields=4*len(st),villageCandidateCells=len(vv)*len(cands),villageStatisticsFields=4*len(vv),stationDenominatorDifferencesVsMayor=sum(q['statistics'][K[0]]!=scope[q['station']]['statistics'][K[0]] for q in st),exactBoundariesVerified=False,signedWinnerAnnouncementIndependentlyVerified=False)
out=Path('out');out.mkdir(exist_ok=True)
for f,x in [('station-returns.json',st),('village-returns.json',vv),('page-index.json',pages),('metrics.json',metrics)]:
 (out/f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(metrics,ensure_ascii=False))
