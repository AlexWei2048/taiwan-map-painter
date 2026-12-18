const fs=require('node:fs'), assert=require('node:assert/strict'), crypto=require('node:crypto');
const path=require('node:path');
const root=process.argv[2]||path.resolve(__dirname,'../assets/village-precincts');
const ui=process.argv[3]||path.resolve(__dirname,'../history-observation-ui.js');
const manifest=JSON.parse(fs.readFileSync(root+'/yilan-executive-intake.json','utf8'));
assert.match(manifest.baselineMain,/^[a-f0-9]{40}$/);
for(const item of manifest.files){
 const raw=fs.readFileSync(root+'/'+item.file.split('/').pop()); assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),item.sha256);
 const x=JSON.parse(raw);assert.equal(x.status,'station_archive');assert.equal(x.noNewVillageMapping,true);assert.equal(x.stations.length,item.stationRows);assert.equal(x.stations.reduce((a,s)=>a+s.votes.length,0),item.voteCells);
 for(const s of x.stations){assert.equal(s.existingVillageId,null);assert.notEqual(s.contestId,'township:10002:10002110');assert.equal(s.votes.reduce((a,v)=>a+v.votes,0),s.statistics.valid_votes);assert.equal(s.statistics.valid_votes+s.statistics.invalid_votes,s.statistics.ballots_cast);}
}
const el=(tag,txt)=>({tag,txt,children:[],append(...n){this.children.push(...n);},remove(){}});
const n=x=>x==='宜蘭縣'?'宜兰县':x;
const C={overviewBallotLabel:()=>''};
let request; const overviewJson=async path=>{request=path;return manifest};
const source=fs.readFileSync(ui,'utf8');
const start=source.indexOf('function stationArchiveDownload('),end=source.indexOf('function singleOverviewView(',start);
assert.ok(start>=0&&end>start);
const stationArchiveDownload=new Function('el','n','C','overviewJson',source.slice(start,end)+'\nreturn stationArchiveDownload;')(el,n,C,overviewJson);
(async()=>{for(const item of manifest.files){const p=el('div');stationArchiveDownload(p,{year:2026,office:item.office},{scope:'county',county:'宜兰县'},'all');assert.equal(p.children.length,1);await p.children[0].children[0].onclick();const block=p.children[0].children[1];assert.match(request,/yilan-executive-intake/);assert.equal(block.children[1].children[0].href,item.file);if(item.office==='township')assert.match(block.children[0].txt,/大同乡暂未收录/);}
for(const [year,office,scope,county] of [[2022,'mayor','county','宜兰县'],[2026,'council','county','宜兰县'],[2026,'mayor','town','宜兰县']]){const p=el('div');stationArchiveDownload(p,{year,office},{scope,county},'all');assert.equal(p.children.length,0);}
console.log('PASS: real manifest, both JSON links, 862 office-station rows, 3288 votes, Datong/no village mapping and scope guards.');
})().catch(e=>{console.error(e);process.exitCode=1});