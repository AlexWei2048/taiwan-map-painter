'use strict';
// Main Chat reviewed candidate only: dry-run by default; execute in isolated checked-out release candidate.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const configs=[
  {
    "path": "assets/history-2022.json",
    "blob": "e56da3948d967543ee781bd9d52a392ae0c8e55d",
    "array": "contests",
    "idkey": "contest_id",
    "id": "2022-council:11e471a629f871a79767",
    "field": "reserved_seats"
  },
  {
    "path": "assets/history-council-districts-2022.json",
    "blob": "967c796c668a4a8434c5bff8ff63ec1a2c8a3d2d",
    "array": "rows",
    "idkey": "id",
    "id": "2022:桃園市:plains:桃園市第13選舉區",
    "field": "womenReserved"
  }
];
function patch(raw,c){const data=JSON.parse(raw), matches=data[c.array].filter(x=>x[c.idkey]===c.id);if(matches.length!==1||matches[0].seats!==4||matches[0][c.field]!==0)throw Error("unexpected target: "+c.path);const row=matches[0], old=JSON.stringify(row), next=JSON.stringify({...row,[c.field]:1});if(raw.split(old).length!==2||old.length!==next.length||old.split("").filter((v,i)=>v!==next[i]).length!==1)throw Error("nonunique raw target: "+c.path);const out=raw.replace(old,next);row[c.field]=1;if(JSON.stringify(JSON.parse(out))!==JSON.stringify(data)||out.length!==raw.length)throw Error("unexpected mutation: "+c.path);return out;}
function run(root,write=false){const all=configs.map(c=>{const file=path.join(root,c.path),raw=fs.readFileSync(file,'utf8');return {file,raw,out:patch(raw,c)};});if(write){for(const x of all)assert.equal(fs.readFileSync(x.file,'utf8'),x.raw,'source changed during review');for(const x of all){const tmp=x.file+'.pr157-review.tmp';fs.writeFileSync(tmp,x.out,{flag:'wx'});fs.renameSync(tmp,x.file);}}return all.map(x=>({file:path.relative(root,x.file),changedCharacters:1,applied:write}));}
if(require.main===module){const args=process.argv.slice(2);if(args.some(x=>x!=='--write'))throw Error('unknown option');console.log(JSON.stringify(run(path.resolve(__dirname,'..'),args.includes('--write'))));}
module.exports={configs,patch,run};
