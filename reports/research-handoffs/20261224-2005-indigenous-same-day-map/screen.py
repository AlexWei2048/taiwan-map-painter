import json,glob,collections as C,hashlib,pathlib
def load(p):return json.load(open(p))
def sha(p):return hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
def gsha(p):
 b=pathlib.Path(p).read_bytes();return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
index=C.defaultdict(list)
for p in sorted(glob.glob('assets/village-elections/2005-*-regional/*.json')):
 d=load(p);m=d.get('historicalReferenceScope',{}).get('unitCodes',{})
 if d.get('electionDate')!='2005-12-03':continue
 towns=C.defaultdict(list)
 for u in d['units']:towns[u.get('townCode')].append(u)
 for tc,us in towns.items():
  if not tc or not tc.isdigit() or any(u['unitType']!='village' for u in us):continue
  names=[u['nameOfficial'] for u in us]
  if len(names)!=len(set(names)):continue
  if len({u['townOfficial'] for u in us})!=1:continue
  index[(d['countyCode'],tc,us[0]['townOfficial'])].append((p,d['office'],{u['nameOfficial']:(u['id'],m.get(u['id']))for u in us}))
out={};held=C.Counter();total=0
for p in sorted(glob.glob('assets/village-elections/2005-council-plains/*.json')+glob.glob('assets/village-elections/2005-council-mountain/*.json')):
 d=load(p);c=d['countyCode'];m=d['historicalReferenceScope']['unitCodes'];towns=C.defaultdict(list)
 for u in d['units']:towns[(u.get('townCode'),u.get('townOfficial'))].append(u)
 gpath='assets/village-history/2011-01-01/'+c+'-2008-reference.json'
 if not pathlib.Path(gpath).exists():continue
 g={u['id']:u for u in load(gpath)}
 add={};proofs={}
 for (tc,tn),us in towns.items():
  if any(u['unitType']!='village' or u.get('verification')!='source_and_parent_reconciled' for u in us):held['non-single or not reconciled']+=1;continue
  names=[u['nameOfficial'] for u in us]
  if len(set(names))!=len(names):held['duplicate']+=1;continue
  exact=[a for a in index[c,tc,tn] if set(a[2])==set(names)]
  if not exact:held['no complete exact same-day name roster']+=1;continue
  if any(len({a[2][n][1] for a in exact if a[2][n][1]})>1 for n in names):held['cross-source strict mapping conflict']+=1;continue
  new={}
  for u in us:
   uid=u['id'];n=u['nameOfficial']
   if uid in m:continue
   if u.get('historicalHouseholdVillageCode') or u.get('sourceCode'):held['preexisting separate proof']+=1;continue
   codes={a[2][n][1] for a in exact if a[2][n][1]}
   if len(codes)!=1:continue
   code=next(iter(codes))
   if code in m.values() or code in [x['mapId'] for x in add.values()] or code in [x['mapId'] for x in new.values()]:held['duplicate physical code']+=1;continue
   f=g.get(code)
   if not f or [f.get('nameOfficial'),f.get('townId'),f.get('countyOfficial'),f.get('townOfficial')]!=[n,tc,u['countyOfficial'],tn] or not f.get('d'):held['geometry mismatch']+=1;continue
   votes=[x[1] for x in u['votes']];s=u['statistics'];fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
   if not all(isinstance(s.get(k),int) and s[k]>=0 for k in fields) or not all(isinstance(v,int) and v>=0 for v in votes) or sum(votes)!=s['valid_votes'] or s['valid_votes']+s['invalid_votes']!=s['ballots_cast'] or s['ballots_cast']>s['registered_voters']:held['partial stats or conflict']+=1;continue
   new[uid]={'mapId':code,'townCode':tc,'nameOfficial':n,'voteCells':len(votes),'statistics':s,'matchingRows':[{'path':a[0],'id':a[2][n][0],'mapId':a[2][n][1]} for a in exact if a[2][n][1]]}
  if new:proofs[tc]={'townOfficial':tn,'rosterCount':len(us),'matchedSourceFiles':[{'path':a[0],'blob':gsha(a[0]),'sha256':sha(a[0])} for a in exact],'additions':len(new)};add.update(new)
 if add:
  out[p]={'sourceBlob':gsha(p),'sourceSha256':sha(p),'geometryBlob':gsha(gpath),'geometrySha256':sha(gpath),'geometryPath':gpath,'before':len(m),'after':len(m)+len(add),'towns':proofs,'additions':add};total+=len(add);print(p,len(add),len(proofs),'strict',len(m),'->',len(m)+len(add))
print('TOTAL',total,'held',held);pathlib.Path('ind-screen.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
