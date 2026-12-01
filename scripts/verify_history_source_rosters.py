#!/usr/bin/env python3
"""Independently compare NCCU complete county rosters to effective runtime data.

Writes evidence only. Never changes votes or infers identity from aggregate counts.
The input is an export of HistoryLocal's effective snapshots, including supplements.
"""
import argparse
import collections
import hashlib
import json
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup
import backfill_nccu_candidate_profiles as nccu


def run(args):
    cache = Path(args.cache)
    cache.mkdir(parents=True, exist_ok=True)
    sources = {}

    def fetch(url):
        key = hashlib.sha256(url.encode()).hexdigest()
        path = cache / (key + '.html')
        if not path.exists():
            for attempt in range(3):
                try:
                    with urlopen(Request(url, headers={'User-Agent': 'Mozilla/5.0 (Island Palette source audit)'}), timeout=35) as response:
                        content = response.read()
                    path.write_bytes(content)
                    break
                except Exception:
                    if attempt == 2:
                        raise
                    time.sleep(1)
        content = path.read_bytes()
        sources[url] = {'url': url, 'sha256': hashlib.sha256(content).hexdigest()}
        return BeautifulSoup(content.decode('utf-8-sig', errors='replace'), 'lxml')

    nccu.fetch = fetch
    jobs = [(y, cat) for y in args.years for cat in args.categories
            if not (cat in ('EM', 'DM') and y in (2005, 2009))
            and not (cat in ('G', 'H', 'F') and y in (2006, 2010))]
    pages, errors = {}, []
    with ThreadPoolExecutor(max_workers=4) as pool:
        tasks = {pool.submit(nccu.page_urls, y, cat): (y, cat) for y, cat in jobs}
        for task in as_completed(tasks):
            y, cat = tasks[task]
            try:
                urls = task.result()
                pages[y, cat] = urls
                print('Discovered', y, cat, len(urls), flush=True)
                if not urls:
                    errors.append({'year': y, 'category': cat, 'error': 'no county pages discovered'})
            except Exception as exc:
                errors.append({'year': y, 'category': cat, 'error': str(exc)})
    records = collections.defaultdict(list)
    with ThreadPoolExecutor(max_workers=4) as pool:
        tasks = {pool.submit(nccu.extract, url): (y, cat, url)
                 for (y, cat), urls in pages.items() for url in urls}
        for i, task in enumerate(as_completed(tasks), 1):
            y, cat, url = tasks[task]
            try:
                rows = task.result()
                records[y, nccu.OFFICE[cat]].extend(rows)
                if not rows:
                    errors.append({'year': y, 'category': cat, 'url': url, 'error': 'no candidate records'})
            except Exception as exc:
                errors.append({'year': y, 'category': cat, 'url': url, 'error': str(exc)})
            if i % 20 == 0:
                print('Read', i, '/', len(tasks), 'county pages', flush=True)

    snapshots = json.loads(Path(args.snapshots).read_text())
    results = []
    for (year, office), rows in sorted(records.items()):
        snapshot = snapshots[str(year)]
        elections = {e['election_id'] for e in snapshot['elections'] if e['office'] == office}
        districts = {d['contest_id']: d for d in snapshot['contests'] if d['election_id'] in elections}
        actual = collections.defaultdict(list)
        for c in snapshot['candidacies']:
            d = districts.get(c['contest_id'])
            if d:
                actual[nccu.norm(d['county_name'])].append((c, d))
        expected = collections.defaultdict(list)
        for row in rows:
            expected[nccu.norm(row['county'])].append(row)
        for county, candidates in sorted(expected.items()):
            unique, repeated = {}, []
            for row in candidates:
                identity = tuple(row.get(k) for k in ('district', 'name', 'ballot_number', 'votes', 'party', 'gender', 'incumbent', 'elected'))
                if identity in unique:
                    repeated.append(row)
                else:
                    unique[identity] = row
            candidates = list(unique.values())
            aa = actual.get(county, [])
            index = collections.defaultdict(list)
            for c, d in aa:
                index[nccu.norm(c['candidate_name']), int(c['ballot_number'])].append((c, d))
            mapped, unmatched, mismatches = [], [], []
            for row in candidates:
                found = index.get((nccu.norm(row['name']), row['ballot_number']), [])
                # Some NCCU tables omit the Latin suffix of a bilingual name.
                # Require identical Chinese characters, ballot and votes; the
                # district check below still applies. Do not infer the suffix.
                if not found:
                    found = [(c, d) for c, d in aa
                             if int(c['ballot_number']) == row['ballot_number']
                             and c['votes'] == row['votes']
                             and nccu.cjk_name(c['candidate_name']) == nccu.cjk_name(row['name'])
                             and nccu.cjk_name(row['name'])]
                if office == 'township':
                    found = [(c, d) for c, d in found if nccu.same_town(row['district'], d['district_name'])]
                elif office == 'council':
                    number = nccu.district_number(row['district'])
                    if number is not None:
                        found = [(c, d) for c, d in found if nccu.district_number(d['district_name']) == number]
                if len(found) != 1:
                    unmatched.append({'source': row, 'matches': len(found)})
                    continue
                c, d = found[0]
                party = lambda p: '无党籍' if nccu.norm(p).startswith('无党籍') or nccu.norm(p) in ('无', '') else nccu.norm(p)
                expected_fields = [nccu.norm(row['name']), str(row['ballot_number']), party(row['party']), row['gender'], row['incumbent'], row['elected'], row['votes']]
                actual_fields = [nccu.norm(c['candidate_name']), str(int(c['ballot_number'])), party(c.get('party_name')), c.get('gender'), c.get('incumbent_at_election'), c.get('elected_official'), c.get('votes')]
                mapped.append({'id': c['candidacy_id'], 'contest': d['contest_id'], 'expected': expected_fields,
                               'source': row['source']})
                if expected_fields != actual_fields:
                    mismatches.append({'id': c['candidacy_id'], 'expected': expected_fields, 'actual': actual_fields, 'source': row['source']})
            ids = [x['id'] for x in mapped]
            roster_match = (not unmatched and len(ids) == len(set(ids)) == len(aa)
                            and set(ids) == {c['candidacy_id'] for c, _ in aa})
            results.append({'year': year, 'office': office, 'county': county,
                            'expectedCandidates': len(candidates), 'actualCandidates': len(aa),
                            'rosterMatches': roster_match, 'recordsMatch': roster_match and not mismatches,
                            'contestIds': sorted({x['contest'] for x in mapped}),
                            'candidateIds': sorted(ids), 'records': sorted(mapped, key=lambda x: x['id']),
                            'unmatched': unmatched, 'mismatches': mismatches,
                            'repeatedSourceRows': repeated,
                            'sources': sorted({x['source'] for x in candidates})})
    out = {'date': '2026-12-01', 'method': 'NCCU complete county candidate pages; exact county, district, name and ballot matching; independent record comparisons. No vote or identity imputation.',
           'sources': sorted(sources.values(), key=lambda x: x['url']), 'results': results, 'errors': errors}
    Path(args.output).write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(json.dumps({'counties': len(results), 'rostersMatched': sum(r['rosterMatches'] for r in results),
                      'recordsMatched': sum(r['recordsMatch'] for r in results), 'errors': len(errors)}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--snapshots', required=True)
    parser.add_argument('--cache', required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--years', type=int, nargs='+', default=[1998, 2002, 2005, 2006, 2009, 2010, 2014, 2018, 2022])
    parser.add_argument('--categories', nargs='+', default=['G', 'EM', 'H'])
    run(parser.parse_args())
