from pathlib import Path
import json,hashlib,shutil,gzip
src=Path(__file__).parent;out=src/'candidate';root=Path('/tmp/islnext/main')
load=lambda p:json.loads(Path(p).read_text())
def write(p,x):p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
M=load(root/'assets/village-elections/manifest.json');G=load(root/'assets/village-geography.json');d=load(out/'manifest-addition.json');pin=load(out/'registry-pins.json');v='atlas-segis-201101-2004-legislative-regional-corroborated'
assert not any(x['year']==2004 for x in M['datasets'])
for e in d['counties']:
 dest=root/e['file'];dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(out/e['file'],dest)
M['datasets'].append(d);write(root/'assets/village-elections/manifest.json',M)
prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2008-national-corroborated')
files={c:x['file'] for c,x in pin.items() if x['n']};hashes={c:pin[c]['hash'] for c in files}
combined=hashlib.sha256(''.join(hashes[c] for c in sorted(hashes)).encode()).hexdigest()
assert all(hashlib.sha256((root/f).read_bytes()).hexdigest()==hashes[c] for c,f in files.items())
version=dict(version=v,date='2011-01-01',datePrecision='month',displayDate='2011-01（2004年区域民代历史参考，投票日之后）',available=True,status='historical_reference',electionScope={'2004-12-11':{'legislative':['regional']}},countyFiles=files,sha256=combined,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hashes,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='RIS 2004-01至2008-12共13份官方历史代码名册，同一乡镇全表逐版不变；在此基础上复用经2008至2011变更记录及逐里改制对应核验的旧县市2011参考图。只显示唯一代码与原名匹配，非2004法定界。')
G['versions'].append(version);(root/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
report=root/'reports/research-handoffs/20261222-2004-legislative-regional';report.mkdir(parents=True,exist_ok=True)
for f in ['scope-index.json.gz','registry-pins.json','summary.json','held-scope.json']:shutil.copy2(out/f,report/f)
for f in ['regional-preflight.json','tv-regional-preflight.json','nccu-preflight.json','map-preflight.json','ris-pins.json','roster-pins.json']:
 shutil.copy2(src/f,report/f)
for f in ['materialize-2004.py','integrate-2004.py','preflight-regional.py','replay-tv-regional.py','map-regional.py','nccu-replay.py','fetch-ris.py','fetch-next.py']:shutil.copy2(src/f,report/f)
p=root/'history-village-core.js';s=p.read_text();a='function shardGeometrySelection(registry,s){'
patch="""const regional2004Reference=Object.freeze(%PINS%);
const regional2004Version='%VERSION%';
function checkedRegional2004(s){
 const a=s?.historicalReferenceScope,c=regional2004Reference[s?.countyCode],m=a?.unitCodes;
 if(!c||s.year!==2004||s.electionDate!=='2004-12-11'||s.office!=='legislative'||s.ballot!=='regional'||s.nature!=='regular'||s.county!==c.county||s.mapRenderable!==false||a?.version!==regional2004Version||a.date!=='2011-01-01'||s.units?.length!==c.rows||!m||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 if(s.countyCode==='10002'&&(s.coverageScope!=='yl2004_regional_five_towns_verified_partial'||s.coverage?.excludedOriginalUnits!==144))return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.sourceCode===null&&u.originalReportingKey===u.id&&(!Object.hasOwn(m,u.id)||u.unitType==='village'&&u.historicalHouseholdVillageCode===m[u.id]&&m[u.id].startsWith(u.townCode)));
}
function regional2004Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedRegional2004(s)||!Object.keys(s.historicalReferenceScope.unitCodes).length)return pending;
 const c=regional2004Reference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.available===true&&q.status==='historical_reference'&&q.exactElectionDayBoundary===false);
 if(!v||v.sha256!=='%HASH%'||v.countyFiles?.[s.countyCode]!==c.file||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function regional2004Matches(s,features){
 const out=new Map();if(!checkedRegional2004(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(u.unitType==='village'&&x&&x.id===u.historicalHouseholdVillageCode&&x.county===s.county&&x.townId===u.townCode&&x.town===u.town&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
""".replace('%PINS%',json.dumps(pin,ensure_ascii=False,separators=(',',':'))).replace('%VERSION%',v).replace('%HASH%',combined)
assert s.count(a)==1;s=s.replace(a,patch+a+"\n if(s?.historicalReferenceScope?.version===regional2004Version)return regional2004Plan(registry,s);")
s=s.replace('function shardReferenceMatches(s,features){','function shardReferenceMatches(s,features){\n if(s?.historicalReferenceScope?.version===regional2004Version)return regional2004Matches(s,features);');p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text();i=s.index(" if(s.year===2008&&s.electionDate")
block=""" if(s.year===2004&&s.office==='legislative'&&s.ballot==='regional'&&s.electionDate==='2004-12-11'){
  const proof=read('reports/research-handoffs/20261222-2004-legislative-regional/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'2004_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-legislative-2004.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){
   const p=proof[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.districtCode||p[5]!==u.contestId||p[6]!==(m[u.id]??null)||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'2004_scope',state:'conflict'});
  }
  const q=read('assets/history-legislative-turnout-2004.json',p=>JSON.parse(fs.readFileSync(p))).ballots.regional;
  const ps=arr=>Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,arr?.[i]]));
  const own=ds.rows.filter(a=>a.electorate==='regional'&&a.county===c);
  const district=a=>Number(a.district.match(/第(\\d+)选/)?.[1]||1);
  const tally=arr=>Object.fromEntries(arr.map(a=>[String(a.number),a.votes]));
  const partial=s.countyCode==='10002'&&s.coverageScope==='yl2004_regional_five_towns_verified_partial'&&s.coverage?.excludedOriginalUnits===144;
  const districts=[...new Set(s.units.map(u=>u.districtCode))];
  if(!partial){
   record(c,s.units,ps(q.county[c]),null);
   for(const d of districts){
    const rows=s.units.filter(u=>u.districtCode===d),f=own.filter(a=>a.level==='district'&&district(a)===Number(d));
    record(c+':'+d,rows,ps(q.district[c]?.[String(Number(d))]||(districts.length===1?q.county[c]:null)),tally(f));
   }
  }
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const rows=s.units.filter(u=>u.town===town),codes=[...new Set(rows.map(u=>u.districtCode))];
   record(town,rows,ps(q.town[c]?.[town]),codes.length===1?tally(own.filter(a=>a.level==='town'&&a.town===town&&district(a)===Number(codes[0]))):null);
   if(codes.length>1)for(const d of codes){
    const actual={};for(const u of rows.filter(u=>u.districtCode===d))for(const [id,n] of u.votes){const no=candidates.get(id);actual[no]=(actual[no]||0)+n}
    const exp=tally(own.filter(a=>a.level==='town'&&a.town===town&&district(a)===Number(d)));
    for(const n of new Set([...Object.keys(actual),...Object.keys(exp)])){if(actual[n]===exp[n])checks++;else issues.push({scope:town+':'+d,field:'vote:'+n,expected:exp[n],actual:actual[n],state:'conflict'});}
   }
  }
  return {checks,issues};
 }
"""
p.write_text(s[:i]+block+s[i:])
p=root/'scripts/village-evaluation.cjs';s=p.read_text().replace("r.year===2008&&['president','legislative'].includes(r.office)","[2004,2008].includes(r.year)&&['president','legislative'].includes(r.office)")
a=" const {regular,special,discovery}=catalog(read('reports/data-completeness.matrix.json'),by,recorded);"
append="""
 // The pre-2008 legislature used no separate party ballot; both indigenous ballots retain village gaps.
 for(const r of recorded.filter(r=>r.year===2004&&r.office==='legislative'&&r.ballot==='regional')){
  for(const ballot of ['plains','mountain']){
   if(recorded.some(x=>x.year===2004&&x.office==='legislative'&&x.countyCode===r.countyCode&&x.ballot===ballot))continue;
   const id='2004-legislative-'+ballot+':'+r.countyCode;
   regular.push({id,year:2004,date:'2004-12-11',office:'legislative',county:r.county,countyCode:r.countyCode,ballot,state:'missing',expectedVillages:null,status:{...all('unknown'),votes:'missing',statistics:'missing'}});
   tasks.push({id:'village:'+id,year:2004,office:'legislative',ballot,county:r.county,state:'pending',fields:['original_returns','village_statistics','election_date_roster','boundary','mapping']});
  }
  if(r.countyCode==='10002'){
   const shard=read(r.file);
   if(shard.coverageScope!=='yl2004_regional_five_towns_verified_partial'||shard.coverage?.excludedOriginalUnits!==144||shard.coverage?.remainingTowns?.length!==7)throw Error('宜兰2004部分原票表范围不符');
   r.state='partial';r.status.votes=r.status.statistics='partial_verified';
   for(const town of shard.coverage.remainingTowns)tasks.push({id:'village:'+r.id+':remaining-town:'+town,year:2004,office:'legislative',ballot:'regional',county:r.county,town,state:'pending',fields:['remaining_village_returns','remaining_village_statistics','conflict_review','boundary','mapping'],dataFile:r.file});
  }
 }
"""
assert s.count(a)==1;s=s.replace(a,a+append);p.write_text(s)
old='20261222-2008-national-v1';new='20261222-2004-legislative-v1'
for f in ['history-villages.js','history-loader.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;s=p.read_text();assert old in s;s=s.replace(old,new)
 if f=='history-villages.js':
  s=s.replace('|2008-(?:president|legislative)', '|2004-legislative-regional\\/|2008-(?:president|legislative)')
  a=' const {units,matches,d}=loaded;'
  note="""\n const yilan2004=[...(loaded.shards||[]),...(loaded.panels||[]).flatMap(p=>p.data?.shards||[])].some(s=>s.coverageScope==='yl2004_regional_five_towns_verified_partial');
 if(yilan2004){const scope=note('2004年宜兰县区域民代：仅收录5乡镇93个已核对原统计单元；其余7乡镇144个原单位有96组票数与统计不闭合，暂不纳入村里统计，也不据此计算全县结果。地图为2011-01历史参考边界，并非当届法定边界。');scope.id='villageYilan2004PartialScope';host.append(scope);}
"""
  assert s.count(a)==1;s=s.replace(a,a+note)
 p.write_text(s)
print('Integrated',d['unitCount'],len(pin),len(files),combined)
