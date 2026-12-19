"""Record the signed one-field Datong correction without changing election values."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

BASE = '45a5e2cbe855a92114dca629cb3769c340626330'
ASSET = Path('assets/history-2026.json')
MANIFEST = Path('assets/history-2026-availability.json')
ROOT = Path('sources/history-expansion/research/2026-datong-recount')
PINS = [MANIFEST, *[Path('assets/village-precincts') / p for p in (
    '2026-mayor-five-city-intake.json', '2026-miaoli-executive-intake.json', '2026-council-intake.json')]]

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def original(p):
    return subprocess.check_output(['git', 'show', f'{BASE}:{p}'])

def replace_once(raw, old, new):
    assert raw.count(old) == 1, 'Source text missing or ambiguous'
    return raw.replace(old, new, 1)

proof = json.loads((ROOT / 'amendment-evidence.json').read_bytes())
a = proof['countyAmendment']
assert (proof['contestId'], a['winner'], a['originalVotes'], a['amendedVotes'], a['onlyCorrectsWinnerVotes']) == (
    'township:10002:10002110', '賴正蘭', 1936, 1934, True)
s = next(s for s in proof['sources'] if s['id'] == 'county-amendment')
assert digest((ROOT / s['path']).read_bytes()) == s['sha256'] == 'a911c7ec48e7bed5977f2496f6727b940e54d90969d742d098c7475c797dbc77'
assert (a['documentNumber'], a['date'], s['url']) == (
    '宜選一字第1153150248號', '2026-12-14', 'https://web.cec.gov.tw/api/file/45b68c53-821d-41e1-8e43-921e1c436beb.pdf')
before = original(ASSET)
old_hash = digest(before)
assert json.loads(original(MANIFEST))['sha256'] == old_hash
data = json.loads(before)
contest = next(c for c in data['contests'] if c['contest_id'] == proof['contestId'])
assert [contest[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')] == [4796,3936,3866,70]
assert [(c['votes'], c['elected_official']) for c in sorted(
    (c for c in data['candidacies'] if c['contest_id'] == proof['contestId']),
    key=lambda c: c['ballot_number'])] == [(1932,False),(1934,True)]
meta = dict(status='winner-votes-corrected-only', documentNumber=a['documentNumber'],
            date=a['date'], url=s['url'], sha256=s['sha256'], page=1,
            candidateId=proof['contestId']+':002', priorVotes=1936, correctedVotes=1934,
            replacesDocumentField=a['supersedesFieldFrom'], fullRevisedReturnAvailable=False)
old_note = '法院2026-12-07重新计票结果；尚未取得选委会修订公告。保留初次计票，不修改正式当选人标记。'
note = '法院于2026年12月7日重新计票。宜兰县选委会12月14日的更正公告仅将当选人赖正兰得票从1,936票更正为1,934票；完整修订票表尚未取得。原当选公告与村里、投开票所初开票数据保留。'
marker = ('      "notes": '+json.dumps(old_note,ensure_ascii=False)).encode()
encoded = json.dumps({'countyAmendment':meta,'notes':note},ensure_ascii=False,indent=2).splitlines()[1:-1]
text = '\n'.join('    '+line for line in encoded).encode()
after = replace_once(before, marker, text)
old = data['provenance']['datongCourtRecount20261207']
assert old['commissionRevisionPending'] is True and old['notes'] == old_note
old['countyAmendment'],old['notes'] = meta,note
assert json.loads(after) == data, 'Unexpected change outside recount provenance'
new_hash = digest(after)
edits = [(ASSET,before,after)]
for p in PINS:
    raw = original(p)
    key = 'sha256' if p == MANIFEST else 'historySha256'
    assert json.loads(raw)[key] == old_hash
    expected = replace_once(raw,old_hash.encode(),new_hash.encode())
    edits.append((p,raw,expected))
states = [p.read_bytes() == new for p,old,new in edits]
clean = [p.read_bytes() == old for p,old,new in edits]
if sys.argv[1:] == ['--write'] and all(clean):
    for p,_,new in edits:
        p.write_bytes(new)
elif sys.argv[1:] not in ([],['--write']) or not all(states):
    raise SystemExit('Mixed, unexpected, or ungenerated provenance state')
assert all(p.read_bytes() == new for p,_,new in edits)
print('Datong provenance only; 4 checksums synchronized:', new_hash)
