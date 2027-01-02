const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dataBase=process.env.HSINCHU_NAME_DATA||path.resolve(__dirname,'..'),codeBase=process.env.HSINCHU_NAME_CODE||dataBase;
const read=(p,base=codeBase)=>fs.readFileSync(path.join(base,p),'utf8'),json=p=>JSON.parse(read(p,dataBase));
const C=require(path.join(codeBase,'candidate-name-normalization.js')),scope={year:2026,office:'council',ballot:'mountain',countyCode:'10018'};
const snapshot=json('assets/history-2026.json'),winners=json('assets/history-2026-winner-notices.json'),shard=json('assets/village-elections/2026-council-mountain/10018.json'),target='council:10018:07:001';
const c=shard.candidates.find(c=>c.id===target);
test('all original official pins support exact identity and source raw unchanged',()=>{
 const p=snapshot.candidacies.find(c=>c.candidate_id===target),w=winners.winnerNotices.find(n=>n.office==='council'&&n.county==='新竹市').winners.find(c=>c.candidateId===target);
 A.deepEqual([p.candidate_name,p.candidate_name_official,p.votes,w.name,w.votes,w.page],['林夏升','林夏陞',423,'林夏陞',423,33]);A.equal(c.name,'林夏升');
 A.equal(C.scopedHsinchu2026Name(scope,c),'林夏陞');for(const s of [{year:2022},{ballot:'plains'},{office:'mayor'},{countyCode:'10004'}])A.equal(C.scopedHsinchu2026Name({...scope,...s},c),'林夏升');
 for(const o of [{id:'council:10018:07:002'},{number:'2'},{party:'无党籍'},{contestId:'council:10018:06'},{nameOriginal:'林夏升'}])A.equal(C.scopedHsinchu2026Name(scope,{...c,...o}),'林夏升');
 A.equal(C.correct('林夏升'),'林夏升');A.equal(C.correct('升陞'),'升陞');
});
test('actual village runtime adapter changes exactly one display clone; untouched raw votes, stats, other candidates',()=>{
 const state={CandidateNameNormalization:C};vm.createContext(state);vm.runInContext(read('history-villages.js'),state);const fn=state.HistoryVillages.scopedVillageCandidateName;
 const raw=JSON.stringify(shard),res=shard.candidates.map(c=>fn(shard,c));A.equal(res.filter((r,i)=>r!==shard.candidates[i]).length,1);A.deepEqual(JSON.parse(JSON.stringify(res.find(r=>r.id===target))),{...c,name:'林夏陞'});A.equal(JSON.stringify(shard),raw);
 for(const s of [{year:2022},{ballot:'plains'},{countyCode:'10004'},{office:'mayor'}])A.equal(fn({...shard,...s},c),c);
 A.match(read('history-villages.js'),/s\.candidates\.map\(c=>\[c\.id,scopedVillageCandidateName\(s,c\)\]\)/);
});
test('actual main history addRows source normalizes only exact four candidate rows; old-year and other IDs remain untouched',()=>{
 const s=read('history-2022.js'),a=s.indexOf(' const electionKey='),z=s.indexOf(' async function snapshot()',a);A.ok(a>=0&&z>a);const body=s.slice(a,z);
 const ctx={window:{CandidateNameNormalization:C},norm:x=>String(x??''),normCandidate:x=>String(x??'').replaceAll('陞','升'),normalizeParty:x=>x,HistoryCore:{identity:x=>x,historicalVote:x=>x},db:{mayor:[],council:[],township:[],legislative:[]}};vm.createContext(ctx);vm.runInContext(body+'\nthis.add=addRows;',ctx);const before=JSON.stringify(snapshot.rows);const src=snapshot.rows.filter(x=>x.candidateId===target);A.equal(src.length,4);ctx.add(snapshot.rows,2026);const actual=ctx.db.council.filter(r=>r.name==='林夏陞');A.deepEqual(Array.from(actual.map(r=>r.votes)).sort((a,b)=>a-b),[88,163,172,423]);A.equal(JSON.stringify(snapshot.rows),before);
 // Feed same original target rows from older year and another ID through a fresh actual adapter.
 const neg={...ctx,db:{mayor:[],council:[],township:[],legislative:[]}};vm.createContext(neg);vm.runInContext(body+'\nthis.add=addRows;',neg);neg.add(src,2022);A.ok(neg.db.council.every(r=>r.name==='林夏升'));
 A.match(s,/dbIds\.clear\(\);addRows\(shard\.rows,localYear\);/);
});
test('actual 2026 directory display function corrects only exact one official registration; no same-name alias',()=>{
 const state={window:{}};vm.createContext(state);vm.runInContext(read('assets/election-2026.js',dataBase),state);const data=state.window.ELECTION_2026_DATA,raw=JSON.stringify(data);
 const s=read('candidate-directory.js'),a=s.indexOf('function candidateDisplayName(c){'),z=s.indexOf('function directoryIncumbencyLabel',a);A.ok(a>=0&&z>a);const ctx={window:{CandidateNameNormalization:C},candidateDatabase:data};vm.createContext(ctx);vm.runInContext(s.slice(a,z)+'\nthis.nameOf=candidateDisplayName;',ctx);const changed=data.candidates.filter(c=>ctx.nameOf(c)!==(c.nameSimplified||c.name));A.equal(changed.length,1);A.equal(changed[0].id,target);A.equal(ctx.nameOf(changed[0]),'林夏陞');A.equal(JSON.stringify(data),raw);A.equal(ctx.nameOf({...changed[0],id:'wrong'}),'林夏升');
});

test('exact scoped display assets refresh both entries and actual lazy preload without changing raw routes',async()=>{
 const L=require(path.join(codeBase,'history-loader.js')),marker='-20270102-hsinchu2026-linxia-original-name-v1',a=read('index.html'),b=read('map-v60.html'),loader=read('history-loader.js'),bytes=Buffer.from(loader),hash=require('node:crypto').createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
 A.equal(a,b);const tags=a.match(/<script\b[^>]*\bsrc="history-loader\.js\?v=[^"]+"[^>]*>/g)||[];A.equal(tags.length,1);A.ok(tags[0].includes('src="history-loader.js?v=loader-'+hash+'"'));A.equal(tags[0].split(' data-history-dialog-scope-version="-combined-dialog-scope-ballot-v1"').length,2);A.equal(tags[0].split(' data-history-hsinchu2026-name-version="'+marker+'"').length,2);A.ok(a.includes('candidate-name-normalization.js?v=20261212-names2-tascukan2022-v1'+marker+'"'));A.ok(a.includes('candidate-directory.js?v=20261204-first-map-lazy2'+marker+'"'));A.ok(a.match(/data-history-loader-version-chain="([^"]+)"/)[1].endsWith(marker+'-20270102-xiabu-single-v1-20270102-changhua-871-eight-v1-20270102-changhua-783-six-whole-v1-20270102-taitung-indigenous84-v1-20270102-taitung-guanshan-stable30-v1'));
 const pre=[],actual=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}},paths=[...L.HISTORY_SCRIPTS,...L.TREND_SCRIPTS];L.domScriptPreloader(doc)(paths);for(const f of paths)await L.domScriptLoader(doc)(f);
 A.deepEqual(pre,actual);A.deepEqual(pre.filter(s=>s.includes(marker)).map(s=>s.split('?')[0]),['history-villages.js','history-2022.js']);A.ok(pre.filter(s=>s.includes(marker)).every(s=>s.endsWith(marker+(s.startsWith('history-villages.js?')?'-20270102-xiabu-single-v1-20270102-changhua-871-eight-v1-20270102-changhua-783-six-whole-v1-20270102-taitung-indigenous84-v1-20270102-taitung-guanshan-stable30-v1':''))&&s.split(marker).length===2));A.ok(!pre.find(s=>s.startsWith('history-village-core.js?')).includes(marker));A.ok(!pre.find(s=>s.startsWith('history-coverage.js?')).includes(marker));A.ok(!read('history-villages.js').includes(marker));
});
