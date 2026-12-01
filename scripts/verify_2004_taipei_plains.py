#!/usr/bin/env python3
"""Verify all 108 Taipei plains candidate returns before moving any profile row."""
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


def run(args):
    cache = Path(args.cache)
    cache.mkdir(parents=True, exist_ok=True)

    def source(number):
        token = chr(ord('8') + number)
        url = 'https://vote.nccu.edu.tw/cec/vote314.asp?pass1=J:88<JAA88888' + token + '8888'
        path = cache / ('taipei-plains-2004-' + str(number) + '.html')
        if not path.exists():
            with urlopen(Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=45) as response:
                path.write_bytes(response.read())
        data = path.read_bytes()
        doc = BeautifulSoup(data.decode('utf8', 'replace'), 'lxml')
        rows = []
        for tr in doc.select('tr'):
            cells = [c.get_text(' ', strip=True) for c in tr.find_all(['td', 'th'], recursive=False)]
            if len(cells) == 5 and cells[0].startswith(('臺北市', '台北市')) and cells[3].isdigit():
                assert int(cells[2]) == number
                rows.append({'town': CC.convert(cells[0][3:]), 'name': CC.convert(cells[1]),
                             'number': number, 'votes': int(cells[3]), 'percent': cells[4]})
        assert len(rows) == 12 and len({r['town'] for r in rows}) == 12, (number, rows)
        return {'url': url, 'sha256': hashlib.sha256(data).hexdigest(), 'rows': rows}

    with ThreadPoolExecutor(max_workers=4) as pool:
        sources = list(pool.map(source, range(1, 10)))
    s = json.loads((ROOT / 'assets/history-legislative-2004.json').read_text())
    t = json.loads((ROOT / 'assets/history-legislative-turnout-2004.json').read_text())
    rows = [r for r in s['rows'] if r.get('level') == 'town' and r.get('county') == '台北市' and r.get('electorate') == 'plains']
    assert len(rows) == 108
    index = {(r['town'], int(r['number'])): r for r in rows}
    profiles = t['ballots']['plains']['town']['台北市']
    current = {town: [index[town, n]['votes'] for n in range(1, 10)] for town in profiles}
    expected = {town: [next(r['votes'] for r in source['rows'] if r['town'] == town) for source in sources] for town in profiles}
    mapping = []
    for town, vector in expected.items():
        found = [old for old, old_vector in current.items() if vector == old_vector]
        assert len(found) == 1, (town, 'non-unique complete candidate fingerprint', found)
        old = found[0]
        p = profiles[old]
        assert sum(vector) == p[2] and p[0] >= p[1] == p[2] + p[3]
        for source in sources:
            r = next(r for r in source['rows'] if r['town'] == town)
            printed = float(r['percent'].rstrip('%'))
            assert abs(100 * r['votes'] / p[2] - printed) <= .00501, (town, r)
        mapping.append({'dest': town, 'source': old, 'oldVotes': current[town], 'newVotes': vector,
                        'oldProfile': profiles[town], 'profile': p})
    assert {r['source'] for r in mapping} == set(profiles)
    totals = lambda vectors: [sum(v[i] for v in vectors) for i in range(9)]
    assert totals(current.values()) == totals(expected.values())
    county = t['ballots']['plains']['county']['台北市']
    assert [sum(r['profile'][i] for r in mapping) for i in range(4)] == county
    report = {'date': '2026-12-01', 'method': 'All nine independently labelled NCCU candidate detail tables; exact full nine-candidate fingerprint, every printed percentage and four-field county sums. Move existing complete rows only; no new or inferred votes.',
              'county': county, 'sources': sources, 'mappings': mapping,
              'changedTowns': sum(r['dest'] != r['source'] for r in mapping), 'candidateRowsChecked': 108,
              'limitations': ['Registered, cast and invalid counts follow the unique original complete row; not independently certified from a second turnout original.']}
    report_path = ROOT / 'reports/2004-taipei-plains-source-verification-20261201.json'
    if args.apply and report['changedTowns']:
        for r in mapping:
            for number, votes in enumerate(r['newVotes'], 1):
                index[r['dest'], number]['votes'] = votes
            profiles[r['dest']] = r['profile']
        t.setdefault('audit', {}).setdefault('plains', {})['taipeiGeographicCorrection'] = {
            'source': str(report_path.relative_to(ROOT)), 'method': report['method'], 'mappings': mapping}
        for path, data in [('assets/history-legislative-2004.json', s), ('assets/history-legislative-turnout-2004.json', t)]:
            (ROOT / path).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    if args.apply:
        manifest_path = ROOT / 'sources/history-legislative-manifest.json'
        manifest = json.loads(manifest_path.read_text())
        checksum = hashlib.sha256((ROOT / 'assets/history-legislative-2004.json').read_bytes()).hexdigest()
        manifest['shards']['2004'] = checksum
        manifest.setdefault('verifiedCorrections', {})['2004-taipei-plains-20261201'] = {
            'report': str(report_path.relative_to(ROOT)), 'sha256': checksum,
            'scope': 'Taipei plains geographic mapping; county and national totals unchanged'}
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    # Preserve the original before/after audit if an idempotent rerun finds corrected rows.
    if not report_path.exists() or report['changedTowns']:
        report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print('2004 Taipei plains: checked 108 records, changed', report['changedTowns'], 'towns; all county totals preserved.', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True)
    parser.add_argument('--apply', action='store_true')
    run(parser.parse_args())
