from pathlib import Path
from hashlib import sha256
from collections import Counter,defaultdict
from lxml import html
import csv,gzip,json,subprocess,re
S=Path('sources.json')
def j(f):return json.loads(gzip.decompress(Path(f).read_bytes()) if str(f).endswith('.gz') else Path(f).read_bytes())
for f,s in j(S).items():assert sha256(Path(f).read_bytes()).hexdigest()==s['sha256']
pg=subprocess.check_output(['pdftotext','-f','34','-l','34','-layout','operations.pdf','-']).decode()
assert '其他地方公職人員選舉權' in pg and '分赴兩地投票' in pg
coverage={'360':'茂林區','370':'桃源區','380':'那瑪夏區'}
scope={p['station']:p for p in j('raw/scope.json.gz') if p['townCecId'] in coverage}
main=j('history-2026.json')
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
def N(s):return int(s.replace(',',''))
def stat(r):
 x=dict(zip(K,map(N,r[1:5])));a,b,c,d=map(x.get,K);assert a>=b==c+d;return x
pages={};rows=[];units=[];out=[]
def page(k,t,s='0000'):
 fn=f'{k}_6400000{t}000{s}.html';b=Path('raw',fn).read_bytes();h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '高雄市 直轄市原住民區長選舉 '+coverage[t] in title and ('候選人得票數' if k=='TD' else '選舉概況') in title,(fn,title)
 pages[fn]=dict(url='https://vote.cec.gov.tw/2026-local/zh-TW/'+fn.replace('_','/',1),sha256=sha256(b).hexdigest(),table=title)
 return fn,[[c.text_content().strip() for c in r.xpath('td')] for r in h.xpath('//tbody/tr')]
def sums(rs,k):
 a=Counter()
 for r in rs:a.update(r[k])
 return dict(a)
def text(s):return re.sub(r'\s+','',s)
tv=defaultdict(dict);texts=[]
for i,r in enumerate(csv.DictReader(open('raw/tv.csv',encoding='utf-8-sig')),2):
 assert r['縣市']=='高雄市' and r['屆期']=='2026' and r['鄉鎮市區'] in coverage.values() and r['選區']==r['鄉鎮市區']
 g=(r['鄉鎮市區'],r['村里']);n=r['號次'];assert n not in tv[g];tv[g][n]=r,i
assert set(tv)=={(p['town'],p['village']) for p in scope.values()}
for t,town in coverage.items():
 cid=f'township:64000:64000{t}'
 f,st=page('SD',t);vf,cv=page('TD',t)
 ss={r[0]:stat(r) for r in st[1:]};co,=[x for x in main['contests'] if x['contest_id']==cid]
 assert st[0][0]=='總計' and stat(st[0])=={k:co[k] for k in K}
 assert ss.keys()=={s for s,p in scope.items() if p['townCecId']==t}
 b={str(r['number']):r for r in main['rows'] if r['candidateId'].startswith(cid+':')}
 cn={r[1]:r for r in cv};assert b.keys()==cn.keys()
 for n,c in cn.items():assert (N(c[4]),c[3],c[0]=='◎')==(b[n]['votes'],b[n]['gender'],b[n]['elected'])
 coarse={b[n]['candidateId']:N(c[4]) for n,c in cn.items()}
 groups=defaultdict(list);rs=[];vs=[]
 for s,v in sorted(ss.items()):
  file,td=page('TD',t,s);assert {r[1] for r in td}==cn.keys() and len(td)==len(cn)
  assert all(r[1:4]==cn[r[1]][1:4] and r[6]==cn[r[1]][6] for r in td)
  vr={b[r[1]]['candidateId']:N(r[4]) for r in td};assert sum(vr.values())==v['valid_votes']
  a=scope[s];r=dict(electionDate='2026-11-28',countyCode='64000',office='township',electionKind='indigenous_district_executive',electorate='regional',contestId=cid,unit='precinct',station=s,town=town,townCecId=t,village=a['village'],villageCecId=a['villageCecId'],referenceMapId=a['referenceMapId'],candidateVotes=vr,statistics=v,statisticsPage=f,statisticsRow=s,candidatePage=file,scopeEvidence=dict(pr=801,expandedOdsRow=a['scopeNoticeExpandedRow'],ballotPolicyOperationsPDFPage=34))
  rs.append(r);groups[a['village']].append(r)
 for v,group in sorted(groups.items()):
  x=group[0];orig=tv[town,v];assert orig.keys()==cn.keys()
  tot=sums(group,'statistics');vot=sums(group,'candidateVotes')
  assert tot['valid_votes']==sum(vot.values()) and vot=={b[n]['candidateId']:N(r['得票數']) for n,(r,_) in orig.items()}
  for n,(r,_) in orig.items():
   assert r['政黨']==cn[n][6]
   if text(r['候選人'])!=text(cn[n][2]):
    xx=(cid,n,cn[n][2],r['候選人'])
    if xx not in texts:texts.append(xx)
  vs.append(dict(**{k:x[k] for k in ('electionDate','countyCode','office','electionKind','electorate','contestId','town','townCecId','village','villageCecId','referenceMapId')},unit='village',candidateVotes=vot,statistics=tot,stationNumbers=[z['station'] for z in group],candidateCsvRows={b[n]['candidateId']:i for n,(_,i) in orig.items()}))
 assert sums(vs,'statistics')==sums(rs,'statistics')==stat(st[0]) and sums(vs,'candidateVotes')==sums(rs,'candidateVotes')==coarse
 rows+=rs;units+=vs
 out.append(dict(contestId=cid,precincts=len(rs),villages=len(vs),statistics=stat(st[0]),candidatePage=vf,winners=[r[2] for r in cn.values() if r[0]=='◎']))
result=dict(precincts=len(rows),villages=len(units),precinctCandidateCells=sum(len(r['candidateVotes']) for r in rows),villageCandidateCells=sum(len(r['candidateVotes']) for r in units),precinctStatisticFields=4*len(rows),villageStatisticFields=4*len(units),differentFromMayorDenominator=sum(r['statistics'][K[0]]!=scope[r['station']]['statistics'][K[0]] for r in rows),rawCandidateNameVariants=texts,contests=out,signedWinnerAttachmentInspected=False,exactElectionBoundaryVerified=False)
p=Path('out');p.mkdir(exist_ok=True)
for f,obj in [('metrics.json',result),('station-returns.json',rows),('village-returns.json',units),('official-page-index.json',pages)]:
 (p/f).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(result,ensure_ascii=False))
