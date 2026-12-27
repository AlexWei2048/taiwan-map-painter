const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js');
const file='sources/history-expansion/research/2005-yilan-council-official/post-election-event-official-meeting-review.json',read=x=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',x),'utf8')),fetcher=async p=>{try{const x=read(p.split('?')[0]);return {ok:true,json:async()=>structuredClone(x)}}catch{return {ok:false}}};
test('2005 Yilan D8 later CEC events separate from original election results',async()=>{const s=await L.loadCycle(2006,'council',fetcher),original=JSON.stringify(s),e=read('reports/coverage-evidence-v2.json'),options=await C.prepareOptions(s,'council',{evidence:e,fetcher}),result=C.analyze(s,'council',undefined,options),q=result.counties.find(x=>x.county==='宜兰县');assert.deepEqual(q.postElectionEvents.map(x=>[x.number,x.date,x.initialElected]),[[4,'2007-12-31',true],[3,'2008-01-29',false]]);assert.equal(q.verificationReports.includes(file),true);assert.deepEqual(q.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});assert.equal(JSON.stringify(s),original);const old=options.evidence.entries.find(x=>x.county==='宜兰县'&&x.office==='council'&&x.year===2005);delete old.postElectionEventReport;delete old.postElectionEvents;const p=read(file);for(const g of [x=>x.events[0].date='2007-12-30',x=>x.originalCandidates[1].votes=7497,x=>x.originalCandidates[1].initialElected=false,x=>x.source.sha256='x',x=>x.court.directCourtJudgmentsRetrieved=true,x=>x.announcement.access='downloaded']){const z=structuredClone(p);g(z);assert.throws(()=>C.appendYilan2005PostElection(s,'council',options.evidence,z));}const next=C.appendYilan2005PostElection(s,'council',options.evidence,p);assert.throws(()=>C.appendYilan2005PostElection(s,'council',next,p));});

test('Yilan source link uses the showArchive year and never blocks later coverage detail',()=>{
 const code=fs.readFileSync(path.join(__dirname,'..','history-coverage.js'),'utf8');
 const scope=code.slice(code.indexOf('function showArchive(entry,year,county,office)'),code.indexOf('function showArchive(entry,year,county,office)')+12000);
 const loop=scope.split('\n').find(x=>x.includes('for(const file of entry.verificationReports'));
 assert.ok(loop);
 const element=(tag,val)=>({tag,val,children:[],append(...a){this.children.push(...a)}});
 const marchPath='sources/history-expansion/research/1989-legislative-march-scope-notice/raw/march-notice.pdf';assert.ok(code.includes(`const legislative1989MarchNoticePath='${marchPath}'`));
 const render=new Function('entry','year','office','detail','element','yilan2005PostElectionPath','legislative1989MarchNoticePath',loop);
 const entry={county:'宜兰县',verificationReports:[file],postElectionEvents:[{},{}]};
 const run=(q=entry,year=2006,office='council')=>{const detail=element('div');render(q,year,office,detail,element,file,marchPath);return detail.children[0].children};
 const link=run()[2];assert.equal(link.val,'中选会第375次会议原件（第2–4页）');assert.match(link.href,/9db403a2-8f94-4ae6-8c39-3d2c3439485d[.]pdf#page=2$/);assert.equal(link.rel,'noopener noreferrer');
 for(const x of [run(entry,2005),run({...entry,county:'花莲县'}),run(entry,2006,'township'),run({...entry,postElectionEvents:[{}]})])assert.equal(x.length,1);
});
