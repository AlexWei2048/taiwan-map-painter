#!/usr/bin/env python3
"""Verify named NCCU town profiles and complete candidate vectors before use."""
import argparse
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen
from bs4 import BeautifulSoup
from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[1]
CC = OpenCC('t2s')
FIELDS = ['registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes']
SPECS = [
    (1998, '台北市', 'indigenous', '原住民选区', 'vote213.asp?pass1=M9AA@J>;>;888888'),
    (1998, '高雄市', 'indigenous', '原住民选区', 'vote213.asp?pass1=M9AA@J><><888888'),
    (1998, '新竹县', 'mountain', '第11选举区', 'vote21.asp?pass1=O9AA@K>:8<998888'),
    (2002, '台北市', 'indigenous', '原住民选区', 'vote213.asp?pass1=M:88:J>;>;888888'),
    (2002, '高雄市', 'indigenous', '原住民选区', 'vote213.asp?pass1=M:88:J><><888888'),
    (2002, '台北县', 'regional', '第10选举区', 'vote21.asp?pass1=O:88:I>:89988888'),
    (2002, '桃园县', 'regional', '第6选举区', 'vote21.asp?pass1=O:88:I>:8;8>8888'),
]


def run(args):
    cache = Path(args.cache)
    cache.mkdir(parents=True, exist_ok=True)
    snapshots = json.loads(Path(args.snapshots).read_text())

    def source(relative):
        url = 'https://vote.nccu.edu.tw/cec/' + relative
        path = cache / (hashlib.sha256(url.encode()).hexdigest() + '.html')
        if not path.exists():
            with urlopen(Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=45) as response:
                path.write_bytes(response.read())
        data = path.read_bytes()
        doc = BeautifulSoup(data.decode('utf8', 'replace'), 'lxml')
        rows = [[c.get_text(' ', strip=True) for c in tr.find_all(['td', 'th'], recursive=False)] for tr in doc.select('tr')]
        return {'url': url, 'sha256': hashlib.sha256(data).hexdigest()}, rows

    contests, rejected = [], []
    for year, county, electorate, district, relative in SPECS:
        x = snapshots[str(year)]
        cid = f'{year}-council:{county}:{electorate}:{district}'
        # Always bind to the immutable vote archive, even when the supplied
        # effective snapshot has already loaded this correction on a rerun.
        raw = json.loads((ROOT / f'assets/history-council-town-{year}.json').read_text())
        original = next(a for a in raw['contests'] if a['contest_id'] == cid)
        members = {c['candidacy_id']: c for c in x['snapshot']['candidacies'] if c['contest_id'] == cid}
        archive = {**original, 'rows': [{**r, 'name': members[r['candidacy_id']]['candidate_name']} for r in original['rows']]}
        d = next(d for d in x['snapshot']['contests'] if d['contest_id'] == cid)
        towns = {r['town']: r['town_official'] for r in archive['rows']}
        overview, rows = source(relative)
        profiles = []
        for cells in rows:
            if len(cells) != 6 or not cells[1].isdigit():
                continue
            label = CC.convert(cells[0]).replace('臺', '台')
            matches = [t for t in towns if label.endswith(t)]
            assert len(matches) == 1, cells
            values = [int(v) if v.isdigit() else 0 if v == '--' else None for v in cells[1:5]]
            assert None not in values
            profiles.append({'town': matches[0], 'town_official': towns[matches[0]], **dict(zip(FIELDS, values)), 'printed_turnout': cells[5]})
        assert len(profiles) == len(towns) and len({p['town'] for p in profiles}) == len(towns)
        differences = {f: {'town_sum': sum(p[f] for p in profiles), 'district': d[f]} for f in FIELDS if sum(p[f] for p in profiles) != d[f]}
        current = {t: sorted([[int(r['ballot_number']), r['name'], r['votes']] for r in archive['rows'] if r['town'] == t]) for t in towns}
        candidate_sources = []
        expected = current
        if year == 2002 and electorate == 'indigenous':
            prefix = 'M:88:J' + ('>;>;' if county == '台北市' else '><><')
            numbers = [r[0] for r in next(iter(current.values()))]
            def candidate(number):
                meta, raw = source('vote314.asp?pass1=' + prefix + '888' + chr(ord('8') + number) + '8888')
                data = []
                for c in raw:
                    if len(c) == 5 and c[3].isdigit() and CC.convert(c[0]).replace('臺', '台').startswith(county):
                        assert int(c[2]) == number
                        town = CC.convert(c[0][3:])
                        assert town in towns
                        data.append({'town': town, 'number': number, 'name': CC.convert(c[1]), 'votes': int(c[3]), 'printed_percent': c[4]})
                assert len(data) == len(towns) and len({r['town'] for r in data}) == len(towns), (number, data)
                return {**meta, 'rows': data}
            with ThreadPoolExecutor(max_workers=4) as pool:
                candidate_sources = list(pool.map(candidate, numbers))
            expected = {t: sorted([[r['number'], r['name'], r['votes']] for s in candidate_sources for r in s['rows'] if r['town'] == t]) for t in towns}
            for s in candidate_sources:
                r0 = s['rows'][0]
                c = next(c for c in x['snapshot']['candidacies'] if c['contest_id'] == cid and int(c['ballot_number']) == r0['number'])
                assert all(r['name'] == c['candidate_name'] for r in s['rows'])
                assert sum(r['votes'] for r in s['rows']) == c['votes']
                for r in s['rows']:
                    valid = next(p['valid_votes'] for p in profiles if p['town'] == r['town'])
                    assert abs(100 * r['votes'] / valid - float(r['printed_percent'].rstrip('%'))) <= .00501
        mappings = []
        for p in profiles:
            target = p['town']
            matches = [old for old in towns if current[old] == expected[target]] if candidate_sources else [target]
            assert len(matches) == 1, (cid, target, matches)
            old = matches[0]
            assert sum(r[2] for r in current[old]) == p['valid_votes']
            assert p['valid_votes'] + p['invalid_votes'] == p['ballots_cast']
            assert abs(100 * p['ballots_cast'] / p['registered_voters'] - float(p['printed_turnout'].rstrip('%'))) <= .00501
            mappings.append({'original_town': old, 'original_town_official': towns[old], 'town': target,
                             'town_official': towns[target], 'candidate_rows': current[old], 'profile': p})
        assert {m['original_town'] for m in mappings} == set(towns)
        result = {'year': year, 'contest_id': cid, 'county': county, 'electorate': electorate,
                  'profile_source': overview, 'candidate_sources': candidate_sources, 'mappings': mappings,
                  'district_profile': {f: d[f] for f in FIELDS},
                  'changed_towns': sum(m['town'] != m['original_town'] for m in mappings)}
        invalid = [p for p in profiles if p['ballots_cast'] > p['registered_voters']]
        if invalid or differences:
            result['rejection'] = '原表投票数大于选举人数，或乡镇合计与选区统计不符；保留原值和缺口，不推算缺失统计。'
            result['invalid_profiles'] = invalid
            result['district_differences'] = differences
            if year == 2002 and county == '台北县':
                meta, table = source('vote4211.asp?pass1=O:88:8>:899:8888')
                row = next(c for c in table if len(c) == 15 and c[0] == '臺北縣第十選區')
                result['additional_district_source'] = {**meta, 'sourceRow': row,
                    'profile': dict(zip(FIELDS, [int(row[i]) for i in [2, 9, 10, 11]])),
                    'note': 'NCCU district overview itself differs from its named township overview; neither table is silently substituted.'}
            rejected.append(result)
        else:
            contests.append(result)
        print(cid, 'rejected' if invalid or differences else 'accepted', len(profiles), 'profiles,', result['changed_towns'], 'town labels changed', flush=True)
    report = {'schemaVersion': 1, 'date': '2026-12-01', 'method': 'NCCU named township overview; four district totals and candidate sums. For geographic changes, independently labelled complete candidate vectors, names, ballot numbers, totals and every printed vote percentage must match uniquely.',
              'contests': contests, 'rejected': rejected,
              'summary': {'profilesAccepted': sum(len(c['mappings']) for c in contests), 'candidateRowsIndependentlyVerified': sum(len(s['rows']) for c in contests for s in c['candidate_sources']), 'changedTownLabels': sum(c['changed_towns'] for c in contests), 'profilesWithheld': sum(len(c['mappings']) for c in rejected)}}
    (ROOT / 'sources/history-council-nccu-town-verification-20261201.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(report['summary']))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True)
    parser.add_argument('--snapshots', required=True)
    run(parser.parse_args())
