const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=process.argv[2]||path.resolve(__dirname,'..');
const V=require(path.join(dir,'history-village-core.js'));
const source=process.argv[3]||path.join(dir,'assets/village-elections/2026-township-regional/10002.json');
const data=JSON.parse(fs.readFileSync(source,'utf8')),units=Array.isArray(data)?data:data.units;
const id='township:10002:10002110',match=units.filter(x=>x.contestId===id);
assert.equal(match.length,10);
for(const unit of match){
 assert.equal(V.courtVersionScope(unit)?.label,'初次开票');
 assert.match(V.courtVersionScope(unit).notice,/法院重计只公布全乡汇总/);
 assert.equal(V.courtVersionScope({...unit,id:unit.id.replace('2026-11-28','2022-11-26')}),null);
 assert.equal(V.courtVersionScope({...unit,contestId:'township:10002:10002120'}),null);
}
assert.equal(match.reduce((n,u)=>n+u.statistics.valid_votes,0),3870);
assert.equal(match.reduce((n,u)=>n+u.statistics.invalid_votes,0),66);
assert.deepEqual(match.flatMap(u=>u.stationIds).sort(),Array.from({length:10},(_,i)=>String(i+420).padStart(4,'0')));
for(const u of units.filter(x=>x.contestId!==id))assert.equal(V.courtVersionScope(u),null);
const main=fs.readFileSync(path.join(dir,'history-villages.js'),'utf8');
const obs=fs.readFileSync(path.join(dir,'history-observation-ui.js'),'utf8');
assert.match(main,/priorVersion\.notice/);
assert.match(main,/r\.unit\.verification,C\.courtVersionScope\(r\.unit\)\?\.label/);
assert.match(obs,/\+\(openingNotice\?/);
assert.match(obs,/q\.ballots_cast\),msg\]\]\);/);
console.log('PASS: version label restricted to 2026 Datong; all ten opening village values intact, detail and exports carry scope.');
