const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),E=require('../scripts/audit_data_completeness_expansion.cjs'),root=path.join(__dirname,'..');
const proofPath='sources/history-expansion/research/1989-1994-provincial-legal-quota-original-notices/evidence.json';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p.split('?')[0]),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>read(p)});
const proof=read(proofPath);
test('all exact raw notices and original page images remain fixed',()=>{for(const s of Object.values(proof.sources)){for(const f of [s.archive,s.pageImage]){const b=fs.readFileSync(path.join(root,f.path));assert.equal(b.length,f.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),f.sha256);}}});
for(const year of [1989,1994])test(year+' actual runtime all 24 original scopes and statutory application, audit no quota gap',async()=>{
 const x=await C.loadExpansionCoverage('provincial-council',year,norm,fetcher),rs=x.all.earlyStatutoryQuotaEvidence,ms=x.all.earlyStatutoryQuotaMinorityEvidence;
 assert.equal(rs.length,21);assert.equal(rs.reduce((n,r)=>n+r.womenReservedSeats,0),9);
 assert.equal(rs.filter(r=>r.originalLegalVerification.printedQuota===1).length,9);
 assert.equal(rs.filter(r=>r.originalLegalVerification.printedQuota===null&&r.originalNotice===null&&r.originalLegalVerification.legalQuota===0&&r.originalLegalVerification.legalApplicability==='regional-below-four-not-mandated').length,12);
 assert.equal(ms.length,3);assert.deepEqual(ms.map(r=>r.seats),[1,1,2]);assert.ok(ms.every(r=>r.printedQuota===null&&r.legalQuota===0&&r.legalApplicability==='separate-minority-subparagraph-not-mandated'));
 for(const key of ['reserved_seats_regional','reserved_seats_original_notice','reserved_seats_plains','reserved_seats_mountain']){const m=x.all.metrics.find(m=>m.key===key);assert.equal(m.complete,m.total)}
 assert.ok(x.counties.every(e=>{const m=e.metrics.find(m=>m.key==='reserved_seats_original_notice');return m?.complete===1&&m.total===1}));
 const audit=E.scanExpansionCoverage(x);assert.equal(audit.issues.filter(r=>r.fields.startsWith('reserved_seats')).length,0);assert.ok(audit.issues.some(r=>r.fields==='historical_boundary'));
});
for(const [label,change] of [
 ['fabricated printed zero',p=>p.years[1994].rows[1].printedQuota=0],
 ['positive dropped',p=>p.years[1994].rows[0].printedQuota=null],
 ['minority treated as regional',p=>p.years[1994].rows[21].legalApplicability='regional-below-four-not-mandated'],
 ['tampered law hash',p=>p.sources.D9404217.archive.sha256='a'.repeat(64)],
 ['swapped two identical seat districts',p=>[p.years[1994].rows[1].scopeAsPrinted,p.years[1994].rows[3].scopeAsPrinted]=[p.years[1994].rows[3].scopeAsPrinted,p.years[1994].rows[1].scopeAsPrinted]]
])test('reject '+label,async()=>{const f=async p=>({ok:true,json:async()=>{const x=read(p);if(p.split('?')[0]===proofPath)change(x);return x}});await assert.rejects(()=>C.loadExpansionCoverage('provincial-council',1994,norm,f),/省议员原公告与当届法定妇保/);});

test('only 39 actual quota task keys disappear; every other task identity and status is unchanged',async()=>{
 const M=require('node:module'),file=require.resolve('../history-coverage.js'),src=fs.readFileSync(file,'utf8'),call='   appendProvincialLegalQuotaOriginal(result,d,await readPath(provincialLegalQuotaPath),norm);\n';assert.equal(src.split(call).length,2);const inv=new M(file,module);inv.filename=file;inv.paths=module.paths;inv._compile(src.replace(call,''),file);
 const key=r=>JSON.stringify([r.year,r.office,r.level,r.county,r.district,r.id,r.fields,r.status]);let net=0;
 for(const [year,expected] of [[1989,15],[1994,24]]){
  const before=E.scanExpansionCoverage(await inv.exports.loadExpansionCoverage('provincial-council',year,norm,fetcher)).issues,after=E.scanExpansionCoverage(await C.loadExpansionCoverage('provincial-council',year,norm,fetcher)).issues;
  const old=new Set(before.map(key)),now=new Set(after.map(key));
  assert.equal(after.filter(r=>!old.has(key(r))).length,0);
  const removed=before.filter(r=>!now.has(key(r)));assert.equal(removed.length,expected);assert.ok(removed.every(r=>r.fields.startsWith('reserved_seats')));
  net+=removed.length;
 }
 assert.equal(net,39);
});
