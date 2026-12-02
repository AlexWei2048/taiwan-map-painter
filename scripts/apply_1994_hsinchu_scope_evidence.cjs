'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const p='assets/history-local-1994-council.json',proof=require('../reports/1994-hsinchu-council-scope-evidence-20261202.json');
const a=JSON.parse(fs.readFileSync(p,'utf8')),d=a.districts.filter(x=>x.county==='新竹縣');
assert.equal(d.length,8);
for(const x of proof.districts){
 const y=d.find(k=>k.number===x.number);assert.ok(y);assert.equal(y.seats,x.seats);assert.equal(y.candidates.length,x.candidates.length);
 for(let i=0;i<y.candidates.length;i++){const before=y.candidates[i],after=x.candidates[i];assert.deepEqual(before.filter((_,k)=>k!==1),after.filter((_,k)=>k!==1));assert.ok(before[1]===after[1]||proof.name_variants.some(v=>v.district===x.number&&v.ballot===before[0]&&v.retained===before[1]&&v.gazette===after[1]));}
}
for(const x of proof.changes){
 const y=d.find(k=>k.number===x.number),actual={electorate:y.electorate,scope_names:y.scope_names,scope:y.scope};
 assert.ok(JSON.stringify(actual)===JSON.stringify(x.before)||JSON.stringify(actual)===JSON.stringify(x.after),'unexpected current scope '+x.number);
 Object.assign(y,x.after,{scope_source:proof.source_url+'#page=242',scope_source_locator:proof.source_locator,scope_geometry_note:x.number>=7?'山地少数民族选民跨多个乡镇；地图为行政区范围示意，不可将选区总票分配给单一乡镇。':'区域选区含山地乡的非山地少数民族选民；地图为行政区范围示意。'});
}
if(!a.independent_source_checks.some(x=>x.report==='reports/1994-hsinchu-council-scope-evidence-20261202.json'))a.independent_source_checks.push({county:'新竹縣',election_date:proof.election_date,office:'council',status:'official_county_gazette_candidate_returns_crosscheck',source_url:proof.source_url,source_locator:proof.source_locator,source_sha256:proof.source_sha256,verified:proof.verified,name_variants:proof.name_variants,limitation:proof.limitation,report:'reports/1994-hsinchu-council-scope-evidence-20261202.json'});
fs.writeFileSync(p,JSON.stringify(a,null,2)+'\n');
const change=(p,old,next)=>{let s=fs.readFileSync(p,'utf8');if(s.includes(old)){assert.equal(s.split(old).length,2,p+' duplicate match');fs.writeFileSync(p,s.replace(old,next))}else assert.ok(s.includes(next),p+' missing match')};
change('history-local.js',"history-local-1994-council.json?v=72","history-local-1994-council.json?v=73");
change('history-local.js',"...(mixed?{scope_source:yilan1994ScopeSource,scope_geometry_note:'按乡镇范围示意；山地少数民族选民另属专门选区，不代表所有选民均属区域选区。'}:{})","...(mixed?{scope_source:yilan1994ScopeSource,scope_geometry_note:'按乡镇范围示意；山地少数民族选民另属专门选区，不代表所有选民均属区域选区。'}:item.scope_source?{scope_source:item.scope_source,scope_geometry_note:item.scope_geometry_note}:{})");
change('history-local.js','const withheld=new Set();\n  for(const a of single.districts){','const withheld=new Set(),hsinchuWithheld=new Set();\n  for(const a of single.districts){\n   if(a.county===\'新竹縣\'&&a.electorate===\'regional\'&&[7,8].includes(a.district_number)){\n    const d=legacy.filter(c=>c.county_name_official===a.county&&c.district_number===a.district_number&&c.electorate===\'mountain\');\n    const original=a.district_number===7?{town:\'尖石鄉\',votes:3202}:{town:\'五峰鄉\',votes:2808};\n    if(hsinchuWithheld.has(a.district_number)||d.length!==1||d[0].scope_names.length<=1||d[0].valid_votes!==original.votes||a.valid_votes!==original.votes||a.town_official!==original.town||a.candidates.length!==2||!d[0].scope_source)throw Error(\'1994新竹待撤回乡镇推定记录不符\');\n    const cs=shard.candidacies.filter(c=>c.contest_id===d[0].contest_id);\n    if(a.candidates.some(p=>!cs.some(c=>String(c.ballot_number)===String(p.ballot_number)&&c.candidate_name_official===p.name&&c.votes===p.votes)))throw Error(\'1994新竹撤回候选人未能对账\');\n    hsinchuWithheld.add(a.district_number);continue;\n   }');
change('history-local.js','withheld.size!==2||contests.length!==67||contests.reduce((n,c)=>n+c.rows.length,0)!==1046','withheld.size!==2||hsinchuWithheld.size!==2||contests.length!==65||contests.reduce((n,c)=>n+c.rows.length,0)!==1042');
change('history-local.js','archive.contests.length!==67','archive.contests.length!==65');
change('history-local.js','seen.size!==67||Object.values(byContest).reduce((n,c)=>n+c.rows.length,0)!==1046','seen.size!==65||Object.values(byContest).reduce((n,c)=>n+c.rows.length,0)!==1042');
change('history-loader.js',"'history-local.js':'20261202-matsu-party1'","'history-local.js':'20261202-hsinchu-scope1'");
for(const p of ['index.html','map-v60.html'])change(p,'history-loader.js?v=20261202-matsu-party1','history-loader.js?v=20261202-hsinchu-scope1');
const tp='tests/history-council-town-archive.test.cjs';
change(tp,'reconcile 67 contests and 1046 rows','reconcile 65 contests and 1042 rows');
change(tp,'assert.equal(Object.keys(by).length,67);','assert.equal(Object.keys(by).length,65);');
change(tp,'assert.equal(Object.values(by).reduce((n,c)=>n+c.rows.length,0),1046);','assert.equal(Object.values(by).reduce((n,c)=>n+c.rows.length,0),1042);\n  for(const [n,votes,scope] of [[7,3202,[\'尖石乡\',\'关西镇\',\'新埔镇\',\'横山乡\',\'芎林乡\',\'北埔乡\',\'峨眉乡\']],[8,2808,[\'五峰乡\',\'竹北市\',\'湖口乡\',\'新丰乡\',\'竹东镇\',\'宝山乡\']]]){\n   const d=shard.contests.find(c=>c.election_id===\'1994-council-counties\'&&c.county_name===\'新竹县\'&&c.district_number===n);\n   assert.equal(d.electorate,\'mountain\');assert.equal(d.valid_votes,votes);assert.deepEqual(d.scope_names,scope);assert.ok(d.scope_source);assert.equal(by[d.contest_id],undefined);\n   assert.equal(shard.candidacies.filter(c=>c.contest_id===d.contest_id).reduce((s,c)=>s+c.votes,0),votes);\n  }\n  for(const [n,scope] of [[4,[\'横山乡\',\'芎林乡\',\'尖石乡\']],[5,[\'竹东镇\',\'宝山乡\',\'五峰乡\']]]){const d=shard.contests.find(c=>c.election_id===\'1994-council-counties\'&&c.county_name===\'新竹县\'&&c.district_number===n);assert.equal(d.electorate,\'regional\');assert.deepEqual(d.scope_names,scope);assert.ok(d.scope_source)}');
console.log('Hsinchu: 61 candidate rows reconciled; 4 scope corrections; 2 electorate corrections; 4 false township rows withheld; no changed candidate votes.');
