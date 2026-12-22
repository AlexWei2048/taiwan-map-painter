'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('history-villages.js','utf8');
function scope(office,year,present=[],ballot=''){
 const a=source.indexOf('function ballotOptions('),b=source.indexOf('function withPanel(');
 return vm.runInNewContext(source.slice(a,b)+';({ballotOptions,effectiveBallot,allRangeUnits,villageScopeKey})',{state:{ballot},context:{office,year},root:{History2022View:{combinedIdentities:()=>present}}});
}
test('Village all-ballot options respect actual election systems',()=>{
 const ids=(office,year,present)=>Array.from(scope(office,year,present).ballotOptions(),x=>x[0]);
 assert.deepEqual(ids('legislative',2024),['all','regional','party','plains','mountain']);
 assert.deepEqual(ids('legislative',2004),['all','regional','plains','mountain']);
 assert.deepEqual(ids('council',2026),['all','regional','plains','mountain']);
 assert.deepEqual(ids('council',1994,['regional','indigenous']),['all','regional','indigenous']);
 assert.deepEqual(ids('mayor',2026),[]);assert.deepEqual(ids('township',2014),['regional','mountain']);assert.deepEqual(ids('township',2018),['regional','mountain']);assert.deepEqual(ids('township',2022),['regional','mountain']);assert.deepEqual(ids('township',2026),['regional','mountain']);
});
test('Geography range unifies explicitly named villages only; original combined and unresolved ballot units stay separate',()=>{
 const u={countyCode:'63000',townCode:'63000010',nameOfficial:'甲里',unitType:'village',id:'x'};
 const {allRangeUnits}=scope('legislative',2024);
 const panels=['regional','party'].map(ballot=>({ballot,data:{units:[u,{...u,id:'m',unitType:'combined'},{...u,id:'q',unitType:'unresolved'},{...u,id:'other',townCode:'63000020'}]}}));
 const rows=allRangeUnits(panels);
 assert.equal(rows.length,6);assert.equal(rows.filter(u=>u.unitType==='village').length,2);
 assert.deepEqual(Array.from(rows.filter(u=>u.unitType==='combined'),u=>u.id),['regional|m','party|m']);
 assert.deepEqual(Array.from(rows.filter(u=>u.unitType==='unresolved'),u=>u.id),['regional|q','party|q']);
});
test('Combined results, export and map controls keep ballots separate',()=>{
 assert.match(source,/for\(const p of panels\).*withPanel\(resultPanel/);
 assert.match(source,/panels\.flatMap\(p=>p\.data\?withPanel\(p,\(\)=>csvRows\(p\.rs\)\):\[\]\)/);
 assert.match(source,/p\.ballot\+'\|'\+id,c/);
 assert.match(source,/panel\.extent=extent/);
 assert.match(source,/!state\.combined&&state\.party/);
 assert.match(source,/\['all','regional','party','plains','mountain','indigenous'\]\.includes\(r\.villageBallot\)/);
});

test('Village defaults to all ballots, explicit ballot routes remain valid',()=>{
 assert.equal(scope('council',2026).effectiveBallot(),'all');
 assert.equal(scope('legislative',2024).effectiveBallot(),'all');
 assert.equal(scope('legislative',2024,[],'party').effectiveBallot(),'party');
 assert.equal(scope('council',1994,['regional','indigenous'],'plains').effectiveBallot(),'all');
 assert.equal(scope('mayor',2026).effectiveBallot(),'regional');assert.equal(scope('township',2018,[],'mountain').effectiveBallot(),'mountain');assert.equal(scope('township',2018).effectiveBallot(),'regional');
});
