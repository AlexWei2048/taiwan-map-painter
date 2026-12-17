'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFile} = require('node:fs/promises');
const {resolve} = require('node:path');
const assembly = require('../history-assembly-1996.js');
const presidential = require('../history-presidential.js');
const normalize = require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const proof = require('../reports/research-handoffs/20261217-assembly96-four-town-display-aliases.json');
const read = async file => JSON.parse(await readFile(resolve(__dirname, '..', file), 'utf8'));
const fetcher = async path => ({ok:true,json:()=>read(path.split('?')[0])});

test('1996-03-23 Assembly town displays follow original returns without rewriting votes, source names or geography', async () => {
  const data = await assembly.load(fetcher);
  const snapshot = assembly.workspaceSnapshot(data, normalize);
  const map = assembly.geometry(snapshot, await read('assets/map-base.json'), normalize, undefined, presidential);
  const rawTowns = data.regional.districts.flatMap(d => d.towns);
  let changed = 0;
  assert.equal(proof.aliases.length, 4);
  for (const e of proof.aliases) {
    const town = snapshot.townProfiles.find(x => x.source_code === e.sourceCode);
    assert.ok(town, e.sourceCode);
    assert.equal(town.town, normalize(e.display), e.sourceCode);
    assert.equal(town.source_town_name, e.raw);
    assert.equal(town.contest_id, e.referenceMap.contestId);
    assert.deepEqual(Object.fromEntries(Object.keys(e.stats).map(k => [k,town[k]])), e.stats);
    assert.deepEqual(rawTowns.find(x => x.code === e.sourceCode).votes, e.candidateVotes);
    assert.deepEqual(assembly.townResult(snapshot,town.county,town.town).candidates.map(c => c.votes).sort((a,b)=>a-b),
      e.candidateVotes.map(x => x.votes).sort((a,b)=>a-b));
    const rows = snapshot.rows.filter(x => x.contest_id === town.contest_id && x.town === town.town && x.level === 'town');
    assert.equal(rows.length, e.candidateVotes.length);
    changed += rows.length;
    const shapes = map.towns.filter(x => x.county === town.county && x.name === town.town);
    assert.equal(shapes.length, 1);
    const [shape] = shapes;
    assert.equal(shape.sourceId, e.referenceMap.sourceId);
    assert.equal(shape.contestId, town.contest_id);
    assert.equal(createHash('sha256').update(shape.d).digest('hex'), e.referenceMap.pathSha256);
  }
  assert.equal(changed, 32);
});
