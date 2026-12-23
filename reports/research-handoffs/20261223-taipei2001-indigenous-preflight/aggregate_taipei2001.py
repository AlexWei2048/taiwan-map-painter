import json,re,collections as C,hashlib
from pathlib import Path
p=Path('/tmp/round1300');r=json.load(open(p/'taipei2001-roster-exact.json'));x=json.load(open(p/'taipei2001-parse.json'));formal=json.load(open(p/'history-legislative-2001.json'))
rows={};proof={};inc=C.defaultdict(list)
for k,z in r.items():
 n=int(k);name=z['names'][0] if len(set(z['names']))==1 else None
 if n in [610,611]:assert z['region'].startswith('聚葉');name='聚葉里'
 assert name
 ind=z['indigenous'];m=re.search(r'併(?:入)?(\d+)',ind);target=int(m[1])if m else None
 if target:inc[target].append(n)
 rows[n]={'district':z['district'],'village':name,'region':z['region'],'indigenous':ind,'mergeTo':target,'jurisdictionPage':z['page'],'jurisdictionBounds':z['bounds'],'returnPage':x['returns'][k]['page'],'rawVotes':x['returns'][k]['votes']}
allnames=C.defaultdict(set)
for z in rows.values():allnames[z['district']].add(z['village'])
assert len(rows)==1182 and len(inc)>0
parent={}
def key(n):return rows[n]['district'],rows[n]['village']
def find(k):
 if k not in parent:parent[k]=k
 if parent[k]!=k:parent[k]=find(parent[k])
 return parent[k]
def union(a,b):parent[find(a)]=find(b)
for n,z in rows.items():
 find(key(n))
 if z['mergeTo']:
  j=z['mergeTo'];assert not rows[j]['mergeTo'] and z['district']==rows[j]['district'] and all(v==0 for v in z['rawVotes']),(n,j,z)
  union(key(n),key(j));continue
 actual={z['village']}|{rows[k]['village']for k in inc[n]}
 # Indigenous column expressly names participating villages. Match known full village names, not locations.
 if '同左' in z['indigenous']:declared={z['village']}
 else:
  content=z['indigenous'];declared={v for v in allnames[z['district']]if v in content or v[:-1]+'全里'in content}
  if n==1133:assert content=='興昌全里';declared={'興昌里'}
 assert actual==declared,(n,actual,declared,z['indigenous'])
 z['members']=sorted(declared)
districtPrinted=x['printedDistrictVotes'];formalRows={}
normdict={'北投區':'北投区','士林區':'士林区','內湖區':'内湖区','南港區':'南港区','松山區':'松山区','信義區':'信义区','中山區':'中山区','大同區':'大同区','中正區':'中正区','萬華區':'万华区','大安區':'大安区','文山區':'文山区'}
for d,y in normdict.items():
 formalRows[d]={b:{int(a['number']):a['votes']for a in formal['rows']if a.get('county')=='台北市' and a.get('town')==y and a['electorate']==b and a['level']=='town'} for b in ['plains','mountain']}
 for b,vs in formalRows[d].items():assert [vs[i]for i in range(1,len(vs)+1)]==districtPrinted[d][b],(d,b,vs)
derived=[];held=[];candidate={}
for ballot,off,ncol in [('mountain',0,12),('plains',12,9)]:
 districtOK={}
 for d in normdict:
  a=[(n,z)for n,z in rows.items()if z['district']==d]
  diffs=[districtPrinted[d][ballot][j]-sum(z['rawVotes'][off+j]or 0 for n,z in a)for j in range(ncol)]
  for j in range(ncol):
   blanks=[n for n,z in a if z['rawVotes'][off+j] is None]
   if blanks:
    assert len(blanks)==1 and diffs[j]==0 and (d,ballot,j,blanks)==('士林區','plains',7,[110])
    derived.append(dict(station=110,ballot=ballot,candidateNumber=8,original=None,derived=0,reason='same district official candidate total equals all other original station votes'))
  districtOK[d]=not any(diffs)
  if any(diffs):held.append(dict(district=d,ballot=ballot,printed=districtPrinted[d][ballot],stationSum=[districtPrinted[d][ballot][j]-diffs[j]for j in range(ncol)],diff=diffs))
 byComp=C.defaultdict(list);member=C.defaultdict(set)
 for n,z in rows.items():
  k=find(key(n));byComp[k].append(n);member[k].add(z['village'])
 out=[]
 for k,ns in byComp.items():
  d=k[0]
  if not districtOK[d]:continue
  votes=[sum(rows[n]['rawVotes'][off+j] or 0 for n in ns)for j in range(ncol)]
  mem=sorted(member[k])
  # Full original components, no split; all contributing precincts keep their explicit scope.
  out.append(dict(district=d,villages=mem,stationIds=ns,votes=votes,derivedValidVotes=sum(votes),unitType='village'if len(mem)==1 else 'combined'))
 for d in normdict:
  if districtOK[d]:
   assert [sum(u['votes'][j]for u in out if u['district']==d)for j in range(ncol)]==districtPrinted[d][ballot]
 candidate[ballot]=out
 print(ballot,'districts',sum(districtOK.values()),'units',len(out),'single',sum(u['unitType']=='village'for u in out),'combined',sum(u['unitType']=='combined'for u in out),'members',sum(len(u['villages'])for u in out),'votes',sum(len(u['votes'])for u in out),'positive',sum(u['derivedValidVotes']>0 for u in out))
print('held',held,'derived',derived,'cross comps',[(u['district'],u['villages'])for u in candidate['mountain']if u['unitType']=='combined'])
proof=dict(source='https://web.cec.gov.tw/api/file/9255d5fb-ee03-4533-88b2-9dcce3cbef04.pdf',sha256='56623f8166e93a8495a6262d492b0b55784e658499a0d6b6a9e740dc081c7b92',date='2001-12-01',jurisdictionPages=[305,370],jurisdictionNoticePage=49,returnsPages=[546,589],districtPages=[389,392],stations=rows,printedDistrictVotes=districtPrinted,formalRows=formalRows,derived=derived,held=held,candidates=candidate,limits='Precinct source original candidate votes only; registered/cast/invalid not printed at village; valid sum derived. Explicit cross-village combined scope preserved, no voter allocation. 中山 plains station total exceeds official by 3, hold until direct original signed return.')
json.dump(proof,open(p/'taipei2001-proof.json','w'),ensure_ascii=False,separators=(',',':'))
