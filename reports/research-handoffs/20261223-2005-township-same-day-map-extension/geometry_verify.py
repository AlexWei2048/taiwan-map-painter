import json,hashlib,zipfile,re,collections as C
from pathlib import Path
R=lambda p:json.load(open(p))
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
p=R('verified.json');pins=R('ris-pins.json');geo=R('geometry-pins.json'); rosters=[]
for stamp,url,f,h,z,names in pins:
 path=Path('ris')/f;assert sha(path)==h and path.stat().st_size==z; zz=zipfile.ZipFile(path);assert zz.namelist()==names
 d={}
 for line in zz.read(names[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',line.strip());assert m,(f,line);k,name=m.groups();assert k not in d;d[k]=name.strip()
 rosters.append(d)
held=p['held'];out={}
for co,info in p['counties'].items():
 t=R(f'assets/village-elections/2005-township-regional/{co}.json');m=R(f'assets/village-elections/2005-mayor-regional/{co}.json');ts={u['id']:u for u in t['units']};ms={u['id']:u for u in m['units']}
 gp=geo[co];assert sha(gp['path'])==gp['sha256'];shapes=R(gp['path']);g={s['id']:s for s in shapes};assert len(g)==len(shapes)
 ok=[]
 for x in info['towns']:
  tc=x['town'];regs=[{k:v for k,v in d.items() if k.startswith(tc)}for d in rosters]
  names={u['nameOfficial']for u in t['units'] if u['townCode']==tc}
  if not regs[0] or any(d!=regs[0] for d in regs[1:]) or len(regs[0])!=len(names) or set(regs[0].values())!=names:
   held[co+'-'+tc]='nine RIS whole-town rosters not exact';continue
  for uid,mid,gid,n in x['pairs']:
   u=ts[uid];v=ms[mid];q=g[gid]
   assert all(d.get(gid)==n for d in regs) and q['nameOfficial']==n and q['townOfficial']==u['townOfficial'] and q['townId']==tc and q['county']==u['county'] and q.get('d')
   assert v['historicalHouseholdVillageCode']==gid and m['historicalReferenceScope']['unitCodes'][mid]==gid and uid not in t['historicalReferenceScope']['unitCodes']
   assert gid not in t['historicalReferenceScope']['unitCodes'].values()
  ok.append(dict(x,risRoster=regs[0]))
 if ok:out[co]={'sources':info['sources'],'towns':ok,'geometry':gp}
print('counties',len(out),'towns',sum(len(x['towns'])for x in out.values()),'maps',sum(y['new']for x in out.values()for y in x['towns']),'held',held)
json.dump({'counties':out,'held':held,'risPins':pins},open('geometry-proof.json','w'),ensure_ascii=False,indent=2)
