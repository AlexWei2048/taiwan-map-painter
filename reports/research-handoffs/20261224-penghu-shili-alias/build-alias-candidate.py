import json,hashlib,re
from pathlib import Path as P
root=P('candidate')
dump=lambda p,x:p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
j=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
f=json.load(open('alias-feature.json')); oldfile='assets/village-history/2011-01-01/10016-huxi-magong-corroborated-reference.json'; newfile='assets/village-history/2011-01-01/10016-magong-shili-corroborated-reference.json'
rows=json.load(open(root/oldfile));assert len(rows)==93 and all(x['id']!=f['id'] for x in rows)
dump(root/newfile,rows+[f])
desc={'old':oldfile,'oldSHA256':sha(root/oldfile),'file':newfile,'sha256':sha(root/newfile),'date':'2011-01-01','exactElectionDayBoundary':False,'source':'https://github.com/Kaz9487/tw-election-atlas/blob/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/10016.json','sourceSHA256':sha(P('raw10016.json')),'officialAliasSources':['https://www.penghu.gov.tw/uploaddowndoc?file=unit02%2F202009041715070.pdf&filedisplay=%E6%BE%8E%E6%B9%96%E7%B8%A3%E5%9C%B0%E5%90%8D%E8%AD%AF%E5%AF%AB.pdf&flag=pdf','https://www.penghu.gov.tw/PoliceMagong/home.jsp?id=10142','https://www.mkcity.gov.tw/ch/home.jsp?id=150']}
pins={}; data={}
for p in sorted(P('shards').glob('*.json')):
 s=json.load(open(p)); u=[u for u in s['units'] if u['townOfficial']=='馬公市' and u['nameOfficial'] in ['時裡里','嵵裡里']]
 if not u:assert p.stem=='2002-council-regional';continue
 assert len(u)==1
 u=u[0];stat=u['statistics'];assert u['unitType']=='village' and u['townCode'].replace('source:','')=='10016010' and sum(v[1] for v in u['votes'])==stat['valid_votes'] and stat['valid_votes']+stat['invalid_votes']==stat['ballots_cast']<=stat['registered_voters']
 assert u['id'] not in s['historicalReferenceScope']['unitCodes'] and u['id'] not in s['penghuHistoricReferenceSupplement']['unitCodes']
 pins[p.stem]={'id':u['id'],'name':u['nameOfficial'],'townCode':u['townCode'],'votes':u['votes'],'statistics':stat,'oldCount':len(s['historicalReferenceScope']['unitCodes'])+len(s['penghuHistoricReferenceSupplement']['unitCodes'])}
 field={'version':'penghu-201101-shili-alias-v1','date':'2011-01-01','unitId':u['id'],'mapId':'10016010031','sourceName':'?裡里','officialAlias':u['nameOfficial']}
 s['penghuShiliReferenceSupplement']=field
 dd=root/'assets/village-elections'/p.stem/'10016.json';dd.parent.mkdir(parents=True,exist_ok=True);dump(dd,s)
 data[p.stem]={'sourceBlobSHA256':sha(p),'originalUnit':u,'oldCount':pins[p.stem]['oldCount'],'mapId':f['id']}
assert len(pins)==25 and sum(len(x['votes']) for x in pins.values())==143
reg=root/'assets/village-geography.json';R=json.load(open(reg));R['penghuShiliReferenceSupplement']=desc;dump(reg,R)
js=f'''
// Restored one original 2011 shape with corrupt source label ?裡里. County placename
// table gives 時裡里; police and household records attest 嵵裡里. No merger polygon is changed.
const penghuShiliDescriptor=Object.freeze({j(desc)}),penghuShiliPins=Object.freeze({j(pins)}),penghuShiliShape=Object.freeze({j(f)});
function checkedPenghuShili(s){{
 const a=s?.penghuShiliReferenceSupplement,p=penghuShiliPins[[s?.year,s?.office,s?.ballot].join('-')];
 if(!a||!p||!checkedPenghuHistoricalSupplement(s)||a.version!=='penghu-201101-shili-alias-v1'||a.date!=='2011-01-01'||a.unitId!==p.id||a.mapId!=='10016010031'||a.sourceName!=='?裡里'||a.officialAlias!==p.name)return null;
 const u=s.units.filter(u=>u.townOfficial==='馬公市'&&['時裡里','嵵裡里'].includes(u.nameOfficial));
 if(u.length!==1||u[0].id!==p.id||u[0].nameOfficial!==p.name||u[0].townCode!==p.townCode||u[0].unitType!=='village'||JSON.stringify(u[0].votes)!==JSON.stringify(p.votes)||JSON.stringify(u[0].statistics)!==JSON.stringify(p.statistics))return null;
 if(Object.values(s.historicalReferenceScope.unitCodes||{{}}).includes(a.mapId)||Object.values(s.penghuHistoricReferenceSupplement.unitCodes||{{}}).includes(a.mapId)||Object.hasOwn(s.historicalReferenceScope.unitCodes||{{}},p.id)||Object.hasOwn(s.penghuHistoricReferenceSupplement.unitCodes||{{}},p.id))return null;
 return p;
}}
function penghuShiliPlan(registry,s,plan){{
 const p=checkedPenghuShili(s),d=registry.penghuShiliReferenceSupplement;
 if(!p||!d||Object.keys(penghuShiliDescriptor).some(k=>JSON.stringify(d[k])!==JSON.stringify(penghuShiliDescriptor[k]))||!plan.penghuHistoricReferenceSupplement||plan.exactElectionDayBoundary!==false||plan.files.length!==1||plan.files[0]!==d.old||plan.sha256!==d.oldSHA256)return plan;
 return {{...plan,files:[d.file],sha256:d.sha256,penghuShiliReferenceSupplement:true,displayDate:plan.displayDate+'·時裡／嵵裡原图参考'}};
}}
function penghuShiliMatches(s,features,old){{
 const p=checkedPenghuShili(s);if(!p||old.size!==p.oldCount||old.has(p.id)||[...old.values()].some(f=>f.id==='10016010031'))return old;
 const f=features.filter(f=>f.id==='10016010031');if(f.length!==1||Object.keys(penghuShiliShape).some(k=>JSON.stringify(f[0][k])!==JSON.stringify(penghuShiliShape[k])))return old;
 return new Map([...old,[p.id,f[0]]]);
}}
'''
p=root/'history-village-core.js';s=p.read_text()
anchor='// 2002-2010 Taipei roster:'
assert s.count(anchor)==1;s=s.replace(anchor,js+'\n'+anchor)
a='penghuHistoricalSupplementPlan(registry,s,shardGeometrySelectionBase(registry,s))';assert s.count(a)==1;s=s.replace(a,'penghuShiliPlan(registry,s,'+a+')')
a='penghuHistoricalSupplementMatches(s,features,shardReferenceMatchesBase(s,features))';assert s.count(a)==1;s=s.replace(a,'penghuShiliMatches(s,features,'+a+')')
p.write_text(s)
p=root/'history-villages.js';s=p.read_text();a='马公仅接可对应的30里。2010年新復并入復興、長安，相关3里及時裡异形仍不着色';assert a in s;s=s.replace(a,'马公已核实時裡／嵵裡同一原图；有完整原票的适用届次接入该里。2010年新復并入復興、長安，相关3里仍不着色')
p.write_text(s)
prf={'schemaVersion':1,'status':'candidate_not_admitted','base':'d02cd35344596880d8c691c69000fa1d3c9604ab','geometry':desc,'sourceRawProperties':{'id':'10016010031','name':'?裡里','town':'10016010','county':'10016'},'verification':'2011 atlas original same projection; 3 neighbor geometries exact IoU 1; valid 2.7276498142484593 area; zero overlap; shared boundaries 10016010030 and 10016010032. Official 2020 county name translation indexed as 時裡里; official police history 嵵裡里; 2015 same code source label corrupted with original 2016 result corroboration. 1992 original newspaper station 40 same votes 824/6/1. No post-2010 merger polygon used. 2002 council omitted because no Magong vote rows. 23 positive and 2 genuine zero-electorate references. Not election-day legal geometry.','source2015SHA256':sha(P('2015-reference.json')),'datasets':data,'referenceCount':25,'existingVoteCells':143,'existingStatistics':100,'newVoteCells':0,'newStatistics':0}
report=root/'reports/research-handoffs/20261224-penghu-shili-alias';report.mkdir(parents=True,exist_ok=True);dump(report/'proof.json',prf)
