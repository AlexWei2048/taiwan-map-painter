const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),E=require('../history-early-local-archive.js');
const k=require('../sources/history-expansion/research/1989-kaohsiung-city-council/candidate-returns.json'),t=require('../sources/history-expansion/research/1989-taipei-city-council/evidence.json'),p=require('../sources/history-expansion/kaohsiung-city-1989-independent-roster.json');
test('1989 Kaohsiung city councillor incumbency uses exact official tenure records, not prior election results',()=>{
 const old=structuredClone(k);delete old.incumbencyReview;
 const a=C.council1989Coverage(old,t,p),b=C.council1989Coverage(k,t,p),ar=E.records(a),br=E.records(b);
 const stable=r=>Object.fromEntries(Object.entries(r).filter(([f])=>!['incumbent','incumbentSource','sourceStatus'].includes(f)));
 assert.equal(ar.length,194);assert.equal(br.length,194);
 assert.equal(ar.filter(r=>r.county==='高雄市'&&r.incumbent!==null).length,0);
 assert.equal(br.filter(r=>r.county==='高雄市'&&r.incumbent===true).length,31);
 assert.equal(br.filter(r=>r.incumbent===false).length,0);
 br.forEach((r,i)=>{assert.deepEqual(stable(r),stable(ar[i]));if(r.county!=='高雄市'||r.incumbent!==true)assert.deepEqual(r,ar[i]);});
 assert.equal(b.all.metrics.find(x=>x.label==='原高雄市投票日现任身份').complete,31);
 assert.equal(b.all.metrics.find(x=>x.label==='原高雄市投票日现任身份').total,94);
 assert.equal(k.candidates.filter(x=>x.incumbent_at_election===null).length,94);
 assert.equal(b.counties.find(x=>x.county==='原高雄市').earlyAuditGaps.length,0);
 for(const mutate of [x=>x.incumbencyReview.rows[0].number++,x=>x.incumbencyReview.rows[0].votesAsPrinted++,x=>x.incumbencyReview.termEnd='1989-11-30',x=>x.incumbencyReview.priorTermMembers.pop(),x=>x.incumbencyReview.sources[0].stableSectionSha256='tampered',x=>x.incumbencyReview.sources[2].pdfPage=50]){const corrupt=structuredClone(k);mutate(corrupt);assert.throws(()=>C.council1989Coverage(corrupt,t,p));}
});

test('1989 incumbent evidence is fetched independently and both entrypoints use versioned loaders',async()=>{
 const fs=require('node:fs'),path=require('node:path'),L=require('../history-loader.js'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const files=['history-coverage.js','history-early-local-archive.js'],seen=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{seen.push(n.src);n.onload()}}};
 L.domScriptPreloader(doc)(files);for(const f of files)await L.domScriptLoader(doc)(f);
 assert.deepEqual(seen,pre);assert(seen[0].endsWith('-kaohsiung1989-incumbency-v1-taipei1989-tenure-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-assembly96-taichung-county-first-candidacy-v1-assembly96-pingtung-first-candidacy-v1-kaohsiung1989-initial-vote-correction-v1-jianshi1998-final-partial-v1-yunlin2022-source-replay-v1-kinmen2018-source-replay-v1-taipei1989-tenure5-v1-taipei1989-tenure3-v1-lienchiang2022-council-town-replay-v1-council-town-count-display-v1-penghu2022-council-town-replay-v1-pingtung1998-2002-council-town-replay-v1'));assert(seen[1].endsWith('-kaohsiung1989-incumbency-v1-taipei1989-tenure-v1-kaohsiung1989-initial-vote-correction-v1-taipei1989-tenure5-v1'));
 const entry=read('index.html').match(/history-loader[.]js[?]v=([^"']+)/)?.[1];assert(entry?.endsWith('-kaohsiung1989-incumbency-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-taipei1989-tenure-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-assembly96-changhua-occupation-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-keelung1994-wu-baoyu-v1-taoyuan2014-kanglang-display-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-chiayi2024-rows1-sanhe2024-tv63-v1-town13-source1-council-rows1-penghu1989-station92-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-lanyu-partial-count-v1-assembly96-taichung-county-first-candidacy-v1-township-unknown-candidate-v1-assembly96-pingtung-first-candidacy-v1-pingtung-by-winners-v1-kaohsiung1989-initial-vote-correction-v1-pr168-southeast-v1-pr291-chen-incumbent-v1-jianshi1998-final-partial-v1-taitung-lugu-winners-v1-dialog-null-v2-yunlin2022-source-replay-v1-kinmen2018-source-replay-v1-taipei1989-tenure5-v1-taipei1989-tenure3-v1-hsinchu1994-bridged-tenure6-v1-pr414-partial-township-count-v1-lienchiang2022-council-town-replay-v1-council-town-count-display-v1-penghu2022-council-town-replay-v1-keelung1994-nonincumbent2-v1-pingtung1998-2002-council-town-replay-v1'));
 assert.equal(read('map-v60.html').match(/history-loader[.]js[?]v=([^"']+)/)?.[1],entry);
 assert.match(read('history-coverage.js'),/\[kaohsiungCity1989Path,taipeiCity1989Path,city1989RosterPath\]\.map\(async path=>\{const r=await fetch\(path,\{cache:'no-cache'\}\)/);
});
