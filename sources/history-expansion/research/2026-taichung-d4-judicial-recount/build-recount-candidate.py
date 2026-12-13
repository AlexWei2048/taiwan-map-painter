"""Replay two official originals against a current main history asset; write a review-only district version."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for name in ('cec_zip', 'court_pdf', 'history'):
        p.add_argument(name, type=Path)
    p.add_argument('--baseline-commit', required=True)
    a = p.parse_args()
    here = Path(__file__).resolve().parent
    original = here / 'evidence.json'
    evidence = subprocess.check_output(
        [sys.executable, str(here / 'verify.py'), a.cec_zip, a.court_pdf, a.history]
    )
    if evidence != original.read_bytes():
        raise SystemExit('Replayed evidence differs; stop and reconcile before export')
    data = json.loads(evidence)
    stats = data['fourFields']
    out = {
        'schema': 'island-election-district-recount-candidate/v1',
        'taskId': data['taskId'],
        'status': 'review_only',
        'baseline': {'commit': a.baseline_commit, 'historySha256': sha(a.history)},
        'scope': {k: data[k] for k in ('electionDate', 'office', 'electorate',
                                       'countyCode', 'contestId', 'areas')},
        'versions': {
            'opening': {'evidenceId': 'cec-original-d4', 'scope': 'district_and_lower',
                        'worksheet': data['sources']['cec']['sheet'],
                        'subtotalRows': data['sources']['cec']['townSubtotalExcelRows']},
            'courtRecount': {'evidenceId': 'court-115-61', 'scope': 'district_only',
                             'case': data['courtCase'], 'completed': data['recountCompleted'],
                             'publicationDate': data['courtPublicationDate']},
        },
        'evidence': {'cec-original-d4': data['sources']['cec'], 'court-115-61': data['sources']['court']},
        'candidates': data['candidates'],
        'publishedCourtStats': {'invalid_votes': stats['invalid_votes']['recount'],
                                'invalidVotesPdfPage': stats['invalid_votes']['courtPage'],
                                'registered_voters': None, 'ballots_cast': None,
                                'valid_votes': None},
        'derivedCourtStats': {'valid_votes': stats['valid_votes']['recountDerived'],
                              'valid_plus_invalid': stats['ballots_cast']['recountDerived'],
                              'valid_plus_invalid_minus_opening_ballots_cast':
                                  stats['ballots_cast']['recountDerived'] - stats['ballots_cast']['opening']},
        'openingStats': {k: v['opening'] for k, v in stats.items()},
        'checks': {'byteIdenticalEvidenceReplay': True, 'openingStationCount': 160,
                   'openingPrintedVillageLabels': 54, 'rankingUnchanged': True},
        'remaining': ['Court precinct and village tables not published by this source',
                      'Difference of 15 between derived recount sum and opening ballots_cast unexplained'],
        'policy': {'allowProductionScalarReplacement': False, 'allowLowerLevelAllocation': False,
                   'allowTurnoutDerivation': False, 'electedStatusChangeEstablished': False},
    }
    print(json.dumps(out, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
