import json,collections as C,hashlib,gzip,shutil
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
root=Path('/tmp/islnext/main');src=Path(__file__).parent
read=lambda p:json.loads(Path(p).read_text())
def write(p,x):
 p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
P=read(src/'verified.json');MP=read(src/'map-preflight.json');M=read(root/'assets/village-elections/manifest.json');G=read(root/'assets/village-geography.json');prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2008-national-corroborated');H=read(root/'assets/history-national-assembly-2005.json')
dp=read(src/'direct-pins.json');cp=read(src/'city-pins.json');fp=read(src/'first-pins.json');rp=read('/tmp/isl2004/ris-pins.json');cy=read(src/'cy-town-official-check.json')
version='atlas-segis-201101-2005-national-assembly-corroborated';d=dict(id='2005-national-assembly-party',year=2005,office='national-assembly',ballot='party',counties=[],boundaryVersion=None,verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified',unitCount=0,candidateVoteCells=0,coverage={'status':'partial','expectedCounties':25,'includedCounties':25,'scope':'全国同一名单票，25县市原村里统计。300席仅全国分配。2011-01后年参考地图，非投票日法定界。'})
assert not any(x['id']==d['id'] for x in M['datasets'])
scope={};summary={};pin={}
cands=[dict(id='2005-national-assembly:list:'+str(a['number']),number=str(a['number']),name=norm(a['name']),nameOfficial=a['name'],party=norm(a['name']),candidacyRef=None,officialElected=None,listBallot=True,gender=None,incumbent=None) for a in H['lists']]
assert len(cands)==12
for old,z in sorted(P.items()):
 assert not z['issues'] or (old=='03001' and len(z['issues'])==1 and z['issues'][0][1]==['03','001','00','020','0914'])
 co=next(iter({r['risTownCode'][:5] for r in z['rows'].values()}));coO=z['county'];county=norm(coO)
 dup=C.Counter((r['townOfficial'],r['nameOfficial']) for r in z['rows'].values());units=[];m={}
 for k,r in z['rows'].items():
  tc=r['risTownCode'];name=r['nameOfficial'];kind='combined' if '、' in name else 'unresolved' if dup[r['townOfficial'],name]>1 or k=='03:001:00:020:0914' else 'village';rid=MP['matched'].get(k)
  if rid:assert kind=='village' and rid.startswith(tc);m[k]=rid
  u=dict(id=k,county=county,countyOfficial=coO,countyCode=co,town=norm(r['townOfficial']),townOfficial=r['townOfficial'],townCode=tc,name=norm(name),nameOfficial=name,sourceCode=None,originalReportingCode=k.split(':')[-1],originalReportingKey=k,districtCode='00',unitType=kind,memberSourceCodes=[],statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],r['stats'])),votes=[['2005-national-assembly:list:'+n,v] for n,v in sorted(r['votes'].items(),key=lambda x:int(x[0]))],sourceGrain='official_aggregate_village_record',sourceId='direct-votes',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
  if rid:u.update(historicalHouseholdVillageCode=rid,historicalHouseholdVillageCodeEvidence='2005-01至2008-12十二历史户政名册逐版同码同名，2011参考非当届界')
  if k=='03:001:00:020:0914':u.update(archiveNameOfficial='石\ue01d槽村',officialRegistryName='石𥕢村',officialRegistryCode='10001200004',scopeNote='原电子造字和直接API原名有异，2006官方印石槽村、2010户政代码对照表印石𥕢村；原票与四统计一致，暂不着色。')
  if u['townOfficial']=='烏坵鄉':u['town']='乌坵乡'
  units.append(u)
 prov=[]
 for x in dp:
  if x[0].startswith(old+'-'):prov.append(dict(id='direct-votes' if '-tickets-' in x[0] else x[0],url=x[1],sha256=x[2],access='record',delivery='official_public_direct_village_candidate_votes' if '-tickets-' in x[0] else 'official_direct_original_scope'))
 prov += [dict(url=x[1],sha256=x[2],access='record',delivery='official_direct_county_control') for x in cp]
 prov += [dict(url=x[1],sha256=x[2],access='record',delivery='fixed_original_electronic_CEC') for x in fp if x[3]]
 prov += [dict(url=x[1],sha256=x[3],access='record',delivery='official_historical_RIS_village_registry_'+x[0]) for x in rp if x[2] in MP['snapshots']]
 if co=='10010':prov.append(dict(url=cy['url'],sha256=cy['sha256'],access='record',delivery='official_local_printed_parent_table'))
 fn=f'assets/village-elections/2005-national-assembly-party/{co}.json'
 s=dict(schemaVersion=1,year=2005,nature='regular',electionDate='2005-05-14',office='national-assembly',ballot='party',countyCode=co,county=county,mapRenderable=False,boundaryVersion=None,historicalReferenceScope=dict(version=version,date='2011-01-01',unitCodes=m),candidates=cands,units=units,provenance=prov,verification={'cec':{'status':'record','directOriginalCrosschecked':True},'taiwanvotes':{'status':'no_record_in_download_catalog'},'nccu':{'status':'no_record_in_public_catalog'}},decision='同一全国名单票；原电子CEC与直接官方村里票表、四统计和已发布393县乡父项逐格核对；嘉义19组纸本父项再核。唯一坪林原名造字差双存且不着色。政大、TV检索目录未载2005任务型国代。地图为2011参考，非当届法定界。')
 write(root/fn,s);ct=C.Counter(u['unitType'] for u in units);n=sum(len(u['votes']) for u in units)
 d['counties'].append(dict(code=co,name=county,file=fn,units=len(units),villages=ct['village'],combined=ct['combined'],unresolved=ct['unresolved'],towns=len({u['townCode'] for u in units})));d['unitCount']+=len(units);d['candidateVoteCells']+=n
 pin[co]={'county':county,'rows':len(units),'n':len(m),'file':prior['countyFiles'].get(co) if m else None,'hash':prior['renderSHA256ByCounty'].get(co) if m else None}
 scope[co]={u['id']:[u['nameOfficial'],u['townCode'],u['townOfficial'],u['unitType'],m.get(u['id'])] for u in units}
 summary[co]={'units':len(units),'votes':n,'stats':4*len(units),'maps':len(m),'combined':ct['combined'],'unresolved':ct['unresolved']}
M['datasets'].append(d);write(root/'assets/village-elections/manifest.json',M)
files={c:x['file'] for c,x in pin.items() if x['n']};hashes={c:pin[c]['hash'] for c in files};combined=hashlib.sha256(''.join(hashes[c] for c in sorted(hashes)).encode()).hexdigest()
assert all(hashlib.sha256((root/f).read_bytes()).hexdigest()==hashes[c] for c,f in files.items())
G['versions'].append(dict(version=version,date='2011-01-01',datePrecision='month',displayDate='2011-01（2005年国大名单票历史参考，投票日之后）',available=True,status='historical_reference',electionScope={'2005-05-14':{'national-assembly':['party']}},countyFiles=files,sha256=combined,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hashes,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='2005-01至2008-12十二历史户政村里名册逐版同码同名，独立历史几何参考，不声称当届法定界。'))
(root/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=root/'reports/research-handoffs/20261222-2005-national-assembly';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0));write(report/'summary.json',summary);write(report/'registry-pins.json',pin)
for f in ['README-preflight.md','first-pins.json','city-pins.json','direct-pins.json','map-preflight.json','cy-town-official-check.json','cy-town-official.pdf','ELC_N0.json','fetch.py','verify.py','integrate.py']:shutil.copy2(src/f,report/f)
(report/'verified.json.gz').write_bytes(gzip.compress((src/'verified.json').read_bytes(),mtime=0))
p=root/'history-village-core.js';s=p.read_text();start=s.index('const mayor2005Reference=');end=s.index('const president1996Reference=',start);template=s[start:end];template=template.replace('mayor2005','assembly2005').replace('checkedMayor2005','checkedAssembly2005').replace("'atlas-segis-201101-2005-county-mayor-corroborated'",repr(version)).replace("s.electionDate!=='2005-12-03'","s.electionDate!=='2005-05-14'").replace("s.office!=='mayor'","s.office!=='national-assembly'").replace("s.ballot!=='regional'","s.ballot!=='party'")
a=template.index('Object.freeze(')+len('Object.freeze(');b=template.index(');\n',a);template=template[:a]+json.dumps(pin,ensure_ascii=False,separators=(',',':'))+template[b:]
old=next(x['sha256'] for x in G['versions'] if x['version']=='atlas-segis-201101-2005-county-mayor-corroborated');template=template.replace(old,combined)
# Official names are pinned independently of display transliteration.
template=template.replace("(x.town===u.town||(s.countyCode==='09020'&&u.townCode==='09020060'&&u.town==='乌丘乡'&&x.town==='乌坵乡'&&u.townOfficial==='烏坵鄉'&&x.townOfficial==='烏坵鄉'&&['09020060001','09020060002'].includes(x.id)))","x.townOfficial===u.townOfficial")
s=s.replace('function shardGeometrySelection(registry,s){',template+'function shardGeometrySelection(registry,s){\n if(s?.historicalReferenceScope?.version===assembly2005Version)return assembly2005Plan(registry,s);',1).replace('function shardReferenceMatches(s,features){','function shardReferenceMatches(s,features){\n if(s?.historicalReferenceScope?.version===assembly2005Version)return assembly2005Matches(s,features);',1);p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text();i=s.index(' if([1996,2000]')
block=""" if(s.year===2005&&s.office==='national-assembly'&&s.ballot==='party'&&s.electionDate==='2005-05-14'){
  const proof=read('reports/research-handoffs/20261222-2005-national-assembly/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'assembly2005_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-national-assembly-2005.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){const p=proof[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.townOfficial||p[3]!==u.unitType||p[4]!==(m[u.id]??null)||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'assembly2005_scope',state:'conflict'});}
  if(s.candidates.length!==12||s.candidates.some(c=>!c.listBallot||c.officialElected!==null||c.gender!==null||c.incumbent!==null||c.id!=='2005-national-assembly:list:'+c.number||ds.lists.find(x=>String(x.number)===c.number)?.name!==c.nameOfficial))issues.push({scope:s.county,field:'assembly2005_list_identity',state:'conflict'});
  const county=s.units[0].countyOfficial,con=ds.counties.find(a=>a.county===county),v=p=>Object.fromEntries((p?.votes||[]).map(a=>[String(a.number),a.votes]));
  record(county,s.units,con,v(con));
  for(const town of [...new Set(s.units.map(u=>u.townOfficial))]){
   const p=ds.towns.find(a=>a.county===county&&a.town===town);
   record(town,s.units.filter(u=>u.townOfficial===town),p,v(p));
  }
  return {checks,issues};
 }
"""
p.write_text(s[:i]+block+s[i:]);p=root/'scripts/village-evaluation.cjs';s=p.read_text().replace("(r.year===2005&&r.office==='mayor')","(r.year===2005&&['mayor','national-assembly'].includes(r.office))");p.write_text(s)
old='20261222-early-president-v1';new='20261222-assembly05-village-v1'
for f in ['history-villages.js','history-loader.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;s=p.read_text();assert old in s;s=s.replace(old,new)
 if f=='history-villages.js':
  s=s.replace('|2005-mayor-regional','|2005-national-assembly-party\\/|2005-mayor-regional')
  s=s.replace("function ballotOptions(office=context.office){","function ballotOptions(office=context.office){if(office==='national-assembly'&&context.year===2005)return [['party','名单票（政党或联盟）']];")
  s=s.replace("ids.includes('all')?'all':'regional'","ids.includes('all')?'all':ids[0]||'regional'")
  s=s.replace("president:'台湾地区领导人',mayor:","president:'台湾地区领导人','national-assembly':'国大代表（名单票）',mayor:")
  s=s.replace("const headers=['号次','候选人／名单','性别','选举时现任','政党','得票数','得票率','全选区正式当选'];","const listOnly=loaded.d.office==='national-assembly'&&loaded.d.ballot==='party';\n const headers=listOnly?['号次','政党或联盟','得票数','得票率']:['号次','候选人／名单','性别','选举时现任','政党','得票数','得票率','全选区正式当选'];")
  s=s.replace("const values=[c.number,info.name,info.gender||'—'","const values=listOnly?[c.number,party,num(c.votes),rate]:[c.number,info.name,info.gender||'—'")
  s=s.replace("if(i===5||i===6)td.classList.add('history-number');if(i===6&&bar)","if(listOnly?[2,3].includes(i):[5,6].includes(i))td.classList.add('history-number');if(i===(listOnly?3:6)&&bar)")
  s=s.replace("['council','township'].includes(loaded?.d.office)","['council','township','national-assembly'].includes(loaded?.d.office)")
  s=s.replace("message:'本地区得票 · '+r.rows.length","partyBallotDialog:loaded.d.office==='national-assembly'&&ballot==='party',message:(loaded.d.office==='national-assembly'?'本地区名单票；300席仅全国分配。':'本地区得票')+' · '+r.rows.length")
  s=s.replace("const {units,matches,d}=loaded;","const {units,matches,d}=loaded;\n if(d.office==='national-assembly'&&d.ballot==='party'){const x=note('2005年任务型国大代表：此处按政党或联盟名单票着色及统计；全国300席仅在全国分配，不产生任何村里、乡镇或县市席次。');x.id='villageAssemblyPartyScope';host.append(x);}")
  s=s.replace("if(u.sourceId)return files.find(p=>p.id===u.sourceId)||null;","if(u.sourceId)return files.find(p=>p.id===u.sourceId)||null;")
 p.write_text(s)
p=root/'history-2022.js';s=p.read_text();s=s.replace("back,archive,townGroups}){","back,archive,townGroups,partyBallotDialog=false}){")
a=s.index(' function openByElectionResult(');b=s.index(' function openContestById(',a);t=s[a:b].replace("dialog.classList.remove('history-party-vote-dialog')","dialog.classList.toggle('history-party-vote-dialog',partyBallotDialog)").replace("[...table.tHead.rows[0].cells].forEach(cell=>cell.hidden=false);table.tHead.rows[0].cells[1].textContent='候选人'","[...table.tHead.rows[0].cells].forEach((cell,i)=>cell.hidden=partyBallotDialog&&[0,2,3,4,7,8].includes(i));table.tHead.rows[0].cells[1].textContent=partyBallotDialog?'政党或联盟':'候选人'").replace('appendDialogCandidateRow(body,row);','appendDialogCandidateRow(body,row,partyBallotDialog);')
s=s[:a]+t+s[b:];p.write_text(s)
print({k:sum(x[k] for x in summary.values()) for k in ['units','votes','stats','maps','combined','unresolved']})
