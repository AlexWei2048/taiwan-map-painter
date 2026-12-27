'use strict';
// Apply to an in-memory copy only, after loading the original 1996 assembly plan.
// node candidate.cjs from repository root. No registry or production writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const proof = require('./proof.json');
function preview(s, original, supplement) {
  assert.equal(s.electionDate, '1996-03-23');
  assert.equal(s.office, 'national-assembly');
  assert.equal(s.nature, 'regular');
  assert.equal(s.ballot, 'regional');
  assert.equal(s.historicalReferenceScope.date, '2011-01-01');
  assert.equal(s.historicalReferenceScope.version,'atlas-segis-201101-1996-national-assembly-corroborated');
  const town = proof.towns.find(t => t.file.endsWith('/'+s.countyCode+'.json'));
  assert.ok(town);
  const used = new Set(Object.values(s.historicalReferenceScope.unitCodes));
  const refs = new Map();
  for (const p of town.targets) {
    const matches = s.units.filter(u => u.id === p.unitId);
    assert.equal(matches.length,1);
    const u = matches[0];
    assert.equal(u.unitType,'village');
    assert.equal(u.sourceGrain,'nccu_aggregate_village_record');
    assert.equal(u.originalTownKey.join(','),town.key);
    assert.equal(u.nameOfficial,p.name);
    assert.equal(u.countyCode,s.countyCode);
    assert.equal(u.boundaryStatus,'missing');
    assert.deepEqual(u.statistics,p.statistics);
    assert.deepEqual(u.votes.map(([id,n],i)=>[Number(id.split(':').pop()),n]),p.votesByBallot.map((n,i)=>[i+1,n]));
    assert.ok(!used.has(p.referenceGeoId) && !Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));
    const found = supplement.filter(f=>f.id===p.referenceGeoId);
    assert.equal(found.length,1);
    const f = found[0];
    assert.equal(f.nameOfficial,u.nameOfficial);
    assert.equal(f.geoNameOfficial,p.geoNameOfficial);
    assert.equal(f.townId,u.townCode);
    assert.equal(f.townOfficial,u.townOfficial);
    assert.equal(f.county,s.county);
    assert.equal(f.referenceDate,'2011-01-01');
    assert.equal(f.exactElectionDayBoundary,false);
    assert.ok(f.d);
    const base = original.filter(x=>x.id===f.id);
    assert.equal(base.length,s.countyCode==='10007'?1:0);
    if (base.length) assert.equal(base[0].d,f.d);
    used.add(f.id);
    refs.set(u.id,f);
  }
  assert.equal(refs.size,town.targets.length);
  return refs;
}
module.exports = preview;
if (require.main===module) {
  const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
  const version = read('assets/village-geography.json').versions.find(v=>v.version==='atlas-segis-201101-1996-national-assembly-corroborated');
  assert.equal(version.exactElectionDayBoundary,false);
  for (const town of proof.towns) {
    const s = read(town.file);
    const base = read(version.countyFiles[s.countyCode]);
    const extra = read(town.targets[0].sourceFile);
    const run = () => preview(s,base,extra);
    const core = require(process.cwd() + '/history-village-core.js');
    const existing = core.shardReferenceMatches(s,base);
    assert.equal(existing.size,Object.keys(s.historicalReferenceScope.unitCodes).length);
    const candidate = run();
    const combined = new Map([...existing,...candidate]);
    assert.equal(combined.size,existing.size+candidate.size);
    assert.equal(new Set([...combined.values()].map(f=>f.id)).size,combined.size);
    console.log(town.town,existing.size,combined.size);
    assert.throws(()=>preview({...s,office:'president'},base,extra),assert.AssertionError);
    assert.throws(()=>preview(s,base,[]),assert.AssertionError);
    const u = s.units.find(x=>x.id===town.targets[0].unitId);
    u.votes[0][1]++;
    assert.throws(run,assert.AssertionError);
    u.votes[0][1]--;
    s.historicalReferenceScope.unitCodes[u.id] = town.targets[0].referenceGeoId;
    assert.throws(run,assert.AssertionError);
  }
}
