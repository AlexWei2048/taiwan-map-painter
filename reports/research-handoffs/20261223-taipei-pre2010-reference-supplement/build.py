import json, pathlib,hashlib,re,sys,collections,shutil
from shapely.geometry import Polygon
from shapely.ops import unary_union
root=pathlib.Path('/tmp/mapnext'); out=root/'next';out.mkdir(exist_ok=True)
def read(p):return json.loads(p.read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def gd(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def write(p,x):p=out/p;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(gd(x)+'\n')
def blob(p): b=p.read_bytes();return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
oldfile=root/'63000-2008-reference.json';fullfile=root/'63000-2012-reference.json'
old=read(oldfile);full=read(fullfile);assert len(old)==353 and len(full)==456
assert sha(fullfile.read_bytes())=='8e02d635cf95c51716da77641a3e3335009bbc61e76b31f960c212ba0301c553'
oldBy={x['id']:x for x in old};fullBy={x['id']:x for x in full}
assert all(x['d']==fullBy[x['id']]['d'] for x in old)
scope=['2002-council-regional','2002-mayor-regional','2004-legislative-regional','2005-national-assembly-party','2004-president-regional','2006-mayor-regional','2006-council-regional','2008-president-regional','2008-legislative-regional','2008-legislative-party','2008-legislative-plains','2008-legislative-mountain']
documents={k:read(root/(k+'.json')) for k in scope}
townnames={x['townCode']:x['townOfficial'] for x in documents[scope[0]]['units']}
pairs=[('萬興里','政大里'),('樟新里','樟文里'),('樟腳里','樟樹里'),('湖興里','寶湖里'),('葫洲里','南湖里'),('東新里','重陽里')]
allpairs=pairs+[('興豐里','興邦里')]
minor={'萬盛里','興豐里','內溝里','安泰里','週美里','石潭里'}
parents={x[0] for x in allpairs};children={x[1] for x in allpairs};affected=minor|parents|children
assert len(affected)==19 and not any(x['nameOfficial'] in affected for x in old)
byName={x['nameOfficial']:x for x in full};assert all(sum(q['nameOfficial']==n for q in full)==1 for n in affected)
def geom(d):
 paths=re.findall(r'M([^Z]+)Z',d);assert paths
 return unary_union([Polygon([tuple(map(float,p.split(','))) for p in s.split('L')]) for s in paths])
def number(x):return ('%.6f'%x).rstrip('0').rstrip('.') or '0'
def path(g):
 assert g.geom_type=='Polygon' and g.is_valid and not g.interiors
 return 'M'+'L'.join(','.join(number(v) for v in xy) for xy in g.exterior.coords)+'Z'
shapeadds=[]
for x in full:
 if x['id'] not in oldBy and x['nameOfficial'] not in affected:
  shapeadds.append({**x,'townOfficial':townnames[x['townId']],'countyOfficial':'臺北市'})
assert len(shapeadds)==84
unionproof=[]
for a,b in pairs:
 x,y=byName[a],byName[b];assert x['townId']==y['townId'] and a not in minor and b not in minor
 p,q=geom(x['d']),geom(y['d']);assert p.is_valid and q.is_valid and p.intersection(q).area<1e-10 and p.distance(q)<1e-10
 g=p.union(q);assert g.geom_type=='Polygon' and g.is_valid and abs(g.area-p.area-q.area)<1e-9
 d=path(g);z=geom(d);assert z.is_valid and z.symmetric_difference(g).area<1e-8
 anchor=z.representative_point();cent=z.centroid
 mid=x['id']+'-pre2010'
 feature={**x,'id':mid,'geoOriginalId':None,'sourceReportingKey':None,'d':d,'box':[round(v,6) for v in z.bounds],'center':[round(cent.x,6),round(cent.y,6)],'labelAnchor':[round(anchor.x,6),round(anchor.y,6)],'townOfficial':townnames[x['townId']],'countyOfficial':'臺北市','historicalReferenceKind':'official_2010_split_union_reference','memberIds':[x['id'],y['id']]}
 shapeadds.append(feature);unionproof.append({'id':mid,'parent':a,'child':b,'townCode':x['townId'],'memberIds':feature['memberIds'],'sourceArea':p.area+q.area,'unionArea':z.area,'symmetricDifference':z.symmetric_difference(g).area})
ext=old+shapeadds;assert len(ext)==443 and len({x['id'] for x in ext})==443
geoPath='assets/village-history/2011-01-01/63000-pre2010-reference.json';write(geoPath,ext)
geoDesc={'old':'assets/village-history/2011-01-01/63000-2008-reference.json','oldSHA256':sha(oldfile.read_bytes()),'source2012':'assets/village-history/2011-01-01/63000-2012-reference.json','source2012SHA256':sha(fullfile.read_bytes()),'extended':geoPath,'extendedSHA256':sha((out/geoPath).read_bytes()),'officialSplitTable':'https://www-ws.gov.taipei/Download.ashx?icon=..pdf&n=NjMyMzk1MDQ1MTkucGRm&u=LzAwMS9VcGxvYWQvMjk3L3JlbGZpbGUvMTAxNjIvNDA0NDE4NS82MzIzOTUwNDUxOS5wZGY%3D','officialSplitTableSHA256':sha((root/'taipei2010-official-splits.pdf').read_bytes()),'officialNotice':'https://ca.gov.taipei/News_Content.aspx?n=080D7D061A30C74B&s=66AAFA05CFDC4560&sms=72544237BBE4C5F6','date':'2011-01-01','exactElectionDayBoundary':False}
assert geoDesc['officialSplitTableSHA256']=='06239a30a97aeb52168ce6220a2467f79e2dece60f3b1fe0100d335f12af629b'
names={f['townId']+'|'+f['nameOfficial']:[f['id'],f['nameOfficial'],f['townId']] for f in ext}
roster=sorted([x['townId']+'|'+x['nameOfficial'] for x in full if x['nameOfficial'] not in children]);assert len(roster)==449
proof={'geometry':geoDesc,'unionProof':unionproof,'heldMinorAdjustmentNames':sorted(minor),'heldSplitParent':'興豐里','heldAliases':['富臺里','糖部里','恒安里'],'expectedPre2010Roster':roster,'datasets':{}}
pins={};total=0;positive=0;gray=0
for key,d in documents.items():
 u=d['units'];oldCodes=d['historicalReferenceScope']['unitCodes'];actual={q['townCode']+'|'+q['nameOfficial'] for q in u};expected=set(roster)
 missingTown={'2006-mayor-regional':'63000070'}.get(key)
 if missingTown:expected={v for v in expected if not v.startswith(missingTown+'|')}
 for alias,canonical in [('63000020|富臺里','63000020|富台里'),('63000070|糖部里','63000070|糖廍里'),('63000040|恒安里','63000040|恆安里')]:
  if alias in actual:expected.remove(canonical);expected.add(alias)
 assert actual==expected and len(actual)==len(u) and all(x['unitType']=='village' for x in u)
 additions={};held=[]
 for x in u:
  k=x['townCode']+'|'+x['nameOfficial'];f=names.get(k)
  if x['id'] in oldCodes:
   assert f and oldCodes[x['id']]==f[0];continue
  if not f:held.append({'id':x['id'],'nameOfficial':x['nameOfficial'],'townCode':x['townCode']});continue
  additions[x['id']]=f[0]
  if x['statistics']['valid_votes']>0:positive+=1
  else:gray+=1
 assert len(set(additions.values()))==len(additions) and not set(additions.values())&set(oldCodes.values())
 p={'units':len(u),'old':len(oldCodes),'mapCount':len(additions),'date':d['electionDate'],'scope':d.get('coverageScope'),'oldVersion':d['historicalReferenceScope']['version'],'aliasKeys':sorted(x for x in actual if x.endswith('|糖部里') or x.endswith('|富臺里') or x.endswith('|恒安里')),'missingTown':missingTown}
 pins[key]=p;proof['datasets'][key]={**p,'sourceBlob':blob(root/(key+'.json')),'unitsSHA256':sha(gd(u).encode()),'candidatesSHA256':sha(gd(d['candidates']).encode()),'links':additions,'held':held}
 d['taipeiPre2010ReferenceSupplement']={'version':'taipei-201101-pre2010-official-splits-v1','date':'2011-01-01','unitCodes':additions,'sourceScope':'2002年9月后、2010年7月前名册；依官方第6期调整表，未影响里及6处单纯拆分整里并集；另6个微调里及未裁定异名留灰；历史参考非当届法定界。'}
 write('assets/village-elections/'+key+'/63000.json',d);total+=len(additions)
 print(key,p,'held',len(held),[x['nameOfficial'] for x in held])
proof['totalNewReference']=total;proof['positive']=positive;proof['gray']=gray
print('total',total,positive,gray,'geom',geoDesc)
write('reports/research-handoffs/20261223-taipei-pre2010-reference-supplement/proof.json',proof)
write('reports/research-handoffs/20261223-taipei-pre2010-reference-supplement/source-table.sha256.json',{'sha256':geoDesc['officialSplitTableSHA256'],'url':geoDesc['officialSplitTable']})
# use existing registry and guard every original metadata field
reg=read(root/'base/assets/village-geography.json');reg['taipeiPre2010ReferenceSupplement']=geoDesc
write('assets/village-geography.json',reg)
# preserve full current runtime and install explicit scope-specific wrapper
s=(root/'base/history-village-core.js').read_text()
code='''// 2002-2010 Taipei roster: City Civil Affairs Bureau 2010-06-25 official table.
const taipeiPre2010Descriptor=Object.freeze(__DESC__),taipeiPre2010Pins=Object.freeze(__PINS__),taipeiPre2010Names=Object.freeze(__NAMES__),taipeiPre2010Roster=Object.freeze(__ROSTER__);
function checkedTaipeiPre2010Supplement(s){
 const p=taipeiPre2010Pins[[s?.year,s?.office,s?.ballot].join('-')],a=s?.taipeiPre2010ReferenceSupplement,links=a?.unitCodes,prior=s?.historicalReferenceScope;
 if(!p||s.countyCode!=='63000'||s.county!=='台北市'||s.nature!=='regular'||s.electionDate!==p.date||(s.coverageScope??null)!==p.scope||s.mapRenderable!==false||prior?.version!==p.oldVersion||s.units.length!==p.units||new Set(s.units.map(u=>u.id)).size!==p.units||a?.version!=='taipei-201101-pre2010-official-splits-v1'||a.date!=='2011-01-01'||!links||Object.keys(links).length!==p.mapCount||Object.keys(prior.unitCodes||{}).length!==p.old)return null;
 const want=new Set(taipeiPre2010Roster.filter(k=>!p.missingTown||!k.startsWith(p.missingTown+'|')));for(const k of p.aliasKeys){want.delete(k.replace('糖部里','糖廍里').replace('富臺里','富台里').replace('恒安里','恆安里'));want.add(k)}
 const seen=new Set(),expected=new Map(),used=new Set(Object.values(prior.unitCodes||{}));
 for(const u of s.units){const key=u.townCode+'|'+u.nameOfficial;if(!want.has(key)||seen.has(key)||u.unitType!=='village'||u.county!==s.county||u.countyCode!==s.countyCode)return null;seen.add(key);
  const item=taipeiPre2010Names[key];if(!item||Object.hasOwn(prior.unitCodes||{},u.id))continue;
  if(links[u.id]!==item[0]||used.has(item[0]))return null;expected.set(u.id,item);used.add(item[0]);}
 if(seen.size!==want.size||expected.size!==p.mapCount||Object.keys(links).some(id=>!expected.has(id)))return null;return expected;
}
function taipeiPre2010SupplementPlan(registry,s,plan){
 const match=checkedTaipeiPre2010Supplement(s),d=registry.taipeiPre2010ReferenceSupplement;
 if(!match||!d||Object.keys(taipeiPre2010Descriptor).some(k=>d[k]!==taipeiPre2010Descriptor[k])||plan.status!=='historical_reference'||plan.date!=='2011-01-01'||plan.exactElectionDayBoundary!==false||plan.files.length!==1||plan.files[0]!==d.old||plan.sha256!==d.oldSHA256)return plan;
 return {...plan,files:[d.extended],sha256:d.extendedSHA256,displayDate:plan.displayDate+'·台北经核历史参考',taipeiPre2010ReferenceSupplement:true};
}
function taipeiPre2010SupplementMatches(s,features,old){
 const match=checkedTaipeiPre2010Supplement(s);if(!match)return old;const by=new Map();for(const f of features)by.set(f.id,by.has(f.id)?null:f);
 const used=new Set([...old.values()].map(f=>f.id)),next=new Map();for(const [id,item] of match){const f=by.get(item[0]);if(!f||!f.d||f.county!==s.county||f.townId!==item[2]||f.nameOfficial!==item[1]||old.has(id)||used.has(f.id))return old;next.set(id,f);used.add(f.id);}
 return new Map([...old,...next]);
}
'''
code=code.replace('__DESC__',gd(geoDesc)).replace('__PINS__',gd(pins)).replace('__NAMES__',gd(names)).replace('__ROSTER__',gd(roster))
orig='function shardGeometrySelection(registry,s){\n const plan=penghuHistoricalSupplementPlan(registry,s,shardGeometrySelectionBase(registry,s)),'
assert orig in s
s=s.replace(orig,code+'function shardGeometrySelection(registry,s){\n const plan=taipeiPre2010SupplementPlan(registry,s,penghuHistoricalSupplementPlan(registry,s,shardGeometrySelectionBase(registry,s))),',1)
orig='function shardReferenceMatches(s,features){return penghuHistoricalSupplementMatches(s,features,shardReferenceMatchesBase(s,features));}'
assert orig in s
s=s.replace(orig,'function shardReferenceMatches(s,features){return taipeiPre2010SupplementMatches(s,features,penghuHistoricalSupplementMatches(s,features,shardReferenceMatchesBase(s,features)));}',1)
old='"63000":{"county":"台北市","rows":412,"n":93';new=old.replace('412','449');assert old in s;s=s.replace(old,new,1);(out/'history-village-core.js').write_text(s)
