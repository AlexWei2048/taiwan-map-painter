#!/usr/bin/env python3
"""Reconcile all Tainan County plains returns against named NCCU originals."""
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

    def source(url):
        path = cache / (hashlib.sha256(url.encode()).hexdigest() + '.html')
        if not path.exists():
            with urlopen(Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=45) as response:
                path.write_bytes(response.read())
        data = path.read_bytes()
        doc = BeautifulSoup(data.decode('utf8', 'replace'), 'lxml')
        rows = [[c.get_text(' ', strip=True) for c in tr.find_all(['td', 'th'], recursive=False)] for tr in doc.select('tr')]
        return {'url': url, 'sha256': hashlib.sha256(data).hexdigest()}, rows

    overview, table = source('https://vote.nccu.edu.tw/cec/vote213.asp?pass1=J:88<J8899888888')
    profiles = {}
    for cells in table:
        if len(cells) == 6 and cells[0].startswith('臺南縣'):
            values = [int(v) if v.isdigit() else 0 if v == '--' else None for v in cells[1:5]]
            assert None not in values and values[0] >= values[1] == values[2] + values[3]
            profiles[CC.convert(cells[0][3:])] = values
    assert len(profiles) == 31

    def candidate(number):
        meta, table = source('https://vote.nccu.edu.tw/cec/vote314.asp?pass1=J:88<J8899888' + chr(ord('8') + number) + '8888')
        rows = []
        for c in table:
            if len(c) == 5 and c[0].startswith('臺南縣') and c[3].isdigit():
                assert int(c[2]) == number
                town, votes = CC.convert(c[0][3:]), int(c[3])
                valid = profiles[town][2]
                assert (valid == 0 and votes == 0 and c[4] in ['0%', '--']) or (valid > 0 and abs(100 * votes / valid - float(c[4].rstrip('%'))) <= .00501)
                rows.append({'town': town, 'number': number, 'name': CC.convert(c[1]), 'votes': votes, 'percent': c[4]})
        assert len(rows) == 31 and len({r['town'] for r in rows}) == 31
        return {**meta, 'rows': rows}

    with ThreadPoolExecutor(max_workers=4) as pool:
        sources = list(pool.map(candidate, range(1, 10)))
    s = json.loads((ROOT / 'assets/history-legislative-2004.json').read_text())
    t = json.loads((ROOT / 'assets/history-legislative-turnout-2004.json').read_text())
    ballot = t['ballots']['plains']
    county = ballot['county']['台南县']
    rr = [r for r in s['rows'] if r.get('level') == 'town' and r.get('county') == '台南县' and r.get('electorate') == 'plains']
    assert len(rr) == 279
    current = {(r['town'], int(r['number'])): r for r in rr}
    assert len(current) == 279 and {r['town'] for r in rr} == set(profiles)
    assert [sum(p[i] for p in profiles.values()) for i in range(4)] == county
    for source in sources:
        number = source['rows'][0]['number']
        expected_total = sum(r['votes'] for r in source['rows'])
        old_total = sum(r['votes'] for r in rr if int(r['number']) == number)
        county_rows = [r for r in s['rows'] if r.get('level') == 'county' and r.get('county') == '台南县' and r.get('electorate') == 'plains' and int(r['number']) == number]
        assert len(county_rows) == 1 and county_rows[0]['votes'] == expected_total == old_total
        assert all(current[r['town'], number]['name'] == r['name'] == county_rows[0]['name'] for r in source['rows'])
    changes = []
    for town, p in profiles.items():
        old_votes = [current[town, n]['votes'] for n in range(1, 10)]
        new_votes = [next(r['votes'] for r in source['rows'] if r['town'] == town) for source in sources]
        assert sum(new_votes) == p[2]
        changes.append({'town': town, 'oldVotes': old_votes, 'newVotes': new_votes, 'oldProfile': ballot['town']['台南县'][town], 'profile': p})
    report = {'date': '2026-12-01', 'method': 'Nine complete independently named NCCU candidate detail tables and named township four-field overview; every printed candidate percentage, candidate identity, candidate county total and four-field county total checked. No interpolation.',
              'county': county, 'profileSource': overview, 'sources': sources, 'changes': changes,
              'candidateRowsChecked': 279, 'changedCandidateCells': sum(sum(a != b for a, b in zip(r['oldVotes'], r['newVotes'])) for r in changes),
              'changedTowns': sum(r['oldVotes'] != r['newVotes'] or r['oldProfile'] != r['profile'] for r in changes)}
    report_path = ROOT / 'reports/2004-tainan-plains-source-verification-20261201.json'
    if args.apply:
        for r in changes:
            for n, votes in enumerate(r['newVotes'], 1):
                current[r['town'], n]['votes'] = votes
            ballot['town']['台南县'][r['town']] = r['profile']
        t.setdefault('audit', {}).setdefault('plains', {})['tainanGeographicCorrection'] = {'source': str(report_path.relative_to(ROOT)), 'method': report['method']}
        for path, data in [('assets/history-legislative-2004.json', s), ('assets/history-legislative-turnout-2004.json', t)]:
            (ROOT / path).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
        manifest_path = ROOT / 'sources/history-legislative-manifest.json'
        manifest = json.loads(manifest_path.read_text())
        checksum = hashlib.sha256((ROOT / 'assets/history-legislative-2004.json').read_bytes()).hexdigest()
        manifest['shards']['2004'] = checksum
        manifest.setdefault('verifiedCorrections', {})['2004-tainan-plains-20261201'] = {'report': str(report_path.relative_to(ROOT)), 'sha256': checksum, 'scope': 'Tainan County plains named township candidate votes and turnout; county and national totals unchanged'}
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    if not report_path.exists() or report['changedTowns']:
        report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print({k: report[k] for k in ['candidateRowsChecked', 'changedCandidateCells', 'changedTowns']})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True)
    parser.add_argument('--apply', action='store_true')
    run(parser.parse_args())
