import json, pathlib,copy
D=pathlib.Path('combined2026-candidate')
p=json.load(open('2026-combined-geometry-proof.json')); assert all(x['sameVersionGeometrySafe'] for x in p['groups'])
G={x['id']:x for c in ['64000','67000','68000'] for x in json.load(open('combined2026-canonical/'+c+'.json'))}
for c,b in [('64000','plains'),('64000','mountain'),('67000','plains'),('67000','mountain'),('68000','mountain')]:
 a=json.load(open(c+'-'+b+'.json')); u={x['id']:x for x in a['units']}; grp=[x for x in p['groups']if x['county']==c and x['ballot']==b]
 pins={}
 for x in grp:
  ids=[v[0]for v in x['codes']]; names=x['members']; assert u[x['id']]['printedVillageLabels']==names
  pins[x['id']]=[[i,G[i]['name'],n] for i,n in zip(ids,names)]
 a['wholeGroupReference2026']={'kind':'nlsc-2026-11-26-original-combined-return','version':'nlsc-2026-11-26','date':'2026-11-26','sha256':p['sourceSha256'],'electionDayLegalBoundary':False,'unitCodes':pins}
 json.dump(a,open(D/(c+'-'+b+'.json'),'w'),ensure_ascii=False,separators=(',',':'))
s=pathlib.Path('yilan-candidate/history-village-core.js').read_text()
pos=s.index('function checkedDatedReference(s,scope)')
# definition only uses exactly reviewed quantities and full set of combined units; all checks below deny by default.
s=s[:pos]+'''const combinedReference2026Counts=Object.freeze({'64000-plains':34,'64000-mountain':40,'67000-plains':47,'67000-mountain':43,'68000-mountain':1});
function checkedCombinedReference2026(s,scope){
 const p=s?.wholeGroupReference2026,n=combinedReference2026Counts[s?.countyCode+'-'+s?.ballot];
 return !!(n&&checkedDatedReference(s,scope)&&p?.kind==='nlsc-2026-11-26-original-combined-return'&&p.version===s.scopedReference.version&&p.date===s.scopedReference.date&&p.sha256===s.scopedReference.sha256&&p.electionDayLegalBoundary===false&&p.unitCodes&&Object.keys(p.unitCodes).length===n&&s.units.filter(u=>u.unitType==='combined').length===n);
}
function originalCombinedReference2026(s,features){
 const scope=datedReferenceScope(s),out=new Map();
 if(!checkedCombinedReference2026(s,scope))return out;
 const pins=s.wholeGroupReference2026.unitCodes,byCode=new Map(),claims=new Set();
 for(const f of features){if(byCode.has(f.id))return out;byCode.set(f.id,f)}
 const singles=shardReferenceMatches(s,features);if(singles.size!==scope.units)return out;for(const f of singles.values())claims.add(f.id);
 for(const u of s.units.filter(u=>u.unitType==='combined')){
  const m=pins[u.id],names=u.printedVillageLabels;
  if(!Array.isArray(names)||names.length<2||!Array.isArray(m)||m.length!==names.length||!scope.unitPrefix.test(u.id)||u.sourceCode!==null||u.verification!=='source_and_parent_reconciled')return new Map();
  const members=[];for(let i=0;i<m.length;i++){
   const a=m[i];if(!Array.isArray(a)||a.length!==3||!scope.idPattern.test(a[0])||a[2]!==names[i]||claims.has(a[0]))return new Map();
   const f=byCode.get(a[0]);if(!f||f.canonicalSource!=='nlsc-2026-11-26-unsimplified'||f.county!==u.county||f.town!==u.town||f.name!==a[1]||typeof f.d!=='string'||!f.d.endsWith('Z')||!Array.isArray(f.box)||f.box.length!==4||!f.box.every(Number.isFinite))return new Map();
   claims.add(f.id);members.push(f);
  }
  const box=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...members.map(f=>f.box[i])));
  out.set(u.id,{id:u.id,county:u.county,town:u.town,name:u.name,box,center:members[0].center,labelAnchor:members[0].labelAnchor,memberIds:members.map(f=>f.id),d:members.map(f=>f.d).join(' '),wholeGroupOnly:true});
 }
 return out;
}
'''+s[pos:]
s=s.replace('const files=scope.canonicalCountyGeometry?', 'const files=(scope.canonicalCountyGeometry||checkedCombinedReference2026(s,scope))?')
s=s.replace('function shardCombinedReferences(s,features){\n','function shardCombinedReferences(s,features){\n if(s?.wholeGroupReference2026)return originalCombinedReference2026(s,features);\n')
(D/'history-village-core.js').write_text(s)
