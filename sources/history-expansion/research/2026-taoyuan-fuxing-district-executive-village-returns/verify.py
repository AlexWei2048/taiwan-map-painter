from pathlib import Path
from hashlib import sha256
from lxml import html
from collections import defaultdict,Counter
import json,gzip,csv,subprocess
P='https://vote.cec.gov.tw/2026-local/zh-TW/'
C='township:68000:68000130'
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
 assert '桃園市 直轄市原住民區長選舉 復興區 ' in title and s in title,(f,title)
 pages[f]=dict(url=P+url,sha256=sha256(b).hexdigest(),table=title)
 return [[c.text_content().strip() for c in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
g=read('SD.html','SD/68000001300000000.html','選舉概況')
r,=read('TD.html','TD/68000001300000000.html','候選人得票數')
assert r[0]=='◎' and r[1]=='1';assert g[0][0]=='總計'
tot=stat(g[0]);cohort={x[0]:stat(x) for x in g[1:]}
assert len(cohort)==len(g)-1==11
scope={x['station']:x for x in json.loads(gzip.decompress(Path('scope.json.gz').read_bytes())) if x['townCecId']=='130'}
assert scope.keys()==cohort.keys()
m=json.loads(Path('history-2026.json').read_bytes()); co,=[x for x in m['contests'] if x['contest_id']==C]
assert tot=={k:co[k] for k in K}
cand,=[x for x in m['rows'] if x['type']=='township' and x['county']=='桃园市' and x['candidateId'].startswith(C+':')]
assert str(cand['number'])==r[1] and cand['votes']==num(r[4]) and cand['gender']==r[3] and cand['elected'] and cand['votes']==tot['valid_votes']
cid=cand['candidateId'];st=[];vv=[];groups=defaultdict(list)
for s,statistic in sorted(cohort.items()):
 x,=read('precinct/'+s+'.html',f'TD/6800000130000{s}.html','候選人得票數')
 assert x[1:4]==r[1:4] and x[6]==r[6]
 assert num(x[4])==statistic['valid_votes']
 p=scope[s]
 q=dict(electionDate='2026-11-28',office='township',electionKind='indigenous_district_executive',electorate='regional',countyCode='68000',contestId=C,town='復興區',townCecId='130',unit='precinct',station=s,village=p['village'],villageCecId=p['villageCecId'],referenceMapId=p['referenceMapId'],statistics=statistic,candidateVotes={cid:num(x[4])},statisticsPage='SD.html',candidatePage=f'precinct/{s}.html',scopeEvidence={'generalRegistryPR':787,'pdf':p['scopeNoticeFile'],'page':p['scopeNoticePage'],'scopeCaveat':'national operations p34: ordinary local ballots are not the transferred indigenous council vote'})
 groups[p['village']].append(q);st.append(q)
tv={}
for i,v in enumerate(csv.DictReader(open('village.csv',encoding='utf-8-sig')),2):
 assert (v['屆期'],v['縣市'],v['鄉鎮市區'],v['選區'],v['號次'],v['候選人'])==('2026','桃園市','復興區','復興區','1',r[2])
 assert v['村里'] not in tv
 tv[v['村里']]=(num(v['得票數']),i)
assert tv.keys()==groups.keys() and len(tv)==10
def sums(r,k):
 d=Counter()
 for x in r:d.update(x[k])
 return dict(d)
for v,rr in sorted(groups.items()):
 fs=sums(rr,'statistics');vs=sums(rr,'candidateVotes')
 assert fs['valid_votes']==vs[cid]==tv[v][0],(v,fs,vs,tv[v])
 p=rr[0]
 row={k:p[k] for k in ('electionDate','office','electionKind','electorate','countyCode','contestId','town','townCecId','village','villageCecId','referenceMapId')}
 vv.append(dict(**row,unit='village',stationNumbers=[x['station'] for x in rr],statistics=fs,candidateVotes=vs,taiwanVotesCsvRow=tv[v][1]))
assert sums(vv,'statistics')==sums(st,'statistics')==tot
assert sums(vv,'candidateVotes')==sums(st,'candidateVotes')=={cid:cand['votes']}
metrics=dict(candidateName=r[2],marksOfficial=r[0],precincts=len(st),villages=len(vv),statistics=tot,precinctCandidateCells=len(st),precinctStatisticsFields=4*len(st),villageCandidateCells=len(vv),villageStatisticsFields=4*len(vv),stationDenominatorDifferencesVsMayor=sum(q['statistics'][K[0]]!=scope[q['station']]['statistics'][K[0]] for q in st),exactBoundariesVerified=False,signedWinnerAnnouncementIndependentlyVerified=False)
out=Path('out');out.mkdir(exist_ok=True)
for f,x in [('station-returns.json',st),('village-returns.json',vv),('page-index.json',pages),('metrics.json',metrics)]:
 (out/f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(metrics,ensure_ascii=False))
