/* Usage: node replay-nangan.cjs REPO RESEARCH_DIR ORIGINAL_1996_03_PDF. Read only. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [root,here,pdf]=process.argv.slice(2).map(p=>path.resolve(p));
const j=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const e=j(path.join(here,'evidence.json')),o=e.assembly1996.plainsLocalObservation,src=e.sources.m96;
const sha=crypto.createHash('sha256').update(fs.readFileSync(pdf)).digest('hex');
assert.equal(sha,src.sha256);
const S=require(path.join(root,'history-assembly-1996.js'));
const fetcher=async p=>({ok:true,json:async()=>j(path.join(root,p.split('?')[0]))});
(async()=>{
 const snapshot=S.workspaceSnapshot(await S.load(fetcher),x=>x);
 const match=snapshot.rows.filter(x=>x.electorate==='plains'&&x.level==='district'&&x.name===o.candidate&&Number(x.number)===o.number);
 assert.equal(match.length,1);
 const [row]=match;
 assert.equal(row.votes,23108);
 assert(!snapshot.rows.some(x=>x.electorate==='plains'&&x.level==='town'&&x.town===o.town));
 assert(!snapshot.townProfiles.some(x=>x.electorate==='plains'&&x.town===o.town));
 const entries=e.assembly1996.rows.filter(x=>x.town===o.town).map(x=>({station:String(x.station).padStart(4,'0'),votes:x.plainsNo1Printed}));
 assert.deepEqual(entries,[{station:'0001',votes:1},{station:'0002',votes:0}]);
 assert.equal(entries.reduce((n,c)=>n+c.votes,0),o.votes);
 assert(e.assembly1996.rows.filter(x=>x.town!==o.town).every(x=>x.plainsNo1Printed===null));
 console.log(JSON.stringify({schemaVersion:1,status:'table-only-candidate-not-imported',taskId:'228c56abb239535b7875f0e0',date:e.assembly1996.date,office:'national-assembly',ballot:'plains',county:o.county,town:o.town,evidence:{url:src.url,sha256:sha,pdfPage:src.pdfPage,printedPage:src.printedPage,locator:'國大代表・平地原住民・〈1〉廖國棟：南竿投票所1、2與小計；獨立於區域、總統票',tier:'contemporary-newspaper-tally-not-signed-return'},proposal:{scope:'one candidate vote cell; research archive table only',candidateId:row.candidacy_id,number:o.number,name:o.candidate,currentTownObservation:null,printedTownSubtotal:1,stationControls:entries},preserve:{nationalVotes:row.votes,otherTownVotes:null,countyVotes:null,townStatistics:null,countyStatistics:null,newSeat:null},notes:['Do not import into regional votes or create a complete multi-candidate table.','Do not compute vote share or infer geography beyond the printed township.','Formal adapter and QA must preserve per-field nulls; no generic data patch.']},null,2));
})().catch(e=>{console.error(e);process.exit(1)});
