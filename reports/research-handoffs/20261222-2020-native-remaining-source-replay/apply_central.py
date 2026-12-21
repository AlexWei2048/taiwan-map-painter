from pathlib import Path
import sys,json,collections,re
root,proofdir=map(Path,sys.argv[1:3])
read=lambda p:json.loads(p.read_text())
def put(p,text):
 t=p.with_name(p.name+'.tmp');t.write_text(text);t.replace(p)
def jsonput(p,x):put(p,json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
fields=('units','votes','statistics','checks','referenceMatches','referencePositiveValidVotes','referenceZeroValidVotes')
proof=read(proofdir/'geometry-proof.json');t=read(proofdir/'cross-check.json')
codes=['10004','10005','10007','10008','10009'];maps={}
m=root/'assets/village-elections/manifest.json';d=read(m)
tot=collections.Counter()
for b in ('plains','mountain'):
 ds=next(a for a in d['datasets'] if a['id']=='2020-legislative-'+b)
 assert len(ds['counties'])==5
 for c in codes:
  label=f'{b}-{c}';shard=read(proofdir/(label+'.json')); official=proof['counties'][label]; cross=t[label]
  assert not official['block'] and official['votes']==cross['exact'] and not cross['missing'] and not cross['extra'] and not cross['discrepancies']
  same=read(root/f'assets/village-elections/2020-legislative-party/{c}.json')
  ref=same['historicalReferenceScope']
  prev={(u['townCode'],u['originalReportingCode'],u['nameOfficial']):ref['unitCodes'][u['id']] for u in same['units'] if u['unitType']=='village' and u['id'] in ref['unitCodes']}
  matched={u['id']:prev[k] for u in shard['units'] if u['unitType']=='village' and (k:=(u['townCode'],u['originalReportingCode'],u['nameOfficial'])) in prev}
  assert len(matched)==official['referenceMatches'] and len(set(matched.values()))==len(matched)
  maps.setdefault(c,len(matched)); assert maps[c]==len(matched)
  shard['historicalReferenceScope']=dict(version=ref['version'],date=ref['date'],unitCodes=matched)
  shard['verification']['taiwanvotes']={'status':'same_cec_derivative_crosscheck','matched':cross['exact'],'missing':0,'extra':0,'conflicts':0,'url':cross['url'],'sha256':cross['sha256']}
  p=root/f'assets/village-elections/2020-legislative-{b}/{c}.json';assert not p.exists()
  jsonput(p,shard)
  kinds=collections.Counter(u['unitType'] for u in shard['units'])
  ds['counties'].append(dict(code=c,name=shard['county'],file=str(p.relative_to(root)),units=official['units'],villages=kinds['village'],combined=kinds['combined'],unresolved=kinds['unresolved'],towns=len({u['townCode'] for u in shard['units']})))
  ds['unitCount']+=official['units'];ds['candidateVoteCells']+=official['votes'];ds['parentChecks']+=official['checks']
  tot.update({k:official[k] for k in fields})
 ds['coverage'].update(includedCounties=len(ds['counties']),scope='、'.join(z['name'] for z in ds['counties'])+'；地图为 2019-11-21 历史参考，原印合报保留。')
jsonput(m,d)
p=root/'history-village-core.js';s=p.read_text()
a="function historical2020Reference(s){return s?.ballot==='regional'?central2020Reference:s?.ballot==='party'?party2020Reference:{}}"
assert s.count(a)==1
put(p,s.replace(a,"const indigenous2020Central=Object.freeze("+json.dumps(maps,separators=(',',':'))+");\nfunction historical2020Reference(s){\n if(s?.ballot==='regional')return central2020Reference;\n if(s?.ballot==='party')return party2020Reference;\n if(s?.ballot!=='plains'&&s?.ballot!=='mountain')return {};\n const count=s.ballot==='plains'?10:11,id='legislative:2020:'+s.ballot+':';\n return s.candidates?.length===count&&new Set(s.candidates.map(c=>c.id)).size===count&&s.candidates.every(c=>typeof c.id==='string'&&c.id.startsWith(id)&&c.listBallot!==true)?indigenous2020Central:{};\n}"))
p=root/'scripts/village-reconciliation.cjs';s=p.read_text()
anchor=" if(s.year===2020&&s.electionDate==='2020-01-11'&&s.office==='legislative'&&s.ballot==='party'"
assert s.count(anchor)==1
block=""" if(s.year===2020&&s.electionDate==='2020-01-11'&&s.office==='legislative'&&['plains','mountain'].includes(s.ballot)&&['10004','10005','10007','10008','10009'].includes(s.countyCode)){
  const parent=read('assets/history-legislative-2020.json',x=>JSON.parse(fs.readFileSync(x)));
  const profiles=read('assets/history-legislative-turnout-2020.json',x=>JSON.parse(fs.readFileSync(x))).ballots[s.ballot];
  const n=s.ballot==='plains'?10:11,c=s.county,byNumber=new Map(s.candidates.map(a=>[a.number,a]));
  const st=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  const towns=profiles.town[c];
  if(byNumber.size!==n||!towns||!profiles.county[c])return {checks,issues:[...issues,{scope:c,field:'cec2020_indigenous_parent',state:'conflict'}]};
  for(const u of s.units)if(!Object.hasOwn(towns,u.town)||u.districtCode!=='01'||u.votes.length!==n||u.votes.some(([id])=>!s.candidates.some(x=>x.id===id)))
   issues.push({scope:u.id,field:'cec2020_indigenous_original_scope',state:'conflict'});
  const all=parent.rows.filter(r=>r.county===c&&r.electorate===s.ballot);
  for(const [town,p] of [...Object.entries(towns),['',profiles.county[c]]]){
   const rows=all.filter(r=>town?r.level==='town'&&r.town===town:r.level==='county');
   if(rows.length!==n||new Set(rows.map(a=>a.number)).size!==n||rows.some(a=>byNumber.get(a.number)?.name!==a.name))
    issues.push({scope:town||c,field:'cec2020_indigenous_roster',state:'conflict'});
   record(town||c,town?s.units.filter(u=>u.town===town):s.units,Object.fromEntries(st.map((k,i)=>[k,p[i]])),Object.fromEntries(rows.map(a=>[a.number,a.votes])));
  }
  return {checks,issues};
 }
"""
put(p,s.replace(anchor,block+anchor))
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text();x="'2020-legislative-party':7074,";assert s.count(x)==1
put(p,s.replace(x,x+f"'2020-legislative-plains':{sum(maps.values())},'2020-legislative-mountain':{sum(maps.values())},").replace('[14405,23]',f'[{14405+2*sum(maps.values())},23]'))
old='20261222-yilan-party-complete-v1'; new='20261222-indigenous-2020-central-ref-v1'
for f in ['index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;s=p.read_text();assert old in s;put(p,s.replace(old,new))
print(dict(tot),maps)
