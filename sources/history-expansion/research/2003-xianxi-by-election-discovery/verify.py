import hashlib, json, sys
from pathlib import Path
e = json.loads(Path(__file__).with_name('evidence.json').read_text())
c = json.loads(Path(sys.argv[1]).read_text())
source_dir = Path(sys.argv[2])
assert all(x['id'] != 'by:township:2003-02-16:彰化县:線西鄉' for x in c['contests'])
assert {x['date'] for x in c['contests'] if x['id'].endswith(':彰化县:線西鄉')} == {'2000-03-18','2007-04-15'}
assert c['nature'] == 'by-election'
for s in e['sources']:
    if 'local' in s:
        assert hashlib.sha256((source_dir / s['local']).read_bytes()).hexdigest() == s['sha256'], s['id']
assert e['pollingDate'] is None and e['pollingDateLead']['status'] == 'unverified'
assert all(v is None for v in e['statistics'].values())
assert all(e['candidate'][k] is None for k in ['name','candidateNumber','recommendedParty','gender','votes','elected'])
print('PASS: main contest deduplication, four source fingerprints, uncertain election fields remain null')
