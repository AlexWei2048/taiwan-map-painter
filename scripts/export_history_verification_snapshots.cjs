'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const L=require('../history-local.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const json=p=>JSON.parse(fs.readFileSync(path.join(root,p.split('?')[0]),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>json(p)});
(async()=>{
 const output=process.argv[2];if(!output)throw Error('Usage: node scripts/export_history_verification_snapshots.cjs /absolute/scratch/snapshots.json');
 const snapshots={};
 for(const year of [1994,1998,2002,2005,2006,2009,2010,2014,2018,2022])snapshots[year]=year===2022?L.reconcile2022Council(json('assets/history-2022.json'),json('assets/history-council-districts-2022.json'),norm):await L.load(year,fetcher);
 fs.writeFileSync(output,JSON.stringify(snapshots)+'\n');
 console.log('Exported effective local snapshots: '+Object.keys(snapshots).join(', '));
})().catch(e=>{console.error(e);process.exitCode=1});
