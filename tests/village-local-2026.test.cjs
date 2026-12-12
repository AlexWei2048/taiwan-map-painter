const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
test('2026 village mayor intake preserves original village rows, station assignments and partial coverage',()=>{const r=spawnSync('python3',['tests/test_village_local_2026.py'],{encoding:'utf8'});assert.equal(r.status,0,r.stdout+r.stderr)});
