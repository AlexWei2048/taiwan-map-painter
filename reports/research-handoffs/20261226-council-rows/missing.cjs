const fs=require('fs'),src=fs.readFileSync('history-villages.js','utf8');
const source=s=>new Function('loaded',src.slice(src.indexOf('function sourceInfo(u)'),src.indexOf('function sourceFor(u)'))+';return sourceInfo')({shards:[s]});
const out={};
for(const d of require(process.cwd()+'/assets/village-elections/manifest.json').datasets.filter(d=>d.year===2026&&d.office==='council'&&['plains','mountain'].includes(d.ballot))){
 for(const e of d.counties){
 const s=JSON.parse(fs.readFileSync(e.file)),fn=source(s);
 const ids=s.units.filter(u=>!fn(u)?.url).map(u=>u.id);if(ids.length)out[e.file]=ids;
 }}
console.log(JSON.stringify(out));
