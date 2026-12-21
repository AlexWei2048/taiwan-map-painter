import csv,json,collections as C,sys,hashlib
from pathlib import Path
src,older,out,repo=map(Path,sys.argv[1:5])
parents=json.loads((repo/'assets/history-legislative-2016.json').read_text())['rows']
county_code={r['id']:r['name'] for r in json.loads((repo/'assets/map-base.json').read_text())['counties']}
town_code={r['id']:r['name'] for r in json.loads((repo/'assets/map-base.json').read_text())['towns']}
def rows(p):return csv.reader(p.open(encoding='utf-8-sig'))
def baseidx(p,regional=False):
 r={tuple(z[:5]):z[5] for z in rows(p)}
 out={}
 for k,n in r.items():
  a,b,d,t,v=k
  if t=='000' or v=='0000':continue
  cn=r.get((a,b,'00','000','0000')); tn=r.get((a,b,d,t,'0000')) or r.get((a,b,'00',t,'0000'))
  assert cn and tn,k
  key=(cn,tn,n)
  out.setdefault(key,set()).add((a,b,t,v))
 return out
ref=baseidx(src/'regional/elbase.csv',True)
oldf={}
for b in ['plains','mountain']:
 old=baseidx(older/f'{b}/elbase.csv')
 cross={};amb=[]
 for label,os in old.items():
  ns=ref.get(label,set())
  if len(os)==len(ns)==1:cross[next(iter(os))]=next(iter(ns))
  else:amb.append((label,len(os),len(ns)))
 assert len(set(cross.values()))==len(cross)
 newstat={(r[0],r[1],r[3],r[4]):[int(r[i]) for i in [9,8,6,7]] for r in rows(src/f'{b}/elprof.csv') if r[5]=='0' and r[3]!='000' and r[4]!='0000'}
 oldvotes=C.defaultdict(dict)
 for r in rows(older/f'{b}/elctks.csv'):
  if r[5]!='0' or r[3]=='000' or r[4]=='0000':continue
  k=(r[0],r[1],r[3],r[4]);assert r[6] not in oldvotes[k];oldvotes[k][r[6]]=int(r[7])
 current=C.defaultdict(dict)
 for r in rows(src/f'{b}/elctks.csv'):
  if r[5]!='0' or r[3]=='000' or r[4]=='0000':continue
  k=(r[0],r[1],r[3],r[4]);assert r[6] not in current[k];current[k][r[6]]=int(r[7])
 town_agg=C.defaultdict(C.Counter); county_agg=C.defaultdict(C.Counter)
 accepted=0;oldfills_zero=[];oldfills_pos=[];variants=[];profile_diff=[]; no_profile=[]
 for a,c in cross.items():
  v=oldvotes.get(a); st=newstat.get(c)
  if not v or st is None:no_profile.append((a,c,st));continue
  if sum(v.values())!=st[2]:profile_diff.append((a,c,sum(v.values()),st[2]));continue
  accepted+=1
  town_agg[(county_code[c[0]+c[1]],town_code[c[0]+c[1]+c[2]])].update(v); county_agg[county_code[c[0]+c[1]]].update(v)
  if c in current and v!=current[c]:variants.append((a,c,v,current[c]))
  elif c not in current:
   if st[2]:oldfills_pos.append((a,c,v,st))
   else:oldfills_zero.append((a,c,v,st))
 fp=C.defaultdict(dict)
 for row in parents:
  if row['electorate']==b and row['level'] in ('town','county'):
   fp[row['county'],row['town'] if row['level']=='town' else ''][row['number']]=row['votes']
 changes=[]
 for scope, vv in list(town_agg.items())+[((k,''),v) for k,v in county_agg.items()]:
  f=fp[scope]
  for n in sorted(set(vv)|set(f),key=int):
   if vv.get(n)!=f.get(n):changes.append([scope,n,vv.get(n),f.get(n), (vv.get(n) or 0)-(f.get(n) or 0)])
 oldf[b]={'originalNameMatch':len(cross),'ambiguousLabels':amb,'mappedAndSumMatch':accepted,'noProfile':no_profile,'profileDiff':profile_diff,'versionDifferences':variants,'olderOnlyPositive':oldfills_pos,'olderOnlyZero':oldfills_zero,'formalParentDifferences':changes}
 print(b,len(cross),len(amb),accepted,len(no_profile),len(profile_diff),len(variants),len(oldfills_pos),len(oldfills_zero),len(changes))
out.write_text(json.dumps(oldf,ensure_ascii=False,separators=(',',':'))+'\n')
