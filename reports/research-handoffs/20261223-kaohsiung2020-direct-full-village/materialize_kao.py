import json,hashlib,re,collections as C,ctypes as CT
from pathlib import Path
R=lambda f:json.load(open(f));sha=lambda f:hashlib.sha256(Path(f).read_bytes()).hexdigest()
j=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
def W(p,d):p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(j(d)+'\n')
root=Path('candidate');prior=R('base.json');base=R('direct-verified.json');mp=R('map-all.json');old=R('map-old.json');m={x['id']:x for x in mp}
assert len(m)==len(mp)==891 and len(old)==127
oldBy={x['id']:x for x in old};oldUnits={u['villageOfficialCode']:u for u in prior['units']}
assert set(oldBy)==set(oldUnits)
units=list(prior['units']);shapes=list(old);seen=set()
for u in base['data']:
 code=u['townCode']+u['sourceKey'][-3:];assert code in m and code not in seen;seen.add(code)
 g=m[code];assert g['nameOfficial']==u['name'] and g['townId']==u['townCode'] and g['county']=='高雄市'
 v=u['values']
 if code in oldUnits:
  a=oldUnits[code];assert (a['villageNameAsPrinted'],a['townNameAsPrinted'])==(u['name'],u['town']) and a['ballotVotes']+[a['turnout'][k] for k in ['valid','invalid','ballots','electorate']]==v and sorted(r['id']for r in a['originalRowReferences'])==sorted(r['id']for r in u['stationRows'])
  continue
 units.append(dict(townNameAsPrinted=u['town'],villageNameAsPrinted=u['name'],villageOfficialCode=code,ballotVotes=v[:3],turnout=dict(electorate=v[6],ballots=v[5],valid=v[3],invalid=v[4]),sourceKey=u['sourceKey'].split(':'),originalRowReferences=[dict(id=x['id'],pdfPage=x['pdfPage'],officialVillageKey=u['sourceKey'])for x in u['stationRows']]))
 shapes.append({**g,'town':u['town']})
assert len(units)==len(shapes)==891 and set(seen)==set(m)
G=CT.CDLL('libgeos_c.so.1');G.initGEOS(None,None)
for fn,args,out in [('GEOSGeomFromWKT',[CT.c_char_p],CT.c_void_p),('GEOSisValid',[CT.c_void_p],CT.c_byte),('GEOSGeom_destroy',[CT.c_void_p],None)]:
 f=getattr(G,fn);f.argtypes=args;f.restype=out
for q in shapes:
 for sub in q['d'].strip().split('Z'):
  if not sub.strip():continue
  pts=re.findall(r'(-?[0-9.]+),(-?[0-9.]+)',sub);assert len(pts)>=3
  if pts[-1]!=pts[0]:pts.append(pts[0])
  geom=G.GEOSGeomFromWKT(('POLYGON(('+','.join(' '.join(p)for p in pts)+'))').encode());assert geom and G.GEOSisValid(geom)==1,q['id'];G.GEOSGeom_destroy(geom)
api='https://db.cec.gov.tw/static/elections/data/'
pins=[dict(file=f'{k}-{g}-64.json',url=api+f'{k}/BEL/C1/00/4f9c64c708b10bbee8ff568fcc3529b8/{g}/64_000_00_000_0000.json',sha256=sha(f'{k}-{g}-64.json'))for k in ['tickets','profiles']for g in ['D','L','T']]
prior['publicationStatus']='official-cec-database-village-results'
prior['scope']='official-direct-complete-village-originals-reconciled-to-dated-printed-form4-and-district-city-totals'
prior['source']['locator']='选务实录406–470物理页市表4全1823所；村里数值以CEC直接L原表为正式来源，逐所仅验证'
prior['source']['catalog']=pins[1]['url'];prior['source']['directOriginals']=pins
prior['units']=units
counts=C.Counter(u['townNameAsPrinted'] for u in units)
scopeTowns={t:[next(u['villageOfficialCode'][:8]for u in units if u['townNameAsPrinted']==t),n]for t,n in counts.items()}
rfile='assets/historical-by-election-returns/2020-08-15-kaohsiung-village-partial.json';mfile='assets/by-election-village-reference/2019-11-21/64000-kaohsiung-2020-mayor.json'
W(root/rfile,prior);W(root/mfile,shapes)
proof=dict(schemaVersion=1,contestId=prior['contestId'],date=prior['date'],sourceFiles=pins,originalPDF=dict(url=prior['source']['url'],sha256=sha('report.pdf'),physicalPages=[406,470]),reference=dict(path='assets/village-history/2019-11-21/64000.json',sha256=sha('map-all.json'),date='2019-11-21',exactElectionDayBoundary=False,all891Valid=True),oldUnitFingerprint=hashlib.sha256(j(units[:127]).encode()).hexdigest(),oldMapSHA256=sha('map-old.json'),oldUnitCodes=[u['villageOfficialCode']for u in units[:127]],mapped=891,newUnits=764,scopeTowns=scopeTowns,rows=base['data'],cityTotals=base['total'],stationLabelDifferences=[],dataFingerprint=sha(root/rfile),mapFingerprint=sha(root/mfile))
proofpath='reports/research-handoffs/20261223-kaohsiung2020-direct-full-village/proof.json';
import subprocess
canonical=json.loads(subprocess.check_output(['node','-e',"const f=require('fs'),h=require('crypto').createHash,sha=s=>h('sha256').update(s).digest('hex'),x=JSON.parse(f.readFileSync(process.argv[1]));console.log(JSON.stringify([sha(JSON.stringify(x)),sha(JSON.stringify(x.slice(0,127)))]))",str(root/mfile)]))
proof['mapCanonicalSHA256'],proof['oldMapCanonicalSHA256']=canonical
W(root/proofpath,proof)
core=root/'history-by-election-core.js';s=core.read_text();pat=r'("by:mayor:2020-08-15:高雄市:all": Object\.freeze\()(\{.*?\})(\),)';m=re.search(pat,s);assert m
meta=json.loads(m[2]);meta.update(count=891,scopeTowns=scopeTowns,partialCoverage=False,returnPublicationStatus=prior['publicationStatus'],sha256=proof['mapFingerprint']);core.write_text(s[:m.start(2)]+j(meta)+s[m.end(2):])
ui=root/'history-by-election-ui.js';s=ui.read_text();oldopt='"count":127,"office":"mayor","ballot":"regional","partial":true,"publicationStatus":"official-printed-form4-partial-village-results"';assert s.count(oldopt)==1;ui.write_text(s.replace(oldopt,'"count":891,"office":"mayor","ballot":"regional","publicationStatus":"official-cec-database-village-results"'))
loader=root/'history-loader.js';s=loader.read_text();s=s.replace(" versions['history-local.js']='20261223-mayor-town-label-v1';"," Object.assign(versions,{'history-by-election-core.js':'20261223-kaohsiung2020-full-v1','history-by-election-ui.js':'20261223-kaohsiung2020-full-v1'});\n versions['history-local.js']='20261223-mayor-town-label-v1';");loader.write_text(s)
for name in ['index.html','map-v60.html']:
 p=root/name;s=p.read_text();p.write_text(s.replace('history-loader.js?v=20261223-early-map-alias-holds-v4','history-loader.js?v=20261223-kaohsiung2020-full-v1'))
p=root/'tests/by-election-browser.mjs';s=p.read_text();s=s.replace('Kaohsiung 2020 by-election shows partial village results and colors the verified Yue Mei reference','Kaohsiung 2020 by-election shows all 891 village results and colors verified historical references').replace('assert.equal(await shapes.count(),127);','assert.equal(await shapes.count(),891);').replace("locator('tbody tr').count(),127);","locator('tbody tr').count(),891);").replace('assert.match(await box.textContent(),/部分村里结果.*不是投票日法定边界/s);','assert.match(await box.textContent(),/官方原表村里统计.*891.*不是投票日法定边界/s);')
s=s.replace("assert.match(await box.locator('[data-by-village-detail]').textContent(),/月眉里.*331 票.*14 票.*237 票/s);","assert.match(await box.locator('[data-by-village-detail]').textContent(),/月眉里.*331 票.*14 票.*237 票/s);\n const newVillage=box.locator('[data-reference-village=\"64000010001\"]');assert.equal(await newVillage.count(),1);await newVillage.focus();await page.keyboard.press('Enter');assert.match(await box.locator('[data-by-village-detail]').textContent(),/蓝桥里.*464 票/s);")
p.write_text(s)
for f in ['replay_kao.py','materialize_kao.py']:
 q=root/'reports/research-handoffs/20261223-kaohsiung2020-direct-full-village'/f;q.write_bytes(Path(f).read_bytes())
Path('changed.txt').write_text('\n'.join([rfile,mfile,proofpath,'reports/research-handoffs/20261223-kaohsiung2020-direct-full-village/replay_kao.py','reports/research-handoffs/20261223-kaohsiung2020-direct-full-village/materialize_kao.py','history-by-election-core.js','history-by-election-ui.js','history-loader.js','index.html','map-v60.html','tests/by-election-browser.mjs','scripts/by-election-kaohsiung-2020-village-audit.cjs','tests/history-by-election-kaohsiung-2020.test.cjs'])+'\n')
print('map',proof['mapFingerprint'],'data',proof['dataFingerprint'],'old Unit fingerprint',proof['oldUnitFingerprint'],'scope',len(scopeTowns),sum(counts.values()))
