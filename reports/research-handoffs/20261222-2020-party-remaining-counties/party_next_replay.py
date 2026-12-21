import csv,sys,json,collections as C,hashlib
from pathlib import Path
root=Path(sys.argv[1]);raw=Path(sys.argv[2]);out=Path(sys.argv[3]);out.mkdir(exist_ok=True)
RD=lambda x:json.loads((root/x).read_text())
read=lambda z:list(csv.reader((raw/(z+'.csv')).open(encoding='utf-8-sig')))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
counties={i['id']:i['name'] for i in RD('assets/map-base.json')['counties']}
towns={i['id']:i['name'] for i in RD('assets/map-base.json')['towns']}
P=RD('assets/history-legislative-2020.json')
Q=RD('assets/history-legislative-turnout-2020.json')['ballots']['party']
manifest=next(i for i in RD('assets/village-elections/manifest.json')['datasets'] if i['id']=='2020-legislative-party')
missing=sorted(set(Q['county'])-{c['name'] for c in manifest['counties']}); assert len(missing)==12
candidates=RD('assets/village-elections/2020-legislative-party/10002.json')['candidates']
byid={p['number']:p for p in candidates}; assert set(byid)==set(map(str,range(1,20)))
assert {r[5]:r[6] for r in read('elcand')}=={p['number']:p['nameOfficial'] for p in candidates}
names={tuple(r[:5]):r[5] for r in read('elbase')}; assert len(names)==len(read('elbase'))
votes=C.defaultdict(dict)
for r in read('elctks'):
 k=tuple(r[:6]);assert r[6] not in votes[k];votes[k][r[6]]=int(r[7])
stats={tuple(r[:6]):[int(r[i]) for i in (9,8,6,7)] for r in read('elprof')}
assert len(stats)==len(votes) and set(stats)==set(votes)
cols=list(map(str,range(1,20)))
def V(k):
 v=votes[k];assert set(v)==set(cols),(k,sorted(v))
 return [v[n] for n in cols]+stats[k]
def sumv(r):return [sum(u) for u in zip(*r)]
officialURL='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip'
meta=[dict(url=officialURL,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=[dict(path='votedata/votedata/voteData/2020總統立委/不分區政黨/'+f+'.csv',sha256=sha(raw/(f+'.csv'))) for f in ['elbase','elcand','elctks','elprof']])]
report={}
for c,n in sorted(counties.items()):
 if n not in missing:continue
 keys=[k for k in stats if k[:3]==(c[:2],c[2:],'01')]
 county=(*keys[0][:3],'000','0000','0000')
 idx=C.defaultdict(list)
 for k in keys:idx[k[:5]].append(k)
 prod=RD('assets/village-elections/2020-legislative-regional/'+c+'.json')
 official={u['townCode']+u['originalReportingCode']:u for u in prod['units'] if u['unitType']=='village'}
 chosen=[];audit=[];cstats={};candidates_in_scope={p['party']:p['number'] for p in candidates}
 for k in sorted(keys):
  d,t,v,s=k[2:]
  if s!='0000' or v=='0000' or t=='000':continue
  full=V(k);a=full[-4:]
  assert sum(full[:-4])==a[2] and a[2]+a[3]==a[1]<=a[0],(k,full)
  orig=names[k[:2]+('00',)+k[3:5]]
  tid=c+t
  picked=official.get(tid+v)
  alias=None
  if picked and picked['nameOfficial']!=orig:
   alias=[picked['nameOfficial'],orig];picked=None
  holder=(picked and picked['name']) or orig
  combined=v.startswith('A')
  unresolved=(k[:2],t,v,orig) in [(('10','020'),'010','0999','東區各里平地、山地原住民'),(('10','020'),'020','0999','西區各里平地、山地原住民')]
  assert combined==('、' in orig and not unresolved),(k,orig)
  kids=[V(x) for x in idx[k[:5]] if x[-1]!='0000']
  assert kids and sumv(kids)==full,(k,len(kids))
  unit=dict(id=':'.join(k[:5]),county=n,countyOfficial=names[k[:2]+('00','000','0000')],countyCode=c,town=towns[tid],townOfficial=names[k[:2]+('00',t,'0000')],townCode=tid,name=holder,nameOfficial=orig,sourceCode=None if combined or unresolved else tid+v,originalReportingCode=v,districtCode='01',unitType='combined' if combined else 'unresolved' if unresolved else 'village',statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],a)),votes=[[byid[str(i+1)]['id'],u] for i,u in enumerate(full[:-4])],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  chosen.append((k,unit,full))
  audit.append([unit['id'],tid,orig,'combined_never_split' if combined else 'original_cross_village_counting_scope' if unresolved else 'source_name_variant' if alias else 'same_date_name_and_code' if picked else 'source_scope_candidate',alias])
 assert chosen
 parent_checks=0
 for k in [i for i in keys if i[-2:]==('0000','0000')]:
  t=k[3]; x=V(k); a=x[-4:]
  if t=='000':
   check=[V(i) for i in keys if i[3]!='000' and i[-2:]==('0000','0000')]
   town=None; assert sumv(check)==x and Q['county'][n]==a
  else:
   town=towns[c+t]; assert sumv([u for j,w,u in chosen if j[3]==t])==x and Q['town'][n][town]==a
  y=[z for z in P['rows'] if z['electorate']=='party' and z['county']==n and z['level']==('town' if town else 'county') and (town is None or z['town']==town)]
  assert len(y)==19,(n,town,len(y))
  mv={candidates_in_scope[z['party']]:z['votes'] for z in y}
  assert [mv[i] for i in cols]==x[:-4],(k,town)
  parent_checks+=len(cols)+4
 shard=dict(schemaVersion=1,year=2020,nature='regular',electionDate='2020-01-11',office='legislative',ballot='party',countyCode=c,county=n,mapRenderable=False,candidates=candidates,units=[u for _,u,_ in chosen],provenance=meta,verification=dict(cec=dict(status='record',delivery='electronic_original_archive'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village'),decision='中选会原档同场村里／合报逐格与逐所、乡镇、县市闭合；保留原印范围，不拆票。'))
 (out/(c+'.json')).write_text(json.dumps(shard,ensure_ascii=False,separators=(',',':'))+'\n')
 report[c]=dict(county=n,units=len(chosen),votes=len(chosen)*19,stats=len(chosen)*4,parent_checks=parent_checks,sourceJoin=C.Counter(a[3] for a in audit),unitsAudit=audit)
 print(c,n,len(chosen),parent_checks,report[c]['sourceJoin'],flush=True)
assert len(report)==12
(out/'report.json').write_text(json.dumps(dict(sources=meta,counties=report),ensure_ascii=False,separators=(',',':'))+'\n')
