import json,gzip,re,copy,hashlib,shutil,collections
from pathlib import Path
R=lambda f:json.load(open(f));write=lambda p,d:Path(p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
P=R('1996-map-proof.json');root=Path('candidate')
core=root/'history-village-core.js';s=core.read_text();m=re.search(r'const assembly1996Pins=Object.freeze\((.*?)\);',s);assert m;pin=json.loads(m.group(1))
f=root/'reports/research-handoffs/20261222-1996-national-assembly/scope-index.json.gz';ix=json.loads(gzip.decompress(f.read_bytes()));reg=R(root/'assets/village-geography.json');rv=next(v for v in reg['versions']if v['version']=='atlas-segis-201101-1996-national-assembly-corroborated')
changed=[]
for c in sorted({x['county']for x in P['towns'].values()}):
 a=R('1996-national-assembly-regional-'+c+'.json');old=copy.deepcopy(a);u={q['id']:q for q in a['units']};maps=a['historicalReferenceScope']['unitCodes']
 assert pin['counties'][c]['n']==len(maps) and pin['counties'][c]['hash']==rv['renderSHA256ByCounty'][c]
 for t,x in P['towns'].items():
  if x['county']!=c:continue
  for uid,did,gid,n in x['pairs']:
   q=u[uid];assert q['nameOfficial']==n and q['townCode']==t and not q.get('sourceTownAlias') and not q.get('historicalHouseholdVillageCode') and uid not in maps and gid not in maps.values()
   q['historicalHouseholdVillageCode']=gid;q['historicalHouseholdVillageCodeEvidence']='1996-03-23同日领导人官方村里原表与政大区域国代完整原乡镇名册、两票种各自原票及四统计对账，2004-01至2008-12十三版户政同码同名，2011历史参考并非当届法定界。'
   maps[uid]=gid;assert ix[c]['units'][uid][6] is None;ix[c]['units'][uid][6]=gid
 assert len(set(maps.values()))==len(maps)
 for u0,q in zip(old['units'],a['units']):
  assert {k:v for k,v in u0.items()if k not in ['historicalHouseholdVillageCode','historicalHouseholdVillageCodeEvidence']}=={k:v for k,v in q.items()if k not in ['historicalHouseholdVillageCode','historicalHouseholdVillageCodeEvidence']}
 n=len(maps)-len(old['historicalReferenceScope']['unitCodes']);P.setdefault('counts',{})[c]=[len(old['historicalReferenceScope']['unitCodes']),len(maps),n];pin['counties'][c]['n']=len(maps)
 path=root/f'assets/village-elections/1996-national-assembly-regional/{c}.json';path.parent.mkdir(parents=True,exist_ok=True);write(path,a);changed.append(str(path.relative_to(root)))
core.write_text(s[:m.start(1)]+json.dumps(pin,ensure_ascii=False,separators=(',',':'))+s[m.end(1):]);changed.append(str(core.relative_to(root)))
f.write_bytes(gzip.compress(json.dumps(ix,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));changed.append(str(f.relative_to(root)))
out=root/'reports/research-handoffs/20261223-1996-assembly-same-day-reference';out.mkdir(parents=True,exist_ok=True);P['candidateParent']='2a8b84e02668bbe26bf4dcebcc8e8b1ce732d830';P['added']=sum(x[2]for x in P['counts'].values());assert P['added']==69
write(out/'proof.json',P);changed.append(str((out/'proof.json').relative_to(root)))
for p in ['verify1996.py','verify1996pres.py','materialize1996.py']:
 shutil.copyfile(p,out/p);changed.append(str((out/p).relative_to(root)))
for f in ['history-villages.js','history-loader.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;ss=p.read_text();assert '20261223-township2005-map-v2'in ss;p.write_text(ss.replace('20261223-township2005-map-v2','20261223-early-map-same-day-v3'));changed.append(f)
p=root/'tests/history-1996-national-assembly-villages.test.cjs';ss=p.read_text();assert ',2682,'in ss;p.write_text(ss.replace(',2682,',',2751,'));changed.append(str(p.relative_to(root)))
p=root/'tests/history-dated-village-map.test.cjs';ss=p.read_text();assert "'1996-national-assembly-regional':2682"in ss and '[311918,263]'in ss;p.write_text(ss.replace("'1996-national-assembly-regional':2682","'1996-national-assembly-regional':2751").replace('[311918,263]','[311987,263]'));changed.append(str(p.relative_to(root)))
p=root/'tests/national-assembly-1996-village-browser.mjs';ss=p.read_text();ss+='''\nfor(const [co,town] of [['10005','10005090'],['10008','10008100'],['10013','10013040'],['10014','10014120'],['10015','10015110']])test('1996 same-day historical reference map '+town,{timeout:90000},async t=>{\n const s=JSON.parse(await readFile(new URL('../assets/village-elections/1996-national-assembly-regional/'+co+'.json',import.meta.url)));\n const units=s.units.filter(u=>u.townCode===town&&u.historicalHouseholdVillageCodeEvidence?.startsWith('1996-03-23同日')); assert.ok(units.length);const u=units.find(u=>u.statistics.valid_votes>0);assert.ok(u);\n const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(base+'#/history/national-assembly/1996/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(()=>HistoryVillages.getData()?.shards?.[0]?.year===1996);await p.selectOption('#villageTownFilter',town);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.equal(await p.evaluate(()=>HistoryVillages.getData().geometryByCounty.values().next().value.exactElectionDayBoundary),false);assert.deepEqual(errs,[]);\n});\n''';p.write_text(ss);changed.append(str(p.relative_to(root)))
Path('changed1996.txt').write_text('\n'.join(changed)+'\n');print(P['counts'],P['added'])
