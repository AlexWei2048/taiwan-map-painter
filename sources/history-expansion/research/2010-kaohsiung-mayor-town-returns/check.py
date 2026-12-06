"""Match manually transcribed 2010 Kaohsiung election-book tables to main."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
from collections import Counter

HERE=Path(__file__).resolve().parent
FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
VOTES=('vote_1','vote_2','vote_3')


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--original',type=Path)
    args=parser.parse_args()
    meta=json.loads((HERE/'source.json').read_text())
    if args.original:
        assert hashlib.sha256(args.original.read_bytes()).hexdigest()==meta['sha256']
    h=json.loads(Path('assets/history-local-2010.json').read_text())
    cid='2010-mayor:高雄市:regional:高雄市'
    mayor=next(r for r in h['contests'] if r['contest_id']==cid)
    c={int(r['ballot_number']):r for r in h['candidacies'] if r['contest_id']==cid}
    for idx, name in enumerate(meta['mayor_candidate_columns'],1):
        assert c[idx]['candidate_name_official']==name
    votes={(r['town'],int(r['number'])):r['votes'] for r in h['rows'] if r['type']=='mayor' and r['county']=='高雄市' and r['level']=='town'}
    stats={r['town']:{f:r[f] for f in FIELDS} for r in h['townProfiles'] if r['office']=='mayor' and r['county']=='高雄市'}
    with (HERE/'mayor.tsv').open() as f:
        raw=list(csv.DictReader(f,delimiter='\t'))
    assert len(raw)==39
    actual_votes, actual_stats, sums = {}, {}, Counter()
    for r in raw:
        v={f:int(r[f]) for f in VOTES+FIELDS}
        assert sum(v[f] for f in VOTES)==v['valid_votes']
        assert v['valid_votes']+v['invalid_votes']==v['ballots_cast']<=v['registered_voters']
        if r['town_official']=='總計':
            total=v
        else:
            assert r['town'] not in actual_stats
            actual_votes.update({(r['town'],n):v[f] for n,f in enumerate(VOTES,1)})
            actual_stats[r['town']]={f:v[f] for f in FIELDS}
            sums.update(v)
    assert sums==total
    assert actual_stats==stats, [(a,v,stats.get(a)) for a,v in actual_stats.items() if stats.get(a)!=v]
    assert actual_votes==votes, [(a,v,votes.get(a)) for a,v in actual_votes.items() if votes.get(a)!=v]
    assert {f:total[f] for f in FIELDS}=={f:mayor[f] for f in FIELDS}
    assert [total[f] for f in VOTES]==[c[n]['votes'] for n in range(1,4)]
    summary={'total':Counter()}
    for r in h['contests']:
        if r['county_id']=='高雄市' and r['election_id']=='2010-council':
            values={k:r[k] for k in ('registered_voters','ballots_cast')}
            summary.setdefault(r['electorate'],Counter()).update(values)
            summary['total'].update(values)
    assert summary==meta['council_summary']['rows'], summary
    print('38 town profiles, 114 candidate vote cells, 152 profile cells. City totals and four council summaries agree.')


if __name__=='__main__':
    main()
