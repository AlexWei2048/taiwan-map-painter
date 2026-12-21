import csv,sys,json,collections as C,hashlib
from pathlib import Path
from urllib.parse import unquote
root,raw,out=map(Path,sys.argv[1:4]);out.mkdir(exist_ok=True)
R=lambda p:json.loads(p.read_text())
read=lambda p:R(root/p)
data=R(raw/'source.json')
for n,v in data.items():assert hashlib.sha256((raw/n).read_bytes()).hexdigest()==v['sha256']
meta={'url':data['elctks.csv']['url'],'sha256':data['elctks.csv']['sha256'],'access':'record','delivery':'official_structured_village_as_published','mirror':True,'members':[{'path':unquote(v['url'].split('/voteData/',1)[-1]),'sha256':v['sha256'],'url':v['url']} for v in data.values()]}
csvrows=lambda n:list(csv.reader((raw/(n+'.csv')).open(encoding='utf-8-sig')))
area={tuple(x[:5]):x[5] for x in csvrows('elbase')}
assert len(area)==len(csvrows('elbase'))
Q=read('assets/history-legislative-turnout-2016.json')['ballots']['party']; P=read('assets/history-legislative-2016.json')['rows']
manifest=next(x for x in read('assets/village-elections/manifest.json')['datasets'] if x['id']=='2016-legislative-party')
covered={x['code'] for x in manifest['counties']}; assert len(covered)==5
candidates=read('assets/village-elections/2016-legislative-party/10016.json')['candidates']; ns={x['number']:x for x in candidates}
assert len(ns)==18 and {r[5]:r[6] for r in csvrows('elcand')}=={n:x['nameOfficial'] for n,x in ns.items()}
cols=sorted(ns,key=int); ck={x['party']:x['number'] for x in ns.values()}
V=C.defaultdict(dict)
for r in csvrows('elctks'):
 k=tuple(r[:6]);assert r[6] not in V[k];V[k][r[6]]=int(r[7])
S={tuple(r[:6]):[int(r[i]) for i in (9,8,6,7)] for r in csvrows('elprof')}
assert len(S)==len(csvrows('elprof')) and set(S)==set(V)
def v(k):
 row=[V[k][n] for n in cols]+S[k];assert len(V[k])==18 and sum(row[:18])==row[-2] and row[-2]+row[-1]==row[-3]<=row[-4],(k,row)
 return row
def sumrows(rows):return [sum(z) for z in zip(*rows)]
towns={x['id']:x['name'] for x in read('assets/map-base.json')['towns']}
counties={x['id']:x['name'] for x in read('assets/map-base.json')['counties']}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
outscope={}
for code,county in sorted(counties.items()):
 if code in covered:continue
 matched=[];blocked=[];keys=[k for k in S if k[:2]==(code[:2],code[2:])]
 prev=read(f'assets/village-elections/2016-president-regional/{code}.json')
 signed={(u['townCode'],u['id'].split(':')[-1],u['nameOfficial']):u for u in prev['units'] if u['unitType']=='village'}
 eq=C.defaultdict(list)
 for k in keys:eq[k[:5]].append(k)
 for k in sorted(keys):
  d,t,u,s=k[2:]
  if d!='01' or u=='0000' or t=='000' or s!='0':continue
  original=area[k[:2]+('00',t,u)]
  row=v(k); kids=[v(a) for a in eq[k[:5]] if a[-1]!='0']
  if not kids or sumrows(kids)!=row:blocked.append([k,'station_village_control_mismatch']);continue
  tid=code+t
  a=signed.get((tid,u,original))
  grouped=u.startswith('A')
  assert grouped==('、' in original),(k,original)
  observed_type='combined' if grouped else 'village'
  unit=dict(id=':'.join(k[:5]),county=county,countyOfficial=area[k[:2]+('00','000','0000')],countyCode=code,town=towns[tid],townOfficial=area[k[:2]+('00',t,'0000')],townCode=tid,name=a['name'] if a else original,nameOfficial=original,sourceCode=tid+u if not grouped else None,originalReportingCode=u,districtCode='01',unitType=observed_type,statistics=dict(zip(fields,row[-4:])),votes=[[ns[n]['id'],row[i]] for i,n in enumerate(cols)],sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  matched.append((k,unit,row))
 if not blocked:
  checks=0
  for k in sorted(k for k in keys if k[-2:]==('0000','0')):
   town=t if (t:=towns.get(code+k[3])) else None
   row=v(k);my=[q for a,u,q in matched if town is None or a[3]==k[3]]
   parent=Q['town'][county][town] if town else Q['county'][county]
   f=[z for z in P if z['type']=='legislative' and z['electorate']=='party' and z['county']==county and z['level']==('town' if town else 'county') and (not town or z['town']==town)]
   votes={ck[z['party']]:z['votes'] for z in f}
   if sumrows(my)!=row or parent!=row[-4:] or len(votes)!=18 or [votes[n] for n in cols]!=row[:-4]:
    blocked.append([k,'formal_parent_mismatch']);continue
   checks+=len(row)
 else:checks=0
 outscope[code]={'name':county,'units':len(matched),'voteCells':len(matched)*len(cols),'statistics':len(matched)*4,'parentChecks':checks,'scopeTypes':C.Counter(u['unitType'] for _,u,_ in matched),'holds':blocked}
 print(code,outscope[code],flush=True)
 if not blocked:
  payload=dict(schemaVersion=1,year=2016,nature='regular',electionDate='2016-01-16',office='legislative',ballot='party',countyCode=code,county=county,mapRenderable=False,candidates=candidates,units=[u for _,u,r in matched],provenance=[meta],verification={'cec':{'status':'record','delivery':'hash_pinned_electronic_archive_mirror'},'nccu':{'status':'not_verified_at_village'},'taiwanvotes':{'status':'not_verified_at_village'}})
  (out/(code+'.json')).write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n')
(out/'scope.json').write_text(json.dumps({'sources':data,'counties':outscope},ensure_ascii=False,separators=(',',':'))+'\n')
