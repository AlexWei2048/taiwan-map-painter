import json,hashlib,collections as C
from pathlib import Path
def rd(p):return json.load(open(p))
def write(p,d):Path(p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
P='reports/research-handoffs/20261223-2016-native-direct/scope.json';p=rd(P);g=next(x for x in rd('assets/village-geography.json')['versions'] if x['version']=='atlas-10412-local-2016');spec={};files=[]
for co in ['09020','10016']:
 gp=g['countyFiles'][co];assert sha(gp)==g['renderSHA256ByCounty'][co];idx=C.defaultdict(list)
 for f in rd(gp):idx[f['townId'],f['nameOfficial']].append(f)
 for b in ['plains','mountain']:
  fp=f'assets/village-elections/2016-legislative-{b}/{co}.json';s=rd(fp);single={};combined={};held=[];used=set()
  for u in s['units']:
   names=u['nameOfficial'].split('、');rs=[idx[u['townCode'],n] for n in names]
   if any(len(x)!=1 for x in rs) or any(f['id']=='10016040001' for x in rs for f in x):held.append(u['id']);continue
   members=[x[0] for x in rs];ids=[f['id'] for f in members]
   assert len(set(ids))==len(ids) and not set(ids)&used and all(f['county']==s['county'] and f['d'] for f in members)
   used.update(ids)
   if u['unitType']=='village' and len(ids)==1:single[u['id']]=ids[0]
   elif u['unitType']=='combined' and len(ids)>1:combined[u['id']]=ids
   else:raise ValueError(u['id'])
  s['historicalReferenceScope']=dict(version=g['version'],date=g['date'],unitCodes=single,combinedCodes=combined)
  key=b+'-'+co;spec[key]={'unitCodes':single,'combinedCodes':combined,'held':held,'source':gp,'sourceSHA256':sha(gp),'basis':'CEC直接原印组名逐字与2015-10-01历史参考图同乡同名相符；仅整组并集，不赋各村票；嵵裡里不替换异名；横礁村争议几何依正式禁用清单整组合报待核。'}
  write(fp,s);files.append(fp);p['counts'][key][1]=len(single);p['scopes'][key]['mapReferences']=len(single);p['scopes'][key]['combinedMapReferences']=len(combined);p['scopes'][key]['sha256']=sha(fp)
write(P,p);files.append(P);f='reports/research-handoffs/20261223-2016-native-direct/offshore-map-proof.json';write(f,spec);files.append(f)
Path('offshore_changes').write_text('\n'.join(files)+'\n')
print({k:(len(v['unitCodes']),len(v['combinedCodes']),len(v['held'])) for k,v in spec.items()})
