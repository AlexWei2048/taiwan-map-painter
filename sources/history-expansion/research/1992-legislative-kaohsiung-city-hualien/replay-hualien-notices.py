#!/usr/bin/env python3
"""Read-only link, fingerprint and formal vote checks; scan transcription is manual."""
import argparse
import hashlib
import json
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('formal_shard', type=Path)
parser.add_argument('metadata_js', type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parent

def read(name):
    return json.loads((root / name).read_text(encoding='utf-8'))

def require(condition, message):
    if not condition:
        raise SystemExit(message)

manifest = read('research-package.json')
evidence = read('hualien-notices.json')
candidate = read('candidate-intake.json')
control = read('reconciliation.json')
formal = json.loads(args.formal_shard.read_text(encoding='utf-8'))
metadata = args.metadata_js.read_text(encoding='utf-8')
cid = evidence['contestId']
require(candidate['candidate']['contestId'] == control['contestId'] == cid, 'contest key mismatch')
require(evidence['election'] == 'regular' and candidate['candidate']['electionDate'] == '1992-12-19'
        and not candidate['byElectionCreated'] and candidate['productionVoteAndWinnerChanges'] == 0,
        'wrong contest type or proposed vote change')
for e in evidence['evidence']:
    raw = (root / e['rawPath']).read_bytes()
    require(raw.startswith(b'%PDF-') and hashlib.sha256(raw).hexdigest() == e['sha256'], e['id'] + ': invalid raw PDF')
require(evidence['evidence'] == manifest['evidence'], 'manifest evidence mismatch')
notices = evidence['notices']
require(notices == candidate['candidate']['notices'] == read('structured-notices.json'), 'notice lists disagree')
require([(n['date'], n['ballot'], n['votes']) for n in notices] ==
        [('1992-12-26', '02', 46527), ('1993-03-18', '06', 26605)], 'notice date/order or tally differs')
d = evidence['discrepancy']
require(d == candidate['candidate']['discrepancy'] and
        (d['all_hualien_city_stations'], d['stations_with_reported_discrepancies'],
         d['reported_tallied_vs_issued_difference'], d['votes_attributed_and_deducted_from_wei_mu_cun'])
        == (54,12,738,534) and d['amended_station_breakdown'] is None and d['discrepancy_is_not_invalid_votes'],
        'discrepancy attribution or scope differs')
contest, = [c for c in formal['contests'] if c['contest_id'] == cid]
candidacies = [c for c in formal['candidacies'] if c['contest_id'] == cid]
rows = {r['ballot_number']: r for r in candidacies}
require(len(candidacies) == len(rows) == 8, 'candidate count or duplicate ballot number')
require(contest['seats'] == 2 and sorted(r['ballot_number'] for r in rows.values() if r['elected_official'])
        == control['expectedWinners'], 'official winners differ')
require({k:r['votes'] for k,r in rows.items()} == control['existingCandidateVotes']
        and sum(r['votes'] for r in rows.values()) == contest['valid_votes'] == control['existingValidSum'],
        'candidate votes or valid-vote control changed')
for n in notices:
    row = rows[n['ballot']]
    require((row['candidacy_id'],row['votes'],row['party_name']) ==
            (n['candidacyId'],n['votes'],n['partyCanonical']), 'candidate mismatch')
    require(json.dumps(row['candidacy_id'], ensure_ascii=False) + ':["男",' in metadata, 'runtime gender confirmation missing')
require(all(contest[k] is None for k in ('registered_voters','ballots_cast','invalid_votes')),
        'turnout fields have changed; refresh receipt')
print(json.dumps(dict(contest=cid,raw_pdfs=2,winners=2,checked_vote_cells=8,existing_valid=122395,
                      existing_wei_votes=26133,existing_runtime_genders=2,
                      vote_changes=0,missing_turnout_fields=3),ensure_ascii=False))
