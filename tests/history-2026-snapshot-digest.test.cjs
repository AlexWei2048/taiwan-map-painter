'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{assertHistorySHA}=require('../scripts/history-2026-snapshot-digest.cjs');
test('municipal and Miaoli executive audits retain original full snapshot digest after exactly one independent Yunlin council name correction',()=>{
 const bytes=fs.readFileSync('assets/history-2026.json'),history=JSON.parse(bytes),oldSha=require('../assets/village-precincts/2026-mayor-five-city-intake.json').historySha256;
 assert.equal(oldSha,'9ac37179a387a52deccdb828dd44c2e3190c48cd731173a5cdbf83c0b844793a');assert.equal(require('../assets/village-precincts/2026-miaoli-executive-intake.json').historySha256,oldSha);
 const old=Buffer.from(bytes.toString('utf8').replace('"candidate_name_official": "呂佶娜 Aniu‧Wuhsin"','"candidate_name_official": "呂佶娜"'),'utf8');
 const hash=b=>crypto.createHash('sha256').update(b).digest('hex');assert.equal(hash(old),oldSha);assert.equal(hash(bytes),'ad8016dc4824eeefac94061d94d36f014b1c15b39cf841cef81615184a2029dc');
 assertHistorySHA(old,JSON.parse(old),oldSha);assertHistorySHA(bytes,history,oldSha);
 for(const [b,h,p] of [[Buffer.concat([bytes,Buffer.from(' ')]),history,oldSha],[Buffer.from(bytes.toString().replace('"votes": 341,','"votes": 342,')),history,oldSha],[bytes,{...history,candidacies:history.candidacies.map(c=>c.candidacy_id==='council:10009:07:001'?{...c,votes:342}:c)},oldSha],[Buffer.from(bytes.toString().replace('呂佶娜 Aniu‧Wuhsin','呂佶娜 wrong')),history,oldSha],[bytes,history,'0'.repeat(64)]])assert.throws(()=>assertHistorySHA(b,h,p));
});
