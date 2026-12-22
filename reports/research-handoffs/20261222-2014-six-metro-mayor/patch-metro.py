from pathlib import Path
import json
src=Path(__file__).parent
v=next(x for x in json.load(open('assets/village-geography.json'))['versions'] if x['version']=='atlas-10309-six-metro-mayor-corroborated')
a=json.load(open(src/'metro-summary.json'));p=json.load(open(src/'scope-index.json'));geo=json.load(open(src/'metro-geometry-proof.json'))
cc=['63000','65000','68000','66000','67000','64000'];city=['台北市','新北市','桃园市','台中市','台南市','高雄市']
scope={}
for c,n in zip(cc,city):
 d=json.load(open('assets/village-elections/2014-mayor-regional/'+c+'.json'));held=[u['id'] for u in d['units'] if u['id'] not in d['historicalReferenceScope']['unitCodes']]
 scope[c]=dict(county=n,rows=a[c]['units'],n=a[c]['maps'],held=held,file=v['countyFiles'][c],hash=v['renderSHA256ByCounty'][c])
part='const metro2014MayorReference=Object.freeze('+json.dumps(scope,ensure_ascii=False,separators=(',',':'))+');\n'
part+='''
function checkedMetro2014MayorReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=metro2014MayorReference[s?.countyCode];
 if(!c||s.year!==2014||s.electionDate!=='2014-11-29'||s.nature!=='regular'||s.office!=='mayor'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10309-six-metro-mayor-corroborated'||a.date!=='2014-07-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!=='2014-mayor:'+s.county+':regional:'+s.county||!u.votes?.every(([id])=>id.startsWith(u.contestId+':')))return false;
  if(u.unitType==='combined')return s.countyCode==='66000'&&u.id==='66:000:00:060:9999'&&u.nameOfficial==='福恩里、協和里'&&u.sourceCode===null&&!Object.hasOwn(m,u.id);
  return u.unitType==='village'&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&u.id===s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':00:'+u.townCode.slice(-3)+':'+u.sourceCode.slice(-4)&&u.sourceCode.startsWith(u.townCode)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3));
 });
}
function metro2014MayorPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedMetro2014MayorReference(s))return pending;
 const c=metro2014MayorReference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='HASH'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function metro2014MayorMatches(s,features){
 const out=new Map();if(!checkedMetro2014MayorReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
'''.replace('HASH',v['sha256'])
q=Path('history-village-core.js');s=q.read_text().replace('const mountainChief2018Reference=',part+'\nconst mountainChief2018Reference=').replace(" if(s?.historicalReferenceScope?.version==='atlas-10711-mountain-chief-corroborated')return mountainChief2018Plan"," if(s?.historicalReferenceScope?.version==='atlas-10309-six-metro-mayor-corroborated')return metro2014MayorPlan(registry,s);\n if(s?.historicalReferenceScope?.version==='atlas-10711-mountain-chief-corroborated')return mountainChief2018Plan").replace(" if(s?.historicalReferenceScope?.version==='atlas-10711-mountain-chief-corroborated')return mountainChief2018Matches"," if(s?.historicalReferenceScope?.version==='atlas-10309-six-metro-mayor-corroborated')return metro2014MayorMatches(s,features);\n if(s?.historicalReferenceScope?.version==='atlas-10711-mountain-chief-corroborated')return mountainChief2018Matches");q.write_text(s)
q=Path('scripts/village-reconciliation.cjs');s=q.read_text().replace(' const localMayor=',' const metro2014=s.year===2014&&s.electionDate===\'2014-11-29\'&&s.office===\'mayor\'&&s.ballot===\'regional\'&&[\'63000\',\'65000\',\'68000\',\'66000\',\'67000\',\'64000\'].includes(s.countyCode);\n const localMayor=').replace("s.year===2026||island2018||s.countyCode==='10020'","s.year===2026||island2018||metro2014||s.countyCode==='10020'",1)
s=s.replace(' }else if(localMayor){',''' }else if(localMayor){
  if(metro2014){
   const proof=read('reports/research-handoffs/20261222-2014-six-metro-mayor/scope-index.json',p=>JSON.parse(fs.readFileSync(p)))[s.countyCode];
   if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'metro2014_source_scope',state:'conflict'}]};
   for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.votes.length!==s.candidates.length||new Set(u.votes.map(([id])=>id)).size!==s.candidates.length)issues.push({scope:u.id,field:'metro2014_source_scope',state:'conflict'});}
  }''');q.write_text(s)
q=Path('history-villages.js');s=q.read_text().replace("['atlas-10711-final-four-corroborated','atlas-10711-mountain-chief-corroborated']","['atlas-10711-final-four-corroborated','atlas-10711-mountain-chief-corroborated','atlas-10309-six-metro-mayor-corroborated']").replace("entry.file.startsWith('assets/village-elections/2018-')?","/^assets\\/village-elections\\/(2018-|2014-mayor-regional\\/)/.test(entry.file)?");q.write_text(s)
for q in map(Path,['index.html','map-v60.html','history-villages.js','history-loader.js','tests/yunlin-village-assets-version.test.cjs']):
 s=q.read_text().replace('20261222-2018-mountain-chief-v1','20261222-2014-six-metro-mayor-v1');q.write_text(s)
q=Path('tests/history-dated-village-map.test.cjs');s=q.read_text().replace("'2014-mayor-regional':176","'2014-mayor-regional':4398").replace('[98029,47]','[102251,47]');q.write_text(s)
q=Path('tests/history-east-coast-village-reference.test.cjs');q.write_text(q.read_text().replace('a.equal(v.length,27)','a.equal(v.length,28)'))
