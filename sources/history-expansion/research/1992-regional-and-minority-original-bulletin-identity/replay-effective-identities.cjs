'use strict';
// node replay-effective-identities.cjs FORMAL_ROOT ORIGINALS_ROOT > receipt.json
const assert=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto');
const root=p.resolve(process.argv[2]),originals=p.resolve(process.argv[3]);
const source=JSON.parse(fs.readFileSync(p.join(__dirname,'evidence.json'),'utf8'));
const rp='assets/history-legislative-1992.json', pp='assets/history-legislative-candidates.js';
const raw=require(p.join(root,rp)), profiles=require(p.join(root,pp))[1992].candidates;
const conv=require(p.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'});
const digest=path=>crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');
for (const s of source.source_files) assert.equal(digest(p.join(originals,String(s.id)+'.pdf')),s.sha256);
const keys=new Map(raw.candidacies.map((c,i)=>[c.candidacy_id,[c,i]]));
let names=new Set(), n=0, females=0;const rows=[];
for (const g of source.groups) for (const [id,printedName,gender,printedOccupation] of g.rows) {
 assert.ok(!names.has(id));names.add(id);const [r,index]=keys.get(id);
 assert.equal(conv(printedName),conv(r.candidate_name));
 assert.equal(id.split(':')[2],g.electorate);
 assert.ok(id.endsWith(':'+r.ballot_number+':'+r.candidate_name));
 assert.equal(r.gender,null);
 assert.equal(r.gender??profiles[id]?.[0],gender);
 if(gender==='女')females++;
 if(printedOccupation){assert.equal(r.incumbent_at_election??profiles[id]?.[1],true);n++;}
 rows.push({id,rawPointer:'/candidacies/'+index,rawGender:r.gender,effectiveGender:gender,rawIncumbent:r.incumbent_at_election,
            effectiveIncumbent:r.incumbent_at_election??profiles[id]?.[1]??null,printedName,printedOccupation,
            sourceId:g.source_id,page:g.pdf_page,locator:g.locator});
}
assert.deepEqual([rows.length,n,females],[56,10,6]);
console.log(JSON.stringify({state:'source_only_safe_to_archive_no_value_update',pollDate:source.poll_date,
  inputs:{[rp]:digest(p.join(root,rp)),[pp]:digest(p.join(root,pp))},sourceFiles:source.source_files,
  counts:{identities:56,female:6,sameOfficePositive:10,rawGenderNull:56},rows,productionUpdates:[]},null,2));
