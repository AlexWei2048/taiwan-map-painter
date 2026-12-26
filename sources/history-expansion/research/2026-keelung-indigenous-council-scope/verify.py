"""Conservative Hsinchu-style ballot-specific join for Keelung, without guessing unmapped scopes."""
from pathlib import Path
from collections import Counter,defaultdict
from lxml import html
from hashlib import sha256
import gzip,json,sys

CEC='https://info.cec.gov.tw/vote2026/static/json/'
UP='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/9e4e4ea5099ce93cc526827ba014d6db27ae1098/sources/history-expansion/research/2026-keelung-council-village-returns/'
PINS={'voter.json':('voter-scope/voter.json','576bfbd43a4b60209cdf45703ed0d2507a76cc368a178b1417c756966e0e44d7'),
'10017_deptLi.json':('voter-scope/10017_deptLi.json','a5887f9d2ac361ae183abe898303cddd0677a450d2c4c094349b10d0f87f8855'),
'station-returns.json.gz':('station-returns.json.gz','cb98320f2806c0c0117ef81c85229b1f3fffd5928df74a27cdd07063676cf841')}
TOWNS={'010':('中正區','中正区'),'020':('七堵區','七堵区'),'030':('暖暖區','暖暖区'),'040':('仁愛區','仁爱区'),'050':('中山區','中山区'),'060':('安樂區','安乐区'),'070':('信義區','信义区')}
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
FILES={}
def get(f,url=None):
 b=Path(f).read_bytes();h=sha256(b).hexdigest()
 if f in PINS:
  p,g=PINS[f];assert h==g
  url=UP+p
 if url:FILES[f]={'url':url,'sha256':h}
 return json.loads(gzip.decompress(b) if f.endswith('.gz') else b)
def dump(f,data):
 Path(f).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def add(xs):
 c=Counter()
 for a in xs:c.update(a)
 return dict(c)
def totals(rows,ids):
 rr=[r['statistics'] for r in rows]
 vv=[r['candidateVotes'] for r in rows]
 a=add(rr) if rr else dict.fromkeys(FIELDS,0)
 b=add(vv) if vv else dict.fromkeys(ids,0)
 return a,b
def check(s,v):
 a,c,e,i=map(s.get,FIELDS)
 assert a>=c==e+i and e==sum(v.values())
raw=get('station-returns.json.gz')
codes={x['voterCode']:x['voterName'] for x in get('voter.json')['voters']}
roster={(d['deptCode'],v['liCode']):v['liName'] for d in get('10017_deptLi.json')['depts'] for v in d['lis']}
assert len(roster)==157
main=get(sys.argv[1])
joins=[]; units=[]; checks=[]; transfers=[]
for vc,el,d in [('03','plains',8),('02','mountain',9)]:
 title={'03':'平地原住民','02':'山地原住民'}[vc]
 assert codes[vc]==title
 pref=vc+'10017'
 nb={(t['deptCode'],v['liCode']):(v['liName'],v['neighbors']) for t in get(pref+'_deptLiNeighbor.json',CEC+'tbox/10017/'+pref+'_deptLiNeighbor.json')['depts'] for v in t['lis']}
 rows={a['station']:a for a in raw if a['electorate']==el}
 assert len(rows)==288 and set(rows)=={f'{x:04d}' for x in range(1,289)}
 sc=defaultdict(list); by_v=defaultdict(list)
 for t in get(pref+'.json',CEC+'tbox/10017/'+pref+'.json')['depts']:
  code=t['deptCode']
  for l in t['lis']:
   k=(code,l['liCode']); name=l['liName']
   assert roster[k]==name==nb[k][0]
   li_neighbors=[a['neighbor'] for a in l['tboxs']]
   if nb[k][1]!=li_neighbors:
    assert nb[k][1]==[] and sum('異動至本所' in n for n in li_neighbors)==1 and any('不含' in n for n in li_neighbors)
   for a in l['tboxs']:
    sid=a['tboxNo']; h=a['ScopeLiName']; plain=html.fromstring(h).text_content() if h.startswith('<span') else h
    if plain==name: status='included'
    elif plain.startswith(name) and plain.endswith(f'（不含{title}議員）'): status='excluded_original_location'
    elif plain.endswith(f'{title}議員異動至本所') and name in plain.removesuffix(f'{title}議員異動至本所').split('、'):status='included_transferred'
    else:raise ValueError((el,name,plain))
    assert rows[sid]['townCecId']==code
    rec={'station':sid,'townCecId':code,'villageCecId':k[1],'village':name,'role':status,'rawScope':h,'rawNeighbor':a['neighbor'],'scopeFile':pref+'.json'}
    sc[sid].append(rec);by_v[k].append(rec)
 for k,records in sorted(by_v.items()):
  inc=[r for r in records if r['role']=='included_transferred']
  exc=[r for r in records if r['role']=='excluded_original_location']
  if inc or exc:
   assert len(inc)==len(exc)==1
   old=exc[0]['station']; new=inc[0]['station']
   assert old!=new and all(x==0 for x in rows[old]['statistics'].values())
   assert rows[new]['statistics']['registered_voters']>0
   transfers.append({'electorate':el,'village':roster[k],'townCecId':k[0],'villageCecId':k[1],'oldStation':old,'newStation':new,'oldRecord':exc[0],'newRecord':inc[0]})
 cid=f'council:10017:{d:02d}'
 cm=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']==el]
 assert len(cm)==1;c=cm[0]
 ref_rows=[r for r in main['rows'] if r['type']=='council' and r['county']=='基隆市' and r['district']==c['district_name'] and r['electorate']==el]
 county={r['candidateId']:r['votes'] for r in ref_rows if r['level']=='district'}
 assert len(county)==len([r for r in ref_rows if r['level']=='district'])
 sj=[]; dj=[]
 for tc,(town,short) in TOWNS.items():
  a=[]
  for s,r in sorted(rows.items()):
   if r['townCecId']!=tc:continue
   active=sorted({(x['villageCecId'],x['village']) for x in sc[s] if x['role']!='excluded_original_location'})
   stat=r['statistics']
   v={x['candidateId']:x['votes'] for x in r['candidates']}
   assert set(v)==set(county)
   check(stat,v)
   state='zero_electorate' if stat['registered_voters']==0 else ('unresolved' if not active else 'one_village' if len(active)==1 else 'combined_villages')
   a.append({'electionDate':'2026-11-28','office':'council','electorate':el,'countyCode':'10017','contestId':cid,'town':town,'townCecId':tc,'station':s,'scopeState':state,'members':[{'code':x,'name':y} for x,y in active],'statistics':stat,'candidateVotes':v,'scopeEvidence':sc[s],'voteSource':r['source']})
  total=totals(a,county)
  proj={r['candidateId']:r['votes'] for r in ref_rows if r['level']=='town' and r['town']==short}
  assert total[1]==proj,(el,tc)
  unknown=[x for x in a if x['scopeState']=='unresolved']
  combined_members={i['code'] for x in a if x['scopeState']=='combined_villages' for i in x['members']}
  g=defaultdict(list)
  for x in a:
   if x['scopeState'] in ('one_village','combined_villages'):
    grp=tuple((o['code'],o['name']) for o in x['members'])
    g[grp].append(x)
  remote=[]
  for grp,ss in sorted(g.items()):
   stats,votes=totals(ss,county);check(stats,votes)
   one=len(grp)==1
   status='combined_never_split' if not one else ('partial_town_has_unmapped_precincts' if unknown else 'partial_village_also_in_combined_unit' if grp[0][0] in combined_members else 'complete_for_observed_eligible_precincts_in_town')
   remote.append({'electionDate':'2026-11-28','office':'council','electorate':el,'countyCode':'10017','contestId':cid,'town':town,'townCecId':tc,'unit':'village_subset' if one else 'combined_villages','status':status,'members':[{'code':code,'name':name} for code,name in grp],'stationNumbers':[r['station'] for r in ss],'statistics':stats,'candidateVotes':votes})
  assert totals(a,county)==totals(remote+unknown+[x for x in a if x['scopeState']=='zero_electorate'],county)
  units+=remote
  joins+=a
  dj.extend(a)
  sj.append({'town':town,'stationCount':len(a),'missingPositiveStationCount':len(unknown),'unmappedStations':[x['station'] for x in unknown],'unmappedTotals':dict(zip(('statistics','candidateVotes'),totals(unknown,county))),'villageScopedTotals':dict(zip(('statistics','candidateVotes'),totals(remote,county))),'officialTotalsMatchedProject':{'statistics':total[0],'candidateVotes':total[1]}})
 assert totals(dj,county)==({k:c[k] for k in FIELDS},county)
 checks.append({'contestId':cid,'townChecks':sj,'countyTotals':dict(zip(('statistics','candidateVotes'),totals(dj,county)))})
assert len(joins)==576 and len(transfers)==25
status=Counter(a['scopeState'] for a in joins)
assert status=={'zero_electorate':104,'unresolved':148,'one_village':312,'combined_villages':12}
metrics={'stationBallotRecords':len(joins),'statusCounts':dict(status),'unitStatusCounts':dict(Counter(x['status'] for x in units)),'scopeTransferRecords':len(transfers),'unresolvedValidVotes':sum(a['statistics']['valid_votes'] for a in joins if a['scopeState']=='unresolved'),'combinedValidVotes':sum(a['statistics']['valid_votes'] for a in joins if a['scopeState']=='combined_villages')}
for f,a in [('station-scope-review',joins),('village-units',units)]:
 Path(f+'.json.gz').write_bytes(gzip.compress(json.dumps(a,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
dump('crosscheck.json',{'metrics':metrics,'districts':checks,'transferRecords':transfers,'sourceReview':{'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'},'caveat':'Positive unscoped precincts are never assigned to villages. Towns with any positive unscoped precincts have partial village results; combined units never split.'})
dump('source-manifest.json',FILES)
print(metrics)
