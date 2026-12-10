"""Check two original PDFs and dedup against a current main worktree snapshot."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import unicodedata

def page(path, low, high):
    return unicodedata.normalize('NFKC', subprocess.check_output(
        ['pdftotext', '-f', str(low), '-l', str(high), '-layout', path, '-'], text=True))

def main():
    kouhu, tuku, newer, town = sys.argv[1:5]
    evidence = json.loads(Path(__file__).with_name('evidence.json').read_text())
    for path, key in ((kouhu,'kouhu'),(tuku,'tuku'),(newer,'tuku113')):
        assert hashlib.sha256(Path(path).read_bytes()).hexdigest() == evidence['sources'][key]['sha256']
    k = page(kouhu,124,124)
    assert all(name in k for name in ('楊保雄','王文祥','林明登','李印綬'))
    assert '李印緞' not in k
    assert '14,715 14,409' in k and 14409 + 306 == 14715
    t = page(tuku,33,34)
    assert '22,102' in t and '17,487' in t and '73.56' in t and '吳欽棋' in t
    assert round(17487 / 22102 * 100, 2) == 79.12
    t = evidence['newObservations'][2]
    v=t['turnout']
    assert v['valid_votes'] + v['invalid_votes'] == v['ballots_cast'] <= v['registered_voters']
    assert round(100*v['ballots_cast']/v['registered_voters'],2) == t['printedTurnoutPct'] == 79.12
    assert 100/t['candidateCount']['total'] == t['printedWinnerShareOfCandidatesPct'] == 50
    data = json.loads(Path(town).read_text())
    records = [r for r in data['partial_counties'] if r['county'] == '雲林縣']
    assert any('李印緞' in p.get('candidate_names',[]) for r in records for p in r.get('profiles',[]) if p['town']=='口湖鄉')
    assert not any(p.get('registered_voters') is not None for r in records for p in r.get('profiles',[]) if p['town']=='土庫鎮')
    print('PASS: source fingerprints, OCR-safe name correction, aggregate arithmetic, aligned vs unmatched cells, main dedup.')
if __name__ == '__main__':
    main()
