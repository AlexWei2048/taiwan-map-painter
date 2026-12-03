#!/usr/bin/env python3
"""Transcribe New Taipei's official table 2-2, keeping exact PDF pages. Run with the official PDF."""
import collections
import hashlib
import json
import pathlib
import re
import subprocess
import sys

URL = 'https://web.cec.gov.tw/api/file/26d9e38c-3ef8-4fda-bafb-7b6860d2ccc0.pdf'
SHA = '5b759e15365e4976318a5e9302910fc0319943d86f72afcdafd9fe4a4767b50f'

def extract(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SHA, 'different PDF needs independent review'
    pages = subprocess.check_output(['pdftotext', '-layout', str(pdf), '-']).decode().split('\f')
    data = collections.defaultdict(lambda: {'votes': {}, 'profile': None})
    for page, text in enumerate(pages, 1):
        title = re.search(r'新北市縣市議員選舉第(\d+)選舉區候選人', text[:270])
        if not title:
            continue
        district = int(title[1])
        assert '115年11月28日' in text[:900]
        # Printed header wraps candidate data across pages; these are ballot numbers, not list positions.
        header = next(line for line in text.splitlines() if re.match(r'\s*行\s+', line))
        numbers = [int(n) for n in re.findall(r'（(\d+)）', header)]
        for line in text.splitlines():
            row = re.fullmatch(r'\s*([\u3400-\u9fff]{1,5}區)\s+([0-9, .]+)\s*', line)
            if not row:
                continue
            town, columns = row[1], row[2].split()
            cell = data[district, town]
            if '.' in columns[-1]:
                # The source carries ballot inventory fields alongside the four statistics we publish.
                valid, invalid, ballots, _, _, _, electors = (int(v.replace(',', '')) for v in columns[-8:-1])
                assert cell['profile'] is None and valid + invalid == ballots <= electors
                cell['profile'] = dict(town=town, registered_voters=electors, ballots_cast=ballots,
                                       valid_votes=valid, invalid_votes=invalid, source_page=page)
                columns = columns[:-8]
            assert len(columns) == len(numbers)
            for number, votes in zip(numbers, columns):
                assert number not in cell['votes']
                cell['votes'][number] = int(votes.replace(',', ''))
    districts = collections.defaultdict(list)
    for (district, _), cell in sorted(data.items()):
        p = cell['profile']
        assert p is not None and sum(cell['votes'].values()) == p['valid_votes']
        districts[district].append({**p, 'numbered_votes': sorted(cell['votes'].items())})
    assert set(districts) == set(range(1, 14)) and len(data) == 87
    assert sum(len(x['numbered_votes']) for profiles in districts.values() for x in profiles) == 614
    return dict(schemaVersion=1, year=2026, source_url=URL, source_sha256=SHA, result_status='provisional',
                contests=[dict(contest_id=f'council:65000:{k:02d}', town_profiles=v) for k,v in districts.items()])

if __name__ == '__main__':
    sys.stdout.write(json.dumps(extract(pathlib.Path(sys.argv[1])), ensure_ascii=False, indent=2) + '\n')
