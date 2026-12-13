from scope import read_scope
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
prior={r['station']:r for r in j('prior.json.gz')}
ods=read_scope('raw/notice.ods')
assert set(prior)==set(ods)=={f'{i:04d}' for i in range(1,1088)}
current={r['id'] for r in j('map-villages-current-3.json') if r['county']=='彰化县'}
geo={(r['town'],r['rawVillage']):r['referenceMapId'] for r in prior.values()}
assert len(geo)==591 and set(geo.values())==current
bytown=defaultdict(list)
for s,r in prior.items():
 o=ods[s]
 assert (o['town'],o['generalVillage'])==(r['town'],r['rawVillage'])
 assert o['sheet']==r['source']['sheet']
 bytown[r['townCecId']].append(s)
assert len(bytown)==26
row_offsets=[dict(station=s,town=ods[s]['town'],sheet=ods[s]['sheet'],priorXmlRow=p['source']['odsRow'],expandedWorksheetRow=ods[s]['stationAnchorOdsRow'],unchangedPdfPage=p['source']['scopePdfPage']) for s,p in sorted(prior.items()) if p['source']['odsRow']!=ods[s]['stationAnchorOdsRow']]
assert len(row_offsets)==101 and {r['town'] for r in row_offsets}=={'員林市','埔鹽鄉'}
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
legal=pdf('legal.pdf',8); winners=pdf('winners.pdf',20)
assert '第9選舉區    彰化縣之平地原住民' in legal and '第10選舉區   彰化縣之山地原住民' in legal
pages={};rows=[];units=[];rec=[];summaries=[];diffs=[];main_matches=0
def page(kind,d,t='000'):
 p=f'{kind}/10007{d:02}{t}0000000.html';f=p.replace('/','_');b=Path('raw',f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'));title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert f'彰化縣 縣議員選舉 第{d}選舉區' in title and ('選舉概況' if kind=='ST' else '候選人得票數') in title,(f,title)
 if t!='000':assert prior[bytown[t][0]]['town'] in title
 pages[f]={'url':CEC+p,'sha256':sha256(b).hexdigest(),'title':title}
 return f,[[c.text_content().strip() for c in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
def votes(tab):
 z={r[1]:{'name':r[2], 'gender':r[3],'votes':num(r[4]),'party':r[6],'electedMark':r[0]} for r in tab}
 assert len(z)==len(tab)
 return z
def norm(t):return t.translate(str.maketrans('臺鎮鄉員鹽線壇園興頭','台镇乡员盐线坛园兴头'))
for d,e,kind,tag,winner,wvotes in [(9,'plains','T2','平地','陳榮妹',902),(10,'mountain','T3','山地','張瑋婷',439)]:
 cid=f'council:10007:{d:02}'
 cf,cv=page(kind,d); df,ds=page('ST',d)
 can=votes(cv); official=st(ds[0]); assert ds[0][0]=='總計'
 assert sum(c['votes'] for c in can.values())==official['valid_votes']
 marked=[c for c in can.values() if c['electedMark']]
 assert len(marked)==1 and (marked[0]['name'],marked[0]['votes'])==(winner,wvotes)
 assert re.search(fr'{winner}\s+女\s+\S+\s+中國國民黨\s+{wvotes}',winners)
 co,=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']==e]
 assert co['seats']==1 and co['reserved_seats']==0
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
  assert x['縣市']=='彰化縣' and x['屆期']=='2026' and x['選區']==f'彰化縣第{d:02}選舉區'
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
   o=ods[sid]; p=prior[sid]
   raw=[r for r in o['special'] if r['ballotNote']==tag+'原住民']; vnames=list(dict.fromkeys(r['scopeVillage'] for r in raw if r['scopeVillage']))
   available=bool(raw) and all(r['scopeVillage'] for r in raw)
   chosen={locations.get((town,v)) for v in vnames}
   group=next(iter(chosen))[1] if available and len(chosen)==1 and None not in chosen else None
   state='zero_electorate' if not s[K[0]] else 'explicit_scope_matches_original_unit' if group else 'unresolved_ballot_scope'
   if state=='unresolved_ballot_scope':unknownTown.add(town)
   c={'electionDate':'2026-11-28','office':'council','electorate':e,'countyCode':'10007','contestId':cid,'town':town,'townCecId':t,'station':sid,'unit':'precinct','statistics':s,'scopeStatus':state,'evidenceOnlyScopeVillages':vnames,'originalUnitLabel':group if state=='explicit_scope_matches_original_unit' else None,'ballotNoticeRows':raw,'source':dict(statisticsPage=sf,statisticsRow=sid,noticeSheet=o['sheet'],noticeAnchorWorksheetRow=o['stationAnchorOdsRow'],priorNoticeAnchorXmlRow=p['source']['odsRow'],noticePdfPage=p['source']['scopePdfPage'])}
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
  if stat['valid_votes']==expected and town not in unknownTown:status='mapped_statistics_reconciled'
  c=dict(electionDate='2026-11-28',office='council',electorate=e,countyCode='10007',contestId=cid,town=town,unit='village' if len(names)==1 else 'combined_villages',rawVillageLabel=label,memberVillages=names,referenceMapIds=[geo[town,n] for n in names],candidateVotes=v,candidateSource=dict(file=csvf,rows={r['candidateId']:r['csvLine'] for r in entries.values()}),mappedStationNumbers=[r['station'] for r in rr],mappedPrecinctStatistics=stat if rr else None,mappingStatus=status,sourceValidVotes=expected,fullyMappedStatistics=stat if rr and status=='mapped_statistics_reconciled' else None)
  du.append(c)
 uv=Counter()
 for g in du:uv.update(g['candidateVotes'])
 assert dict(uv)=={bind(n):r['votes'] for n,r in can.items()}
 both=sum({r['ballotNote'] for r in o['special']}=={'平地原住民','山地原住民'} for o in ods.values())
 byst=Counter(r['scopeStatus'] for r in dr);unres=total(r['statistics'] for r in dr if r['scopeStatus']=='unresolved_ballot_scope')
 summaries.append(dict(electorate=e,contestId=cid,statistics=official,stations=len(dr),zeroElectorateStations=byst['zero_electorate'],mappedStations=byst['explicit_scope_matches_original_unit'],unresolvedStations=byst['unresolved_ballot_scope'],unresolvedStatistics=unres,originalVillageUnits=len(du),combinedVillageUnits=sum(r['unit']=='combined_villages' for r in du),villageCandidateCells=sum(len(r['candidateVotes']) for r in du),villageVerifiedStatisticsUnits=sum(r['fullyMappedStatistics'] is not None for r in du),bothBallotsListedStations=both,winner=winner,winnerVotes=wvotes))
 rec.append(dict(contestId=cid,officialStatisticsPage=df,officialCandidatePage=cf,legalDistrictPage=8,certifiedWinnerPage=20,candidates=[{**r,'number':n,'candidateId':bind(n)} for n,r in can.items()],townSubtotals=subtotals))
 rows+=dr;units+=du
out=Path('out');out.mkdir(exist_ok=True)
def write(f,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (out/f).write_bytes(gzip.compress(b,mtime=0) if f.endswith('.gz') else b)
metrics=dict(physicalStations=1087,stationBallotRecords=len(rows),stationStatisticsFields=4*len(rows),referenceVillageIds=len(current),precinctCandidateVotesIncluded=False,exactElectionDayBoundariesConfirmed=False,mainMatched=main_matches,noticeLocatorOffsets=len(row_offsets),ballots=summaries)
write('station-ballot-statistics.json.gz',rows);write('original-village-units.json.gz',units);write('reconciliation.json.gz',rec);write('official-page-index.json.gz',pages);write('metrics.json',metrics);write('notice-row-locator-offsets.json',row_offsets)
print(json.dumps(metrics,ensure_ascii=False))
