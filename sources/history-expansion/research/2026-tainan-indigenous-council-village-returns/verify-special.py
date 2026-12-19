from pathlib import Path
from collections import Counter,defaultdict
import json,csv,gzip,subprocess,re
from lxml import html
from hashlib import sha256
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
CEC='https://vote.cec.gov.tw/2026-local/zh-TW/'
def j(p):return json.loads(gzip.decompress(Path(p).read_bytes()) if p.endswith('.gz') else Path(p).read_bytes())
sources=j('sources-special.json')
for f,r in sources.items():assert sha256(Path(f).read_bytes()).hexdigest()==r['sha256'],f
main=j('history-2026.json')
prior={r['station']:r for r in j('raw/scope.json.gz')}
assert len(prior)==1563
geo={(r['town'],r['village']):r['referenceMapId'] for r in prior.values()}
current=set(geo.values())
assert len(geo)==len(current)==650
bytown=defaultdict(list)
for stid,r in prior.items():bytown[r['townCecId']].append(stid)
assert len(bytown)==37
def decode(t):return re.sub(r'@([0-9A-F]+)@',lambda q:'塭' if q[1]=='FB56F' else chr(int(q[1],16)),t)
def online(code,tag):
 online=defaultdict(list)
 for town in j(f'raw/scope{code}.json')['depts']:
  t=town['deptCode']
  for v in town['lis']:
   for station in v['tboxs']:
    sid=station['tboxNo']; assert prior[sid]['townCecId']==t
    name=decode(v['liName'])
    assert (prior[sid]['town'],name) in geo
    raw=station['ScopeLiName'];plain=html.fromstring('<div>'+raw+'</div>').text_content()
    mode='excluded' if f'不含{tag}原住民議員' in plain else 'relocated_here' if f'{tag}原住民議員異動至本所' in plain else 'normal'
    assert mode!='normal' or decode(plain)==name,(tag,sid,plain,name)
    online[sid].append(dict(village=name,rawVillage=v['liName'],rawScope=raw,scopeText=plain,mode=mode))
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
legal=pdf('legal.pdf',5)
assert '臺南市之平地原住民' in legal and '臺南市之山地原住民' in legal
winners=pdf('winners.pdf',13).split('(六)高雄市')[0]
assert re.search(r'第12 選舉區\s+李美素\s+女\s+58\.07\.21\s+無\s+1,208',winners)
assert re.search(r'施余興望\n第13 選舉區\s+男\s+57\.03\.03\s+無\s+1,247\n\s+Tjakumay Tagaw',winners)
signed={12:[dict(name='李美素',gender='女',party='無',votes=1208)],13:[dict(name='施余興望 Tjakumay Tagaw',gender='男',party='無',votes=1247)]}
paper43=pdf('notice.pdf',43)
assert re.search(r'中興里\s+全里\n[^\n]*臺南市麻豆區第[^\n]*中興里[^\n]*\n[^\n]*中興、興農里[^\n]*\n[^\n]*0423投開票所[^\n]*\n[^\n]*興農里\s+全里',paper43)
pages={};rows=[];units=[];rec=[];summaries=[];diffs=[];main_matches=0
def page(kind,d,t='000'):
 p=f'{kind}/67000{d:02}{t}0000000.html';f=p.replace('/','_');b=Path('raw',f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'));title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert f'臺南市 直轄市議員選舉 第{d}選舉區' in title and ('選舉概況' if kind=='ST' else '候選人得票數') in title,(f,title)
 if t!='000':assert prior[bytown[t][0]]['town'] in title
 pages[f]={'url':CEC+p,'sha256':sha256(b).hexdigest(),'title':title}
 return f,[[c.text_content().strip() for c in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
def votes(tab):
 z={r[1]:{'name':r[2], 'gender':r[3],'votes':num(r[4]),'party':r[6],'electedMark':r[0]} for r in tab}
 assert len(z)==len(tab)
 return z
def norm(t):return t.translate(str.maketrans('區東鹽營學將內鎮歸關龍門後軍廟','区东盐营学将内镇归关龙门后军庙'))
for d,e,kind,tag,code in [(12,'plains','T2','平地','03'),(13,'mountain','T3','山地','02')]:
 web=online(code,tag)
 active=set(bytown)
 towns={prior[bytown[t][0]]['town'] for t in active}
 changes=[dict(station=s,town=prior[s]['town'],**r) for s,v in web.items() if prior[s]['townCecId'] in active for r in v if r['mode']!='normal']

 cid=f'council:67000:{d:02}'
 cf,cv=page(kind,d); df,ds=page('ST',d)
 can=votes(cv); official=st(ds[0]); assert ds[0][0]=='總計'
 assert sum(c['votes'] for c in can.values())==official['valid_votes']
 marked=[c for c in can.values() if c['electedMark'] in ('◎','●')]
 assert len(marked)==1
 def ident(x):return (x['name'],x['gender'],x['party'].replace('無黨籍及未經政黨推薦','無'),x['votes'])
 assert {ident(r) for r in marked}=={ident(r) for r in signed[d]},(d,marked,signed[d])
 co,=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']==e]
 assert co['seats']==1
 assert co['reserved_seats'] in (0,None)
 main_matches+=1+(co['reserved_seats']==0)
 for k in K:
  assert official[k]==co[k],(d,k,official[k],co[k]);main_matches+=1
 pm=[x for x in main['rows'] if x['level']=='district' and x['type']=='council' and x['candidateId'].startswith(cid+':') and x['electorate']==e]
 idx={str(x['number']):x for x in pm}
 assert idx.keys()==can.keys()
 bind=lambda nr:idx[nr]['candidateId']
 for n,c in can.items():
  p=idx[n]
  assert (p['votes'],p['gender'],p['elected'])==(c['votes'],c['gender'],c['electedMark'] in ('◎','●'))
  main_matches+=3
 csvf=f'{tag}原住民議員.csv'; tv={}; locations={}; notes=Counter()
 for lineno,x in enumerate(csv.DictReader(open(csvf,encoding='utf-8-sig')),2):
  if x['選區']!=f'臺南市第{d:02}選舉區':continue
  assert x['縣市']=='臺南市' and x['屆期']=='2026' and x['鄉鎮市區'] in towns
  n=x['號次'];g=(x['鄉鎮市區'],x['村里'])
  assert (x['候選人'],x['政黨'])==(can[n]['name'],can[n]['party']),(g,x,can[n])
  entry=tv.setdefault(g,{})
  assert n not in entry
  entry[n]={'candidateId':bind(n),'votes':num(x['得票數']),'csvLine':lineno}
 for g,entries in tv.items():
  assert entries.keys()==can.keys()
  for v in g[1].split('、'):
   k=(g[0],v);assert k not in locations and k in geo,(g,k);locations[k]=g
 assert set(locations)=={g for g in geo if g[0] in towns}
 dr=[];du=[];subtotals=[];mapped=defaultdict(list);unknownTown=set()
 for t,sids in sorted(bytown.items()):
  if t not in active:continue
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
   info=web.get(sid,[])
   net={r['village'] for r in info if r['mode']!='excluded'}
   chosen={locations.get((town,v)) for v in net}
   group=next(iter(chosen))[1] if net and len(chosen)==1 and None not in chosen else None
   state='zero_electorate' if not s[K[0]] else 'explicit_scope_matches_original_unit' if group else 'unresolved_ballot_scope'
   if state=='unresolved_ballot_scope':unknownTown.add(town)
   c={'electionDate':'2026-11-28','office':'council','electorate':e,'countyCode':'67000','contestId':cid,'town':town,'townCecId':t,'station':sid,'unit':'precinct','statistics':s,'scopeStatus':state,'evidenceOnlyScopeVillages':sorted(net),'originalUnitLabel':group if state=='explicit_scope_matches_original_unit' else None,'officialOnlineScope':info,'source':dict(statisticsPage=sf,statisticsRow=sid,online=f'raw/scope{code}.json')}
   if (d,sid)==(13,'0423'):
    assert state=='unresolved_ballot_scope' and net=={'中興里','興農里'} and s['valid_votes']==3
    c['paperScopeEvidence']=dict(file='notice.pdf',page=43,printedCombinedScope=['中興里 全里','興農里 全里'],limitation='paper table lists an indigenous joint scope; ballot-specific official page likewise lists both; original CSV labels are separate')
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
  c=dict(electionDate='2026-11-28',office='council',electorate=e,countyCode='67000',contestId=cid,town=town,unit='village' if len(names)==1 else 'combined_villages',rawVillageLabel=label,memberVillages=names,referenceMapIds=[geo[town,n] for n in names],candidateVotes=v,candidateSource=dict(file=csvf,rows={r['candidateId']:r['csvLine'] for r in entries.values()}),mappedStationNumbers=[r['station'] for r in rr],mappedPrecinctStatistics=stat if rr else None,mappingStatus=status,sourceValidVotes=expected,fullyMappedStatistics=stat if rr and status=='mapped_statistics_reconciled' else None)
  du.append(c)
 reconciledStats=total(r['fullyMappedStatistics'] for r in du if r['fullyMappedStatistics'] is not None)
 assert total(r['statistics'] for r in dr)==official,(cid,reconciledStats,official)
 assert len({r['station'] for r in dr})==len(dr)
 uv=Counter()
 for g in du:uv.update(g['candidateVotes'])
 assert dict(uv)=={bind(n):r['votes'] for n,r in can.items()}

 byst=Counter(r['scopeStatus'] for r in dr);unres=total(r['statistics'] for r in dr if r['scopeStatus']=='unresolved_ballot_scope')
 summaries.append(dict(electorate=e,contestId=cid,statistics=official,reconciledScopeStatistics=reconciledStats,stations=len(dr),zeroElectorateStations=byst['zero_electorate'],mappedStations=byst['explicit_scope_matches_original_unit'],unresolvedStations=byst['unresolved_ballot_scope'],unresolvedStatistics=unres,originalVillageUnits=len(du),combinedVillageUnits=sum(r['unit']=='combined_villages' for r in du),villageCandidateCells=sum(len(r['candidateVotes']) for r in du),villageVerifiedStatisticsUnits=sum(r['fullyMappedStatistics'] is not None for r in du),officialRelocationRows=sum(r["mode"]=="relocated_here" for r in changes),certifiedWinners=signed[d]))
 rec.append(dict(contestId=cid,officialStatisticsPage=df,officialCandidatePage=cf,legalDistrictPage=5,certifiedWinnerPage=13,relocationEvidence=changes,candidates=[{**r,'number':n,'candidateId':bind(n)} for n,r in can.items()],townSubtotals=subtotals))
 rows+=dr;units+=du
out=Path('out-special');out.mkdir(exist_ok=True)
def write(f,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (out/f).write_bytes(gzip.compress(b,mtime=0) if f.endswith('.gz') else b)
assert len(pages)==152 and len(rows)==3126 and len(units)==1166

metrics=dict(physicalStations=1563,stationBallotRecords=len(rows),stationStatisticsFields=4*len(rows),referenceVillageIds=len(current),precinctCandidateVotesIncluded=False,exactElectionDayBoundariesConfirmed=False,mainMatched=main_matches,ballots=summaries)
write('station-ballot-statistics.json.gz',rows);write('original-village-units.json.gz',units);write('reconciliation.json.gz',rec);write('official-page-index.json.gz',pages);write('metrics.json',metrics)
print(json.dumps(metrics,ensure_ascii=False))
