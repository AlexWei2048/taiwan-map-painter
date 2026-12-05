#!/usr/bin/env python3
"""Check supplied official snapshots against the four archival evidence records."""
import hashlib, html, json, re, subprocess, sys
from pathlib import Path

if len(sys.argv) != 2:
    raise SystemExit('usage: check_mayor_1989_local_winner_evidence.py snapshot-directory')
here = Path(__file__).resolve().parent.parent
d = Path(sys.argv[1])
record = json.loads((here / 'sources/history-expansion/mayor-1989-four-local-winner-evidence.json').read_text())
files = ['hualien.html', 'ner.html', 'tainan.html', 'hsinchu.pdf']
for row, name in zip(record['records'], files, strict=True):
    p = d / name
    if hashlib.sha256(p.read_bytes()).hexdigest() != row['source']['snapshot_sha256']:
        raise ValueError(f'{name} changed: recheck its context before updating the snapshot')
    if name.endswith('.pdf'):
        s = subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(p),'-'],text=True)
        if not re.search(r'第三屆市長選舉\s+78\.12\.02\s+198,937\s+139,340\s+70\.04\s+童勝男當選', s):
            raise ValueError('Hsinchu election row changed')
    else:
        s = re.sub(r'\s+', '', html.unescape(re.sub('<[^>]+>', ' ', p.read_text())))
        required = {'hualien.html':'吳國棟1989年12月20日1993年4月16日11',
                    'ner.html':'並在1989(78年)年成功連任',
                    'tainan.html':'施治明（1952-）曾任臺灣省議會第八屆議員、臺南市議會議員，於1989年由國民黨提名選上臺南市長'}
        if required[name] not in s:
            raise ValueError(f'{name} confirmation context changed')
print('Verified 4 source snapshots and Hsinchu two published turnout fields; no candidate votes extracted')
