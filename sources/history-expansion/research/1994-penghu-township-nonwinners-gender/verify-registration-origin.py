"""Read-only: python verify-registration-origin.py <original jpg> <Git 1994 asset> <Pages 1994 asset>."""
import hashlib, json, sys
from pathlib import Path
ev=json.loads(Path(__file__).with_name('registration-origin.json').read_bytes())
jpg, git, live = (Path(x).read_bytes() for x in sys.argv[1:])
assert hashlib.sha256(jpg).hexdigest() == ev['source']['sha256']
assert git == live
assert hashlib.sha256(git).hexdigest() == ev['verifiedAssetSha256']
a=json.loads(git)
entries={r['candidacy_id']:r for r in a['candidacies']}
assert len(ev['rows']) == len({r['id'] for r in ev['rows']}) == 8
for item in ev['rows']:
    x=entries[item['id']]
    assert (x['candidate_name_official'],x['gender'],x['votes']) == (item['name'],item['printedGender'],item['adoptedVotesAnchor'])
    assert x['gender_source']['source_report']==item['currentSourceReport']
    assert not x['elected_official']
assert sum(r['originChangeSuggested'] for r in ev['rows'])==7
print('PASS: 8 exact identities and unchanged values; 7 possible provenance upgrades; no writes')
