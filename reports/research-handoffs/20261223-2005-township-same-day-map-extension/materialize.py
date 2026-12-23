import json,re,gzip,hashlib,copy
from pathlib import Path
R=lambda p:json.load(open(p))
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
write=lambda p,d:Path(p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
P=R('geometry-proof.json');G=R('assets/village-geography.json');ver=next(v for v in G['versions']if v['version']=='atlas-segis-201101-2005-township-regional-corroborated')
idxfile=Path('reports/research-handoffs/20261222-2002-2005-township/scope-index.json.gz');ix=json.loads(gzip.decompress(idxfile.read_bytes()));core=Path('history-village-core.js');s=core.read_text();m=re.search(r'const earlyTownshipPins=Object.freeze\((.*?)\);',s);assert m;pin=json.loads(m.group(1));changed=[]
for co,v in P['counties'].items():
 p=Path(f'assets/village-elections/2005-township-regional/{co}.json');t=R(p);before=copy.deepcopy(t);units={u['id']:u for u in t['units']};tm=t['historicalReferenceScope']['unitCodes'];old=len(tm);assert sha(v['geometry']['path'])==v['geometry']['sha256'] and ver['countyFiles'][co]==v['geometry']['path'] and ver['renderSHA256ByCounty'][co]==v['geometry']['sha256']
 for x in v['towns']:
  for uid,mid,gid,n in x['pairs']:
   u=units[uid];assert u['nameOfficial']==n and u['townCode']==gid[:8] and gid not in tm.values() and uid not in tm
   assert u.get('historicalHouseholdVillageCode') in [None,gid];u['historicalHouseholdVillageCode']=gid;u['historicalHouseholdVillageCodeEvidence']='2005-12-03同日县市长与乡镇长完整原乡镇名册、原代码逐一对应，官方原票及四统计重取对账，2005-09至2008-12九版户政名册代码一致；2011历史参考，非当届法定界'
   tm[uid]=gid;prior=ix['2005'][co]['units'][uid];assert prior[5] in (None,gid);prior[5]=gid
 assert len(tm)-old==sum(x['new']for x in v['towns']) and len(set(tm.values()))==len(tm)
 for u0,u in zip(before['units'],t['units']):
  assert {k:z for k,z in u0.items()if k not in ('historicalHouseholdVillageCode','historicalHouseholdVillageCodeEvidence')}=={k:z for k,z in u.items()if k not in ('historicalHouseholdVillageCode','historicalHouseholdVillageCodeEvidence')}
 v['previousMapCount']=old;v['newMapCount']=len(tm);pin['2005']['counties'][co]['n']=len(tm);write(p,t);changed.append(str(p))
s=s[:m.start(1)]+json.dumps(pin,ensure_ascii=False,separators=(',',':'))+s[m.end(1):];core.write_text(s);changed.append(str(core));idxfile.write_bytes(gzip.compress(json.dumps(ix,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));changed.append(str(idxfile))
out=Path('reports/research-handoffs/20261223-2005-township-same-day-map-extension');out.mkdir(parents=True,exist_ok=True);P['scope']='six counties seven towns, 81 added exact code-and-name reference matches, same-day full township roster, 9 original RIS snapshots verified; no ticket or statistics alterations, non-legal map references';P['base']='6498120b4e25396250d92abd00bbd6b237b7b574';P['mapped']=sum(v['newMapCount']-v['previousMapCount']for v in P['counties'].values());write(out/'proof.json',P);changed.append(str(out/'proof.json'))
for q in ('screen.py','verify_maps.py','geometry_verify.py','materialize.py'):
 (out/q).write_bytes(Path(q).read_bytes());changed.append(str(out/q))
for f in ['history-villages.js','history-loader.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 p=Path(f);s=p.read_text().replace('20261223-early-mayor-partial-v1','20261223-township2005-map-v2');p.write_text(s);changed.append(f)
p=Path('tests/early-township-villages.test.cjs');s=p.read_text().replace('[2005,5991,15484,2949,75]','[2005,5991,15484,2949+81,75]');p.write_text(s);changed.append(str(p))
p=Path('tests/history-dated-village-map.test.cjs');s=p.read_text().replace("'2005-township-regional':2949","'2005-township-regional':3030").replace('[311837,263]','[311918,263]');p.write_text(s);changed.append(str(p))
Path('changed.txt').write_text('\n'.join(changed)+'\n');print('added maps',P['mapped'],[(k,v['previousMapCount'],v['newMapCount'])for k,v in P['counties'].items()])
