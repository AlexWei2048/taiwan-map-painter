const a=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'tw',to:'cn'});
const root=path.join(__dirname,'..'),proof='sources/history-expansion/research/1990-taoyuan-and-1992-2001-hsinchu-evidence/1990-daxi-museum-original-replay-20261227.json',raw=p=>JSON.parse(fs.readFileSync(path.join(root,p.split('?')[0]),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>raw(p)});
const scope=x=>x.counties.find(c=>c.county.includes('桃园')).centralEarlySections.find(s=>s.title==='1990龙潭、大溪首长当选旁证（非正式票表）');
test('Daxi museum source displays only as an existing partial winner lead source',async()=>{
 const x=await C.loadEarlyLocalCoverage('township',1990,norm,fetcher),s=scope(x);
 a.deepEqual(s.rows,[['龙潭乡','游日正','地方档案当选线索','否',null,null,null],['大溪镇','林熺达','地方档案当选线索','待核',null,null,null]]);
 a(s.links.some(x=>x[0]==='大溪文化资产调查原文'&&x[1]===raw(proof).source.url));
 const county=x.counties.find(c=>c.county.includes('桃园'));a(county.coverageNotes.some(n=>n.includes('印2-15页')&&n.includes('投票日现任仍待核')));
});
test('bad Daxi source, wrong identity, fabricated incumbent or absent source do not change evidence fields',async()=>{
 for(const variant of ['badHash','wrongIdentity','inventIncumbent','missing']){
 const f=async p=>{if(p.split('?')[0]===proof){let x=raw(proof);if(variant==='badHash')x.source.sha256='bad';if(variant==='wrongIdentity')x.name='他人';if(variant==='inventIncumbent')x.incumbentAtElection=false;return{ok:variant!=='missing',json:async()=>x}}return fetcher(p)};
 const s=scope(await C.loadEarlyLocalCoverage('township',1990,norm,f));a.equal(s.rows[1][3],'待核');a.equal(s.links.some(x=>x[0]==='大溪文化资产调查原文'),false);
 }
});