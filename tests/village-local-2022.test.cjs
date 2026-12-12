const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
test('2022 village mayor intake reconciles original stations, polling dates, missing codes and parent candidates',()=>{const r=spawnSync('python3',['tests/test_village_local_2022.py'],{encoding:'utf8'});assert.equal(r.status,0,r.stdout+r.stderr)});
