from bulletin import parse_pdf, cleaned
from pathlib import Path
from collections import Counter,defaultdict
import json,csv,gzip,subprocess,re
from lxml import html
from hashlib import sha256
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
CEC='https://vote.cec.gov.tw/2026-local/zh-TW/'
def j(p):return json.loads(gzip.decompress(Path(p).read_bytes()) if p.endswith('.gz') else Path(p).read_bytes())
sources=j('sources.json')
for f,r in sources.items():assert sha256(Path(f).read_bytes()).hexdigest()==r['sha256'],f
main=j('history-2026.json')
prior={r['station']:r for r in j('raw/scope.json.gz')}
pdf_scope,orphans=parse_pdf('amendment.pdf')
assert not orphans,orphans
assert len(prior)==1479
geo={(r['town'],r['village']):r['referenceMapId'] for r in prior.values()}
current=set(geo.values())
assert len(geo)==len(current)==529
bytown=defaultdict(list)
for stid,r in prior.items():bytown[r['townCecId']].append(stid)
assert len(bytown)==13
def online(code,tag):
 online=defaultdict(list)
 for town in j(f'raw/special-{code}.json')['depts']:
  t=town['deptCode']
  for v in town['lis']:
   for station in v['tboxs']:
    sid=station['tboxNo']; assert prior[sid]['townCecId']==t
    assert (prior[sid]['town'],v['liName']) in geo
    raw=station['ScopeLiName'];plain=html.fromstring('<div>'+raw+'</div>').text_content()
    mode='excluded' if f'不含{tag}原住民議員' in plain else 'relocated_here' if f'{tag}原住民議員異動至本所' in plain else 'normal'
    assert mode!='normal' or plain==v['liName'],(tag,sid,plain,v['liName'])
    online[sid].append(dict(village=v['liName'],rawScope=raw,scopeText=plain,mode=mode))
 return online
def num(s):return int(s.replace(',',''))
def st(a):
 s=dict(zip(K,map(num,a[1:5])));r,b,v,i=map(s.get,K)
 assert r>=b==v+i
 return s
def total(rows):
 q=Counter(dict.fromkeys(K,0))
 for s in rows:q.update(s)
 return dict(q)
def pdf(name,page):return subprocess.check_output(['pdftotext','-f',str(page),'-l',str(page),'-layout',name,'-']).decode()
legal=pdf('legal.pdf',4); winners=pdf('winners.pdf',9).split('(四)臺中市')[0]
assert '桃園市之平地原住民' in legal and '桃園市之山地原住民' in legal
win=[]
for line in winners.splitlines():
 m=re.search(r'(\S+)\s+([男女])\s+\d{2,3}\.\d{2}\.\d{2}\s+(\S+)\s+([\d,]+)\s*$',line)
 if m:win.append(dict(name=m[1],gender=m[2],party=m[3],votes=num(m[4])))
signed={13:win[-8:-4],14:win[-4:]}
assert [r['name'] for r in signed[13]]==['林志強','陳卉蓁','楊進福','王仙蓮']
assert [r['name'] for r in signed[14]]==['簡志偉','陳瑛','蘇偉恩','曾庭筠']
pages={};rows=[];units=[];rec=[];summaries=[];diffs=[];main_matches=0
def page(kind,d,t='000'):
 p=f'{kind}/68000{d:02}{t}0000000.html';f=p.replace('/','_');b=Path('raw',f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'));title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert f'桃園市 直轄市議員選舉 第{d}選舉區' in title and ('選舉概況' if kind=='ST' else '候選人得票數') in title,(f,title)
 if t!='000':assert prior[bytown[t][0]]['town'] in title
 pages[f]={'url':CEC+p,'sha256':sha256(b).hexdigest(),'title':title}
 return f,[[c.text_content().strip() for c in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
def votes(tab):
 z={r[1]:{'name':r[2], 'gender':r[3],'votes':num(r[4]),'party':r[6],'electedMark':r[0]} for r in tab}
 assert len(z)==len(tab)
 return z
def norm(t):return t.translate(str.maketrans('區園壢楊蘆龜龍鎮觀復興','区园坜杨芦龟龙镇观复兴'))
for d,e,kind,tag,code in [(13,'plains','T2','平地','03'),(14,'mountain','T3','山地','02')]:
 web=online(code,tag)
 changes=[dict(station=s,town=prior[s]['town'],**r) for s,v in web.items() for r in v if r['mode']!='normal']
 assert Counter((r['town'],r['village']) for r in changes if r['mode']=='relocated_here')==Counter((r['town'],r['village']) for r in changes if r['mode']=='excluded')
 cid=f'council:68000:{d:02}'
 cf,cv=page(kind,d); df,ds=page('ST',d)
 can=votes(cv); official=st(ds[0]); assert ds[0][0]=='總計'
 assert sum(c['votes'] for c in can.values())==official['valid_votes']
 marked=[c for c in can.values() if c['electedMark']]
 assert len(marked)==4
 def ident(x):return (x['name'],x['gender'],x['party'].replace('無黨籍及未經政黨推薦','無'),x['votes'])
 assert {ident(r) for r in marked}=={ident(r) for r in signed[d]},(d,marked,signed[d])
 co,=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']==e]
 assert co['seats']==4 and co['reserved_seats']==1
 main_matches+=2
 for k in K:
  assert official[k]==co[k],(d,k,official[k],co[k]);main_matches+=1
 pm=[x for x in main['rows'] if x['level']=='district' and x['type']=='council' and x['district']==co['district_name'] and x['electorate']==e]
 idx={str(x['number']):x for x in pm}
 assert idx.keys()==can.keys()
 bind=lambda nr:idx[nr]['candidateId']
 for n,c in can.items():
  p=idx[n]
  assert (p['votes'],p['gender'],p['elected'])==(c['votes'],c['gender'],bool(c['electedMark']))
  main_matches+=3
 csvf=f'raw/{tag}.csv'; tv={}; locations={}; notes=Counter()
 for lineno,x in enumerate(csv.DictReader(open(csvf,encoding='utf-8-sig')),2):
  assert x['縣市']=='桃園市' and x['屆期']=='2026' and x['選區']==f'桃園市第{d:02}選舉區'
  n=x['號次'];g=(x['鄉鎮市區'],x['村里'])
  assert (x['候選人'],x['政黨'])==(can[n]['name'],can[n]['party']),(g,x,can[n])
  entry=tv.setdefault(g,{})
  assert n not in entry
  entry[n]={'candidateId':bind(n),'votes':num(x['得票數']),'csvLine':lineno}
 for g,entries in tv.items():
  assert entries.keys()==can.keys()
  for v in g[1].split('、'):
   k=(g[0],v);assert k not in locations and k in geo,(g,k);locations[k]=g
 assert locations.keys()==geo.keys()
 dr=[];du=[];subtotals=[];mapped=defaultdict(list);unknownTown=set()
 for t,sids in sorted(bytown.items()):
  town=prior[sids[0]]['town'];sf,sr=page('ST',d,t); tf,tr=page(kind,d,t)
  assert sr[0][0]=='總計'
  os={r[0]:st(r) for r in sr[1:]}; assert set(os)==set(sids) and len(os)==len(sr)-1
  ts=st(sr[0]); assert total(os.values())==ts
  assert [st(r) for r in ds[1:] if r[0]==town]==[ts]
  cur=votes(tr); assert cur.keys()==can.keys()
  tvTot=Counter({n:0 for n in can})
  for (geoTown,_),e2 in tv.items():
   if geoTown==town:tvTot.update({n:r['votes'] for n,r in e2.items()})
  assert {n:r['votes'] for n,r in cur.items()}==dict(tvTot),(d,town,cur,tvTot)
  tp={r['candidateId']:r['votes'] for r in main['rows'] if r['type']=='council' and r['district']==co['district_name'] and r['electorate']==e and r['level']=='town' and r['town']==norm(town)}
  if tp:
   assert tp=={bind(n):v for n,v in tvTot.items()},(d,town,tp,tvTot)
   main_matches+=len(tp)
  assert sum(tvTot.values())==ts['valid_votes']
  subtotals.append({'town':town,'stats':ts,'statisticsPage':sf,'candidatePage':tf,'candidateVotes':{bind(n):v for n,v in tvTot.items()}})
  for sid,s in sorted(os.items()):
   p=prior[sid]
   raw=[r for r in pdf_scope.get(sid,[]) if r['ballotTag'] in (tag+'原住民','平地/山地原住民')]
   assert all(r['town']==town for r in raw)
   docs={cleaned(r['villageRaw']) for r in raw}
   info=web.get(sid,[])
   net={r['village'] for r in info if r['mode']!='excluded'}
   # A map candidate requires the two official scope records to agree.
   # A contradictory, absent, or cross-unit label is retained without allocating its votes.
   chosen={locations.get((town,v)) for v in docs}
   group=next(iter(chosen))[1] if docs and docs==net and len(chosen)==1 and None not in chosen else None
   state='zero_electorate' if not s[K[0]] else 'explicit_scope_matches_original_unit' if group else 'unresolved_ballot_scope'
   if state=='unresolved_ballot_scope':unknownTown.add(town)
   c={'electionDate':'2026-11-28','office':'council','electorate':e,'countyCode':'68000','contestId':cid,'town':town,'townCecId':t,'station':sid,'unit':'precinct','statistics':s,'scopeStatus':state,'evidenceOnlyScopeVillages':sorted(docs),'originalUnitLabel':group if state=='explicit_scope_matches_original_unit' else None,'ballotNoticeRows':raw,'officialOnlineScope':info,'source':dict(statisticsPage=sf,statisticsRow=sid,scopeFiles=sorted({r['file'] for r in raw}),online=f'raw/special-{code}.json')}
   dr.append(c)
   if state=='explicit_scope_matches_original_unit': mapped[town,group].append(c)
  assert len(set(sids))==len(sids)
 assert total(r['statistics'] for r in dr)==official
 for g,entries in sorted(tv.items()):
  town,label=g; names=label.split('、'); rr=mapped[g]
  stat=total(r['statistics'] for r in rr)
  v={r['candidateId']:r['votes'] for r in entries.values()}
  expected=sum(v.values())
  status='partial_or_unresolved_mapping'
  if rr and stat['valid_votes']==expected and town not in unknownTown:status='mapped_statistics_reconciled'
  if not rr and expected==0:status='original_zero_candidate_votes_no_mapped_precinct'
  c=dict(electionDate='2026-11-28',office='council',electorate=e,countyCode='68000',contestId=cid,town=town,unit='village' if len(names)==1 else 'combined_villages',rawVillageLabel=label,memberVillages=names,referenceMapIds=[geo[town,n] for n in names],candidateVotes=v,candidateSource=dict(file=csvf,rows={r['candidateId']:r['csvLine'] for r in entries.values()}),mappedStationNumbers=[r['station'] for r in rr],mappedPrecinctStatistics=stat if rr else None,mappingStatus=status,sourceValidVotes=expected,fullyMappedStatistics=stat if rr and status=='mapped_statistics_reconciled' else None)
  du.append(c)
 reconciledStats=total(r['fullyMappedStatistics'] for r in du if r['fullyMappedStatistics'] is not None)
 uv=Counter()
 for g in du:uv.update(g['candidateVotes'])
 assert dict(uv)=={bind(n):r['votes'] for n,r in can.items()}
 both=sum(any(x['ballotTag']=='平地/山地原住民' for x in v) for v in pdf_scope.values())
 byst=Counter(r['scopeStatus'] for r in dr);unres=total(r['statistics'] for r in dr if r['scopeStatus']=='unresolved_ballot_scope')
 summaries.append(dict(electorate=e,contestId=cid,statistics=official,reconciledScopeStatistics=reconciledStats,stations=len(dr),zeroElectorateStations=byst['zero_electorate'],mappedStations=byst['explicit_scope_matches_original_unit'],unresolvedStations=byst['unresolved_ballot_scope'],unresolvedStatistics=unres,originalVillageUnits=len(du),combinedVillageUnits=sum(r['unit']=='combined_villages' for r in du),villageCandidateCells=sum(len(r['candidateVotes']) for r in du),villageVerifiedStatisticsUnits=sum(r['fullyMappedStatistics'] is not None for r in du),bothBallotsListedStations=both,officialRelocationPairs=len(changes)//2,certifiedWinners=signed[d]))
 rec.append(dict(contestId=cid,officialStatisticsPage=df,officialCandidatePage=cf,legalDistrictPage=4,certifiedWinnerPage=9,relocationEvidence=changes,candidates=[{**r,'number':n,'candidateId':bind(n)} for n,r in can.items()],townSubtotals=subtotals))
 rows+=dr;units+=du
out=Path('out');out.mkdir(exist_ok=True)
def write(f,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (out/f).write_bytes(gzip.compress(b,mtime=0) if f.endswith('.gz') else b)
metrics=dict(physicalStations=1479,stationBallotRecords=len(rows),stationStatisticsFields=4*len(rows),referenceVillageIds=len(current),precinctCandidateVotesIncluded=False,exactElectionDayBoundariesConfirmed=False,mainMatched=main_matches,ballots=summaries)
write('station-ballot-statistics.json.gz',rows);write('original-village-units.json.gz',units);write('reconciliation.json.gz',rec);write('official-page-index.json.gz',pages);write('metrics.json',metrics)
print(json.dumps(metrics,ensure_ascii=False))
