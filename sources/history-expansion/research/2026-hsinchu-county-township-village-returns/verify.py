"""Rebuild the 2026 Hsinchu County township executive station and village research (Python + lxml)."""
from pathlib import Path
from lxml import html
from hashlib import sha256
from collections import Counter,defaultdict
import csv,json,gzip,re,sys,subprocess

CO='10004'
TOWN={'010': ('竹北市', '竹北市'), '020': ('竹東鎮', '竹东镇'), '030': ('新埔鎮', '新埔镇'), '040': ('關西鎮', '关西镇'), '050': ('湖口鄉', '湖口乡'), '060': ('新豐鄉', '新丰乡'), '070': ('芎林鄉', '芎林乡'), '080': ('橫山鄉', '横山乡'), '090': ('北埔鄉', '北埔乡'), '100': ('寶山鄉', '宝山乡'), '110': ('峨眉鄉', '峨眉乡'), '120': ('尖石鄉', '尖石乡'), '130': ('五峰鄉', '五峰乡')}
KEYS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
CEC='https://vote.cec.gov.tw/2026-local/zh-TW/'
INFO='https://info.cec.gov.tw/vote2026/static/json/'
scope_paths={'01.json':'tbox/10004/0110004.json'}
source={}
def j(p):
 b=Path(p).read_bytes()
 name=Path(p).name
 if name in scope_paths:
  source[name]={'url':INFO+scope_paths[name],'sha256':sha256(b).hexdigest()}
 return json.loads(gzip.decompress(b) if p.endswith('.gz') else b)
evidence=j('sources.json')
def check_hash(path,key):
 assert sha256(Path(path).read_bytes()).hexdigest()==evidence[key]['sha256'],path
check_hash(sys.argv[1],'parent')
check_hash(sys.argv[2],'referenceMap')
for name,key in [('raw/scope/01.json','scope'),('prev/reference-match.json.gz','previousReference'),('prev/notice-page-index.json.gz','previousNotice'),('prev/station-returns.json.gz','previousMayor'),('raw/taiwanvotes.csv','taiwanvotes'),('winners-alt.pdf','winners'),('legal-alt.pdf','legalAttachment')]:
 check_hash(name,key)
vill={}; nb={}
notice=j('prev/notice-page-index.json.gz')
for d in j('raw/scope/01.json')['depts']:
 for v in d['lis']:
  key=d['deptCode'],v['liCode']
  assert key not in nb
  nb[key]=v['liName']
  for s in v['tboxs']:
   sid=s['tboxNo']; n=notice[sid]
   assert sid not in vill and s['ScopeLiName']==v['liName']==n['village'] and s['neighbor']==n['onlineNeighborRaw']
   vill[sid]={'townCecId':key[0],'villageCecId':key[1],'village':v['liName'],'neighborRaw':[s['neighbor']],'scopeNoticePage':n['page'],'bulletinNeighborScope':n['printedNeighborNormalized'],'neighborComparison':n['neighborComparison']}
assert set(vill)==set(notice)=={f'{i:04d}' for i in range(1,493)}
assert len(nb)==len({(v['townCecId'],v['villageCecId']) for v in vill.values()})==193
ref=j('prev/reference-match.json.gz')['rows']
assert {(r['townCecId'],r['villageCecId']):r['cecVillage'] for r in ref}==nb
current={r['id']:r for r in j(sys.argv[2]) if r['county']=='新竹县'}
assert set(current)=={r['referenceMapId'] for r in ref} and len(current)==193
assert all((current[r['referenceMapId']]['town'],current[r['referenceMapId']]['name'])==(r['referenceTown'],r['referenceVillage']) for r in ref)
ref_ids={(r['townCecId'],r['villageCecId']):r['referenceMapId'] for r in ref}
def pdf_pages(path):
 return subprocess.check_output(['pdftotext','-f','1','-l','2','-layout',path,'-']).decode().split(chr(12))
seats={r['town']:{'seats':r['seats'],'sourcePage':2,'method':'manual transcription of scanned official table'} for r in j('legal-seat-transcript.json')}
assert set(seats)=={x[0] for x in TOWN.values()} and all(r['seats']==1 for r in seats.values()),seats
def num(v):return int(v.replace(',',''))
def read(k,t='000',s='0000'):
 p=f'{k}/{CO}00{t}000{s}.html'
 f=p.replace('/','_')
 b=(Path('raw')/f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '新竹縣 鄉鎮市長選舉' in title and ('候選人得票數' if k=='TD' else '選舉概況') in title and (t=='000' or TOWN[t][0] in title),(p,title)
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
formal={}
cname=str.maketrans('吳聖凱遠國陳樓楊興劉鄭煒傑達鏡湯鈴聲瑋鍾寧溫龍華維書臺樑','吴圣凯远国陈楼杨兴刘郑炜杰达镜汤铃声玮钟宁温龙华维书台梁')
partyname={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','無黨籍及未經政黨推薦':'无党籍'}
st=[];vis=[];results=[];used=set()
for t,(town,town_short) in TOWN.items():
 cid='township:'+CO+':'+CO+t
 h,rows=read('TD',t)
 full=votes(rows)
 ct=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']=='regional']
 assert len(ct)==1 and ct[0]['seats']==1 and ct[0]['scope_names']==[town_short],(cid,ct)
 c=ct[0]
 pr=[r for r in main['rows'] if r['type']=='township' and r['county']=='新竹县' and r['town']==town_short and r['level']=='town']
 pr={str(r['number']):r for r in pr}
 assert set(pr)==set(full)
 for n,x in full.items():
  assert (x['rawName'].translate(cname),partyname[x['recommendation']],x['gender'])==(pr[n]['name'],pr[n]['party'],pr[n]['gender']),(town,n,x,pr[n])
 assert {n:(x['votes'],x['elected']) for n,x in pr.items()}=={n:(x['votes'],x['markRaw']=='◎') for n,x in full.items()}
 assert sum(x['markRaw']=='◎' for x in full.values())==1
 formal[town]=next((n,x) for n,x in full.items() if x['markRaw']=='◎')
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
  rec={'electionDate':'2026-11-28','office':'township','electorate':'regional','countyCode':CO,'contestId':cid,'town':town,'townCecId':t,'village':sv['village'],'villageCecId':sv['villageCecId'],'referenceMapId':ref_ids[t,sv['villageCecId']]}
  row={**rec,'unit':'precinct','station':sid,'statistics':stat,'candidateVotes':vv,'neighborRaw':sv['neighborRaw'],'bulletinNeighborScope':sv['bulletinNeighborScope'],'neighborComparison':sv['neighborComparison'],'source':{'votePage':f,'statsPage':sf,'statsRow':sid,'scopeFile':'01.json','voterCode':'01','scopeNoticePage':sv['scopeNoticePage'],'scopeSourcePR':773}}
  station_rows.append(row)
  grouped[sv['villageCecId']].append(row)
 village_rows=[]
 for k,g in sorted(grouped.items()):
  gstat,gv=add_group(g)
  check(gstat,gv)
  village_rows.append({**{a:g[0][a] for a in rec},'unit':'village','stationNumbers':[r['station'] for r in g],'statistics':gstat,'candidateVotes':gv,'method':'whole-station rollup using explicit voting-date general elector village'})
 assert add_group(station_rows)==add_group(village_rows)==(q,cv)
 st+=station_rows;vis+=village_rows
 results.append({'town':town,'contestId':cid,'statistics':q,'candidates':full,'candidateBindings':{no:{'candidateId':r['candidateId'],'projectName':r['name']} for no,r in pr.items()},'stationCount':len(station_rows),'villageCount':len(village_rows),'parentFieldsCompared':4+5*len(full),'statsPage':sf,'votesPage':h})
assert len(st)==492 and len(vis)==193 and len(source)==519 and len(results)==13 and set(vill)==used
official={}
for page,pdftext in enumerate(pdf_pages('winners-alt.pdf')[:2],1):
 for line in pdftext.splitlines():
  m=re.fullmatch(r'\s*新竹縣(\S+[市鎮鄉])\s+(\S+)\s+([男女])\s+\d{2,3}\.\d{2}\.\d{2}\s+(\S+)\s+([\d,]+)\s*',line)
  if not m:continue
  t,name,gender,party,v=m.groups()
  assert t not in official
  n,c=formal[t]
  assert (name,gender,party,num(v))==(c['rawName'],c['gender'],('無' if c['recommendation']=='無黨籍及未經政黨推薦' else c['recommendation']),c['votes']),(t,c,line)
  official[t]={'ballotNumber':n,'winnerName':name,'gender':gender,'formalRecommendationRaw':party,'votes':num(v),'noticePage':page}
assert set(official)==set(formal) and len(official)==13
tv={}
by_t={x['town']:x for x in results}
with Path('raw/taiwanvotes.csv').open(encoding='utf-8-sig',newline='') as fp:
 for row in csv.DictReader(fp):
  assert (row['選舉名稱'],row['屆期'],row['縣市'],row['選區'])==('2026年鄉鎮市長選舉','2026','新竹縣',row['鄉鎮市區'])
  town,v,no=row['鄉鎮市區'],row['村里'],row['號次']
  c=by_t[town]['candidates'][no]
  assert row['候選人']==c['rawName'] and row['政黨']==c['recommendation'],(town,no,row,c)
  k=(town,v,no)
  assert k not in tv
  tv[k]=num(row['得票數'])
proj_id_to_no={r['candidateId']:str(r['number']) for r in main['rows'] if r['type']=='township' and r['county']=='新竹县'}
expected_tv={(r['town'],r['village'],proj_id_to_no[k]):v for r in vis for k,v in r['candidateVotes'].items()}
assert set(tv)==set(expected_tv) and len(tv)==456,(set(tv)-set(expected_tv),set(expected_tv)-set(tv))
assert tv==expected_tv,[(k,tv[k],v) for k,v in expected_tv.items() if tv[k]!=v]
mr={r['station']:r['statistics']['registered_voters'] for r in json.loads(gzip.decompress(Path('prev/station-returns.json.gz').read_bytes()))}
assert set(mr)==used
diff=[]
for r in st:
 sid=r['station']; town_electors=r['statistics']['registered_voters']
 if town_electors!=mr[sid]:
  diff.append({'station':sid,'townCecId':r['townCecId'],'townshipRegisteredVoters':town_electors,'magistrateRegisteredVoters':mr[sid]})
assert sum(x['magistrateRegisteredVoters']-x['townshipRegisteredVoters'] for x in diff)==sum(mr.values())-add_group(vis)[0]['registered_voters']

def dump(path,obj):
 Path(path).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
for name,rows in [('station-returns',st),('village-returns',vis)]:
 Path(name+'.json.gz').write_bytes(gzip.compress(json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'contests':len(results),'candidates':sum(len(r['candidates']) for r in results),'stations':len(st),'villages':len(vis),'stationCandidateCells':sum(len(r['candidateVotes']) for r in st),'villageCandidateCells':sum(len(r['candidateVotes']) for r in vis),'stationStatisticsCells':4*len(st),'villageStatisticsCells':4*len(vis),'parentFieldsCompared':sum(r['parentFieldsCompared'] for r in results),'totalStatistics':add_group(vis)[0],'referenceMapMatches':len(ref),'differingElectorates':len(diff)}
dump('crosscheck.json',{'metrics':metrics,'contests':results,'taiwanvotesVillageCandidateCellsMatched':len(tv),'legalSeats':seats,'officialWinnerRows':official,'independentSources':{'nccu':'unchecked for corresponding 2026 detailed records; not a claim of no record','taiwanvotes':'record; same-origin CEC dissemination, not independent original'},'boundary':'reference only'})
dump('source-manifest.json',source)
dump('electorate-differences.json',{'otherBallot':'mayor','sourcePR':773,'scope':'both registered electorates, no correction or extrapolation','rows':diff})
print(metrics)
