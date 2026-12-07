'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),r=require('../sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json'),w=require('../sources/history-expansion/national-assembly-taipei-1996-original-review.json'),p=require('../reports/research-handoffs/20261207-assembly96-registration-285-290.json'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const make=()=>({office:'national-assembly',year:1996,all:{metrics:[],coverageNotes:[],verificationReports:[],rosterVerified:false},counties:[...new Set(r.districts.map(d=>d.county))].map(c=>({county:C.countyKey(norm(c),1996),metrics:[],coverageNotes:[],verificationReports:[],rosterVerified:false,sourceState:'conflict'}))});
test('1996 registration independently verifies 16 complete county rosters only',()=>{const out=C.appendAssembly1996RegistrationReview(make(),r,w,p,norm);assert.equal(out.counties.filter(c=>c.rosterVerified).length,16);assert.equal(out.all.rosterVerified,false);assert.equal(out.all.metrics.at(-1).complete,229);assert.ok(out.counties.every(c=>c.sourceState==='conflict'));for(const mutate of [x=>x.rows[0].name+='x',x=>x.rows[0].mirror_votes++,x=>x.rows.pop(),x=>x.winnerKeys[0].votes++]){const q=structuredClone(p);mutate(q);assert.throws(()=>C.appendAssembly1996RegistrationReview(make(),r,w,q,norm));}});

test('runtime coverage and task library agree on the sixteen accepted county roster dimensions',async()=>{
 const fs=require('node:fs/promises'),path=require('node:path'),root=path.resolve(__dirname,'..');
 const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
 const X=require('../scripts/audit_data_completeness_expansion.cjs'),B=require('../scripts/build_backfill_task_library.cjs');
 const result=await X.loadExpansionCoverage('national-assembly',1996,norm,fetcher);
 const accepted=new Set(p.counties.map(x=>C.countyKey(norm(x.county),1996)));
 assert.equal(accepted.size,16);
 const rows=result.counties.map(e=>({county:e.county,years:[{year:1996,...C.matrixEntry(result,e.county,1996,'national-assembly')}]}));
 for(const row of rows)if(accepted.has(row.county)){const c=row.years[0];assert.equal(c.rosterVerified,true);assert.equal(c.evidenceDimensions?.roster,true);for(const k of ['source','geography','boundary'])assert.notEqual(c.evidenceDimensions?.[k],true);}
 assert.notEqual(result.all.evidenceDimensions?.roster,true);
 const scan=X.scanExpansionCoverage(result),columns=['year','office','electorate','level','county','district','id','name','status','fields','source','note'];
 const audit={revision:'test',columns,issues:scan.issues.map(x=>columns.map(k=>x[k]??'')),errors:[]};
 const matrix={revision:'test',offices:{'national-assembly':{rows,all:[{year:1996,...result.all}],errors:[]}}};
 const q=B.buildTaskLibrary(audit,matrix,require('../sources/backfill-priority.json'));
 for(const county of accepted){assert.ok(!q.records.some(t=>t.county===county&&t.field==='independent_roster'),county);for(const field of ['source_verification','geography_verification','boundary_verification'])assert.ok(q.records.some(t=>t.county===county&&t.field===field),county+' '+field);}
 // Eight further county rosters now have independent source evidence.
 assert.equal(q.records.filter(t=>t.field==='independent_roster'&&t.level==='county').length,1);
 assert.ok(q.records.some(t=>t.field==='independent_roster'&&t.level==='national'));
});
