import json,hashlib,re,ast
from pathlib import Path as P
root=P('candidate');path='reports/research-handoffs/20261223-penghu-huxi-magong-reference-supplement/proof.json';proof=json.load(open(root/path));R=json.load(open(root/'assets/village-geography.json'))
geom=proof['geometry'];desc={k:geom[k]for k in ['date','old','oldSHA256','source2012','source2012SHA256','extended','extendedSHA256','exactElectionDayBoundary']}
R['penghuHistoricReferenceSupplement']=desc
dump=lambda p,x:p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
dump(root/'assets/village-geography.json',R)
spec={k:{n:v[n]for n in ['electionDate','version','scope','units','mapCount','eligible']}for k,v in proof['datasets'].items()}
geo=json.load(open(root/geom['extended']));m={x['nameOfficial']:[x['id'],x['nameOfficial'],x['townId']]for x in geo if x['townId']=='10016010'};h={x['nameOfficial'].replace('菓葉村','果葉村'):[x['id'],x['nameOfficial'],x['townId']]for x in geo if x['townId']=='10016020'}
assert len(h)==22 and len(m)==30
for ds,x in proof['datasets'].items():
 s=json.load(open(root/'assets/village-elections'/ds/'10016.json'));x['unitsSHA256']=hashlib.sha256(json.dumps(s['units'],ensure_ascii=False,separators=(',',':')).encode()).hexdigest();x['candidatesSHA256']=hashlib.sha256(json.dumps(s['candidates'],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
dump(root/path,proof)
js=f"""// Reviewed 2011 Penghu supplemental shapes. No 2010 merger-affected village is colorable.
const penghuHistoricalSupplementPins=Object.freeze({json.dumps(spec,ensure_ascii=False,separators=(',',':'))});
const penghuHistoricalSupplementGeometry=Object.freeze({json.dumps(desc,ensure_ascii=False,separators=(',',':'))});
const penghuHistoricalSupplementNames=Object.freeze({json.dumps({'湖西乡':h,'马公市':m},ensure_ascii=False,separators=(',',':'))});
function checkedPenghuHistoricalSupplement(s){{
 const p=penghuHistoricalSupplementPins[[s?.year,s?.office,s?.ballot].join('-')],a=s?.penghuHistoricReferenceSupplement,links=a?.unitCodes,old=s?.historicalReferenceScope;
 if(!p||s.countyCode!=='10016'||s.county!=='澎湖县'||s.nature!=='regular'||s.electionDate!==p.electionDate||(s.coverageScope??null)!==p.scope||s.mapRenderable!==false||old?.version!==p.version||s.units.length!==p.units||new Set(s.units.map(u=>u.id)).size!==p.units||a?.version!=='penghu-201101-huxi-magong-reviewed-v1'||a.date!=='2011-01-01'||!links||Object.keys(links).length!==p.mapCount||new Set(Object.values(links)).size!==p.mapCount)return null;
 const expected=new Map(),held=new Set(['新復里','復興里','長安里','時裡里','嵵裡里']);
 for(const [town,n] of Object.entries(p.eligible)){{
  const rows=s.units.filter(u=>u.town===town),names=penghuHistoricalSupplementNames[town],isMagong=town==='马公市';
  const normalize=x=>x.replace('菓葉村','果葉村').replace('嵵裡里','時裡里');
  const roster=new Set(rows.map(u=>normalize(u.nameOfficial))),want=new Set(Object.keys(names));
  if(isMagong)for(const x of ['新復里','復興里','長安里','時裡里'])want.add(x);
  if(rows.length!==want.size||roster.size!==want.size||[...want].some(x=>!roster.has(x))||rows.some(u=>u.unitType!=='village'||u.county!==s.county||u.townOfficial!==(isMagong?'馬公市':'湖西鄉')))return null;
  let count=0;for(const u of rows){{
   const item=names[normalize(u.nameOfficial)];if(!item||Object.hasOwn(old.unitCodes||{{}},u.id)||isMagong&&held.has(u.nameOfficial))continue;
   if(String(u.townCode).replace(/^source:/,'')!==item[2]||links[u.id]!==item[0])return null;expected.set(u.id,item);count++;
  }}
  if(count!==n)return null;
 }}
 if(expected.size!==p.mapCount||Object.keys(links).some(id=>!expected.has(id))||Object.values(old.unitCodes||{{}}).some(id=>Object.values(links).includes(id)))return null;
 return expected;
}}
function penghuHistoricalSupplementPlan(registry,s,plan){{
 const match=checkedPenghuHistoricalSupplement(s),d=registry.penghuHistoricReferenceSupplement;
 if(!match||!d||Object.keys(penghuHistoricalSupplementGeometry).some(k=>d[k]!==penghuHistoricalSupplementGeometry[k])||plan.status!=='historical_reference'||plan.date!=='2011-01-01'||plan.exactElectionDayBoundary!==false||plan.files.length!==1||plan.files[0]!==d.old||plan.sha256!==d.oldSHA256)return plan;
 return {{...plan,files:[d.extended],sha256:d.extendedSHA256,displayDate:plan.displayDate+'·澎湖经核名册参考',penghuHistoricReferenceSupplement:true}};
}}
function penghuHistoricalSupplementMatches(s,features,old){{
 const match=checkedPenghuHistoricalSupplement(s);if(!match)return old;
 const by=new Map();for(const f of features)by.set(f.id,by.has(f.id)?null:f);
 const used=new Set([...old.values()].map(f=>f.id)),next=new Map();
 for(const [id,item]of match){{
  const f=by.get(item[0]);if(!f||!f.d||f.county!==s.county||f.townId!==item[2]||f.nameOfficial!==item[1]||old.has(id)||used.has(f.id))return old;
  next.set(id,f);used.add(f.id);
 }}
 return new Map([...old,...next]);
}}
"""
p=root/'history-village-core.js';s=p.read_text();a='function shardGeometrySelection(registry,s){\n const plan=shardGeometrySelectionBase(registry,s),b=checkedMatsuUnion(s),d=registry.lienchiang2011WholeGroupUnion;';b='function shardGeometrySelection(registry,s){\n const plan=penghuHistoricalSupplementPlan(registry,s,shardGeometrySelectionBase(registry,s)),b=checkedMatsuUnion(s),d=registry.lienchiang2011WholeGroupUnion;'
assert a in s;s=s.replace(a,js+'\n'+b,1);assert 'function shardReferenceMatches(s,features){' in s;s=s.replace('function shardReferenceMatches(s,features){','function shardReferenceMatches(s,features){return penghuHistoricalSupplementMatches(s,features,shardReferenceMatchesBase(s,features));}\nfunction shardReferenceMatchesBase(s,features){',1);p.write_text(s)
p=root/'history-villages.js';s=p.read_text();anchor=" if(loaded.shards?.some(s=>(s.coverageScope==='president2004_initial_three_source_towns'"
# Place precise public note next to boundary data, independent of other scopes.
idx=s.index(' if(loaded.shards?.some(s=>')
s=s[:idx]+" if(loaded.shards?.some(s=>s.penghuHistoricReferenceSupplement)){const x=note('澎湖2011历史参考：湖西22村经完整名册及果葉／菓葉官方异写核对；马公仅接可对应的30里。2010年新復并入復興、長安，相关3里及時裡异形仍不着色；非当届法定边界，未拆票。');x.id='villagePenghuHistoricReferenceSupplement';host.append(x)}\n"+s[idx:];p.write_text(s)
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text();s=s.replace("const p=id.split(':');if(s.year===1991)","const p=id.split(':');if(s.penghuHistoricReferenceSupplement?.unitCodes?.[id]){const u=s.units.find(u=>u.id===id);assert.equal(x.id,s.penghuHistoricReferenceSupplement.unitCodes[id]);assert.equal(x.townId,u.townCode.replace(/^source:/,''));assert.ok(x.nameOfficial===u.nameOfficial||u.nameOfficial==='果葉村'&&x.nameOfficial==='菓葉村');}else if(s.year===1991)")
m=re.search(r"assert.deepEqual\(stats,(\{[^\n]+\})\);",s);assert m
v=ast.literal_eval(m.group(1));assert '2004-president-regional' in v
for k,x in proof['datasets'].items():v[k]+=x['mapCount']
s=s[:m.start(1)]+repr(v).replace(' ','')+s[m.end(1):];s=s.replace('[315877,277]','[317067,277]');p.write_text(s)
p=root/'tests/history-president2004-initial-villages.test.cjs';s=p.read_text().replace("assert.equal(m.size,Object.keys(s.historicalReferenceScope.unitCodes).length);","assert.equal(m.size,Object.keys(s.historicalReferenceScope.unitCodes).length+Object.keys(s.penghuHistoricReferenceSupplement?.unitCodes||{}).length);").replace('[6890,13780,27560,2973,6,36468]','[6890,13780,27560,3003,6,36468]');p.write_text(s)
