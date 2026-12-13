'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), zlib=require('node:zlib'), crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'), dir='sources/history-expansion/research/2026-nlsc-national-village-code-and-boundary-audit/', report='reports/research-handoffs/20261213-national-village-directory-810-acceptance.json';
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8')), gun=f=>zlib.gunzipSync(fs.readFileSync(path.join(root,f)));
const tally=(m,k)=>m[k]=(m[k]||0)+1;
test('2026 national CEC directory and NLSC reference crosswalk: source names, codes and map IDs',()=>{
 const src=read(dir+'sources.json'), original=new Map(), files=new Set(), tar=gun(dir+'official-cec-directory-22-counties.tar.gz');
 for(let offset=0;offset+512<=tar.length;){
  const name=tar.subarray(offset,offset+100).toString().split('\0')[0];if(!name)break;
  const size=parseInt(tar.subarray(offset+124,offset+136).toString().split('\0')[0].trim(),8);
  assert.ok(Number.isSafeInteger(size)&&size>=0&&offset+512+size<=tar.length);
  const m=name.match(/(?:^|\/)(\d{5})\.json$/);
  if(m){const cc=m[1], data=tar.subarray(offset+512,offset+512+size); assert.ok(!files.has(cc));files.add(cc);
   assert.equal(crypto.createHash('sha256').update(data).digest('hex'),src['cec/'+cc+'.json'].sha256);
   for(const d of JSON.parse(data.toString()).depts)for(const v of d.lis){const code=cc+d.deptCode+v.liCode;assert.match(code,/^\d{11}$/);assert.ok(!original.has(code));original.set(code,[cc,d.deptName,v.liName]);}}
  offset+=512+Math.ceil(size/512)*512;
 }
 assert.equal(files.size,22);assert.equal(original.size,7789);
 const map=new Map(), index=read('assets/map-villages-current.json');
 assert.equal(index.sha256,src['nlsc.zip'].sha256);
 assert.equal(index.count,7780);assert.equal(index.unnamedRecords.length,206);assert.equal(index.sourceRecords,7986);
 for(let i=1;i<=5;i++){const f='map-villages-current-'+i+'.json', raw=fs.readFileSync(path.join(root,'assets',f));assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),src['project/'+f].sha256);for(const x of JSON.parse(raw.toString())){assert.ok(!map.has(x.id));map.set(x.id,x);}}
 assert.equal(map.size,7780);
 const counts={}, seen=new Set(), matched=new Set(), matchedMaps=new Set();
 for(let i=1;i<=14;i++){const rows=JSON.parse(gun(dir+'county-crosswalk-'+String(i).padStart(2,'0')+'.json.gz').toString());
  for(const r of rows){assert.ok(!seen.has(r.id));seen.add(r.id);tally(counts,r.status);
   if(r.cec){assert.deepEqual(original.get(r.id),[r.countyCode,r.cec.town,r.cec.village]);matched.add(r.id);}
   if(r.projectReference){const g=map.get(r.id);assert.ok(g);assert.deepEqual([g.county,g.town,g.name],[r.projectReference.county,r.projectReference.town,r.projectReference.name]);matchedMaps.add(r.id);}
   if(r.status==='exact_code_reference_join'){assert.ok(r.cec&&r.nlsc?.valid&&r.projectReference);assert.equal(r.nlsc.villcode,r.id);}
   if(r.status==='cec_disabled_do_not_add'){assert.ok(r.cec.village.includes('(停用)'));assert.ok(!map.has(r.id));}
  }}
 assert.equal(seen.size,7998);assert.equal(matched.size,7789);assert.equal(matchedMaps.size,7780);
 assert.deepEqual(counts,{exact_code_reference_join:7777,unnamed_polygon_not_election_village:206,named_official_map_missing_from_online_cec_drop_down:3,cec_code_has_overlapping_official_supplement_no_automatic_fill:1,cec_disabled_do_not_add:11});
 const ex=read(dir+'exceptions.json');assert.equal(ex.labelVariants.length,23);assert.equal(ex.sanheOverlay.overlaps.length,6);assert.ok(!map.has('10013280006'));
 for(const id of ['10010050018','10010070017','10010130021','65000010055','65000010107'])assert.ok(map.has(id));
 const reg=read('assets/village-geography.json').reference.officialDirectoryEvidence, audit=read(report);
 assert.equal(reg.researchPR,810);assert.equal(reg.exactCodeReferenceJoins,7777);assert.equal(reg.electionDateBoundaryStatus,'unverified');assert.equal(reg.originalElectionSourceCodeStatus,'unchanged');assert.equal(reg.crossYearComparability,'unverified');assert.ok(Object.values(audit.productionDelta).every(x=>x===0));
});
