"""Rebuild research-only district 7 records without disaggregating any pooled ballot."""
from pathlib import Path
from collections import Counter,defaultdict
from hashlib import sha256
from lxml import html
from read_bulletin import read as read_scope_pdf
import csv,gzip,json,re,sys,subprocess

FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
BASE='https://vote.cec.gov.tw/2026-local/zh-TW/'
CID='council:10010:07'
ROLE='山地原住民'
e=json.loads(Path('sources.json').read_text())
for f,k in [(sys.argv[1],'parent'),('scope-json.tgz','generalScope'),('reference-match.json','reference'),('scope/0210010.json','scope02'),('scope/0210010_deptLiNeighbor.json','neighbors02'),('scope/voter.json','voterCodes'),('mayor-bulletin.pdf','stationBulletin'),('law.pdf','law'),('winners.pdf','winners'),('taiwanvotes-candidate.csv','taiwanvotes')]:
 assert sha256(Path(f).read_bytes()).hexdigest()==e[k]['sha256'],k
def j(f):return json.loads(Path(f).read_text())
def n(x):return int(x.replace(',',''))
def sums(rows):
 c=Counter()
 for r in rows:c.update(r)
 return dict(c)
def stats(a):return dict(zip(FIELDS,map(n,a[1:5])))
def ok(s,p=None):
 a,b,c,d=map(s.get,FIELDS);assert a>=b==c+d>=0
 if p is not None:assert sum(p.values())==c
def pdf(p):return subprocess.check_output(['pdftotext','-layout',p,'-']).decode().split('\f')
assert re.search(r'第7選舉區\s+嘉義縣之山地原住民\s+1\s+0\b',pdf('law.pdf')[9])
assert re.search(r'第\s*7\s*選舉區\s+武清山\s+男\s+[\d.]+\s+無\s+2,118',pdf('winners.pdf')[24])
m=j(sys.argv[1]);c,=[x for x in m['contests'] if x['contest_id']==CID and x['electorate']=='mountain']
assert c['seats']==1 and c['reserved_seats']==0 and c['scope_names']==['嘉义县之山地原住民']
candidate,=[r for r in m['rows'] if r['county']=='嘉义县' and r['type']=='council' and r['electorate']=='mountain' and r['level']=='district']
assert (str(candidate['number']),candidate['name'],candidate['votes'],candidate['elected'])==('1','武清山',2118,True)
Candidate=candidate['candidateId']
towns={d['deptCode']:d['deptName'] for d in j('scope/10010_deptLi.json')['depts']}
assert len(towns)==18
simplify=str.maketrans('鎮鄉腳東義','镇乡脚东义')
stations={s['tboxNo']:t['deptCode'] for t in j('scope/0110010.json')['depts'] for v in t['lis'] for s in v['tboxs']}
assert set(stations)=={f'{i:04d}' for i in range(1,541)}
refs={(r['townCecId'],r['cecVillage']):{'village':r['cecVillage'],'villageCecId':r['villageCecId'],'referenceMapId':r['referenceMapId']} for r in j('reference-match.json')['rows']}
assert len(refs)==358 and len(set(r['referenceMapId'] for r in refs.values()))==358
assert next(r['voterName'] for r in j('scope/voter.json')['voters'] if r['voterCode']=='02')==ROLE
neigh={(t['deptCode'],v['liCode']):(v['liName'],v['neighbors']) for t in j('scope/0210010_deptLiNeighbor.json')['depts'] for v in t['lis']}
scope=defaultdict(list);byv=defaultdict(list)
for t in j('scope/0210010.json')['depts']:
 tc=t['deptCode']
 for v in t['lis']:
  name=v['liName'];key=(tc,v['liCode'])
  assert refs[tc,name]['villageCecId']==v['liCode'] and neigh[key][0]==name
  neighbors=[z['neighbor'] for z in v['tboxs']]
  assert neighbors==neigh[key][1] or (not neigh[key][1] and any('不含' in r for r in neighbors) and any('異動至' in r for r in neighbors))
  for z in v['tboxs']:
   sid=z['tboxNo'];assert stations[sid]==tc
   a=z['ScopeLiName'];plain=html.fromstring(a).text_content() if a.startswith('<') else a
   if plain==name:status='included'
   elif re.fullmatch(re.escape(name)+r'(?:[\d,\-]+鄰)?（不含山地原住民議員）',plain):status='excluded_original_location'
   elif plain.endswith('山地原住民議員異動至本所') and name in plain.removesuffix('山地原住民議員異動至本所').split('、'):status='included_transferred'
   else:raise ValueError((tc,name,a))
   r={'station':sid,'townCecId':tc,'villageCecId':v['liCode'],'village':name,'state':status,'scopeTextRaw':a,'neighborRaw':z['neighbor']}
   scope[sid].append(r);byv[key].append(r)
assert set(byv)==set(neigh) and len(neigh)==237
bp=read_scope_pdf('mayor-bulletin.pdf');assert set(bp)==set(stations)
source={}
def table(kind,t='000',s='0000'):
 p=f'{kind}/1001007{t}000{s}.html'
 f=p.replace('/','_');b=(Path('raw')/f).read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'));title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '嘉義縣 縣議員選舉 第7選舉區(山地原住民)' in title and ('選舉概況' if kind=='ST' else '候選人得票數') in title and (t=='000' or towns[t] in title),(f,title)
 rows=[[x.text_content().strip() for x in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
 source[f]={'url':BASE+p,'sha256':sha256(b).hexdigest(),'table':title}
 return f,rows
def read_vote(rows):
 r,=rows
 assert len(r)==7 and tuple(r[:4])==('◎','1','武清山','男') and r[6]=='無黨籍及未經政黨推薦'
 return n(r[4])
df,ds=table('ST'); f,rt=table('T3')
assert ds[0][0]=='總計' and len(ds)==19 and read_vote(rt)==2118
dts={r[0]:stats(r) for r in ds[1:]};assert len(dts)==18 and set(dts)==set(towns.values())
assert sums(dts.values())==stats(ds[0])=={k:c[k] for k in FIELDS}
st=[]; comparisons=[]; units=[]; town_checks=[]; all_pending=[]; zero_scope_omissions=[]
for t,town in sorted(towns.items()):
 sf,rs=table('ST',t)
 assert rs[0][0]=='總計' and all(len(r)==6 for r in rs)
 rr={r[0]:stats(r) for r in rs[1:]};assert len(rr)==len(rs)-1 and set(rr)=={s for s,u in stations.items() if u==t}
 q=dts[town];assert sums(rr.values())==q==stats(rs[0])
 upper,=[r for r in m['rows'] if r['county']=='嘉义县' and r['type']=='council' and r['electorate']=='mountain' and r['level']=='town' and r['town']==town.translate(simplify)]
 assert (upper['votes'],upper['candidateId'])==(q['valid_votes'],Candidate)
 this=[];groups=defaultdict(list);pending=[]
 for sid,s in sorted(rr.items()):
  a=scope.get(sid,[]);b=bp[sid]
  online={r['village'] for r in a if r['state']!='excluded_original_location'}
  printed={r['villageRaw'] for r in b['rows'] if ROLE in r['electorateRaw']}
  common={'electionDate':'2026-11-28','office':'council','electorate':'mountain','countyCode':'10010','contestId':CID,'town':town,'townCecId':t}
  fv=None;p=None;assign=set()
  if not s['registered_voters']:
   assert not any(s.values())
   state='zero_registered_observed'
  else:
   assert not any(r['state']=='excluded_original_location' for r in a)
   assert all((t,v) in refs for v in online|printed),(sid,online,printed)
   fv,rt=table('T3',t,sid);p={Candidate:read_vote(rt)}
   if online==printed and printed:
    assign=printed;state='official_sources_agree'
   elif printed and not online:
    assign=printed;state='explicit_bulletin_no_online_scope'
   elif online and printed:
    state='two_official_scopes_conflict'
   elif online:
    state='online_scope_bulletin_lacks_mountain_entry'
   else:state='missing_precinct_scope_both_sources'
   if online!=printed or not printed:
    comparisons.append({**common,'station':sid,'scopeState':state,'onlineVillages':sorted(online),'bulletinVillages':sorted(printed),'bulletinLocator':b,'statistics':s})
  ok(s,p)
  row={**common,'unit':'precinct','station':sid,'scopeState':state,'statistics':s,'candidateVotes':p,'scopeMembers':[refs[t,v] for v in sorted(assign)],'source':{'statisticsPage':sf,'statisticsRow':sid,'votePage':fv,'onlineScopeRows':a,'bulletinStation':sid,'bulletinPage':2}}
  this.append(row)
  if p is not None:
   if assign:groups[tuple(sorted(assign))].append(row)
   else:pending.append(row)
 affected=Counter(v for k in groups for v in k)
 batch=[]
 for k,g in sorted(groups.items()):
  stat=sums(r['statistics'] for r in g);v=sums(r['candidateVotes'] for r in g);ok(stat,v)
  flags=(['other_unresolved_positive_precinct_in_town'] if pending else [])+(['scope_overlaps_other_published_unit'] if any(affected[a]>1 for a in k) else [])
  batch.append({**{x:g[0][x] for x in common},'unit':'village' if len(k)==1 else 'combined_villages','coverage':'partial' if flags else 'reviewed_original_unit','flags':flags,'villageMembers':[refs[t,a] for a in k],'stationNumbers':[r['station'] for r in g],'statistics':stat,'candidateVotes':v})
 assert sums(r['statistics'] for r in batch+pending)==q
 assert sums(r['candidateVotes'] for r in batch+pending)=={Candidate:q['valid_votes']}
 units+=batch;st+=this;all_pending+=pending
 town_checks.append({'town':town,'townCecId':t,'statistics':q,'officialStatsPage':sf,'precincts':len(this),'unresolvedPositive':len(pending)})
assert len(st)==540 and len(source)==221 and len(all_pending)==19
si={r['station']:r for r in st}
transfers=[]
for (tc,v),rs in byv.items():
 src=[r for r in rs if r['state']=='excluded_original_location'];dst=[r for r in rs if r['state']=='included_transferred']
 if not src and not dst:continue
 assert len(src) in (1,2) and len(dst)==1 and set(r['station'] for r in src).isdisjoint({dst[0]['station']})
 assert all(not si[r['station']]['statistics']['registered_voters'] for r in src)
 transfers.append({'townCecId':tc,'villageCecId':v,'village':dst[0]['village'],'from':src,'to':dst,'role':'scope metadata only, no individually allocated vote'})
assert len(transfers)==54
csv_rows=[]; tv=defaultdict(Counter)
with Path('taiwanvotes-candidate.csv').open(encoding='utf-8-sig',newline='') as fp:
 for i,r in enumerate(csv.DictReader(fp),2):
  assert (r['選舉名稱'],r['屆期'],r['縣市'],r['選區'],r['號次'],r['候選人'])==('2026年縣市山地原住民議員選舉','2026','嘉義縣','嘉義縣第07選舉區','1','武清山')
  t=r['鄉鎮市區'];names=tuple(sorted(r['村里'].split('、')))
  assert t in dts and len(names)==len(set(names))
  vot=n(r['得票數']);tv[t][names]+=vot
  csv_rows.append({'town':t,'originalScopeLabel':r['村里'],'candidateVotes':{Candidate:vot},'csvLine':i,'scopeMembersRaw':list(names),'status':'source_transcription_only_no_precinct_or_statistics_assignment'})
assert len(csv_rows)==299 and all(sum(r.values())==dts[t]['valid_votes'] for t,r in tv.items()) and set(tv)==set(dts)
match=Counter();tv_mismatch=[]
for r in units:
 key=tuple(x['village'] for x in r['villageMembers'])
 t=r['town'];published=tv[t].get(key)
 if published is None:state='not_published_same_unit'
 elif published==r['candidateVotes'][Candidate]:state='same_unit_value_agrees'
 else:state='same_label_different_value_or_coverage'
 match[state]+=1
 if state!='same_unit_value_agrees':
  tv_mismatch.append({'town':t,'members':list(key),'derivedVotes':r['candidateVotes'][Candidate],'publishedVotes':published,'state':state,'precincts':r['stationNumbers']})
 r['taiwanvotesSameLabelComparison']=state
 if state=='same_label_different_value_or_coverage':
  r['coverage']='partial'
  r['flags'].append('cec_derived_public_table_same_label_different_value_or_cover')
def dump(name,obj):
 Path(name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
def pack(name,obj):
 Path(name+'.json.gz').write_bytes(gzip.compress(json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
for name,x in [('station-returns',st),('partial-village-units',units),('unresolved-precincts',all_pending),('public-original-units',csv_rows),('bulletin-station-scope-page2',bp)]:
 pack(name,x)
counts=Counter(r['scopeState'] for r in st)
metrics={'precincts':len(st),'positivePrecincts':sum(r['candidateVotes'] is not None for r in st),'observedStatisticsCells':len(st)*4,'scopeStates':dict(counts),'villageUnits':sum(r['unit']=='village' for r in units),'combinedUnits':sum(r['unit']=='combined_villages' for r in units),'partialUnits':sum(r['coverage']=='partial' for r in units),'explicitBulletinOnlyVotes':sum(r['statistics']['valid_votes'] for r in st if r['scopeState']=='explicit_bulletin_no_online_scope'),'unassignedVotes':sum(r['statistics']['valid_votes'] for r in all_pending),'sourceRowsTaiwanVotes':len(csv_rows),'sourceCombinedRowsTaiwanVotes':sum(len(r['scopeMembersRaw'])>1 for r in csv_rows),'taiwanvotesDerivedComparison':dict(match),'scopeTransfers':len(transfers),'districtStatistics':stats(ds[0]),'mainFieldsMatched':4+2+len(town_checks)}
dump('crosscheck.json',{'metrics':metrics,'townChecks':town_checks,'onlineBulletinScopeComparisons':comparisons,'onlineTransferMetadata':transfers,'taiwanvotesSameLabelDifferences':tv_mismatch,'legalSeatEvidence':{'seats':1,'womenReserved':0,'scopePrinted':'嘉義縣之山地原住民','page':10},'winnerEvidence':{'name':'武清山','gender':'男','partyRaw':'無','votes':2118,'page':25},'scopePolicy':'Original official bulletin scope is direct positive evidence when dedicated app has no scope; conflicting official scopes remain pending; no vote split. General scope is used only to verify physical station-to-town membership.','publishedUnitPolicy':'TaiwanVotes is CEC-derived and has different original statistical units. Keep their own labels, never resolve a station map solely by vote equality.','boundaryPolicy':'Reference IDs only. No exact historical boundaries.'})
dump('source-manifest.json',source)
print(json.dumps(metrics,ensure_ascii=False))
