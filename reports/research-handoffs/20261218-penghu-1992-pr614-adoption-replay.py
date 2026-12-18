#!/usr/bin/env python3
"""Read-only replay of Penghu PR #614 as published by #1072."""
import csv
from hashlib import sha256
import json
from pathlib import Path
import sys

def read(path):
    return json.loads(Path(path).read_text())

base = Path(sys.argv[1])
original = Path(sys.argv[2])
p = base/'sources/history-expansion/research'
a = read(p/'1992-penghu-legislative-stations-first/evidence.json')
b = read(p/'1992-penghu-legislative-stations-second/evidence.json')
d = read(p/'1992-penghu-legislative-roads-bridges/evidence.json')
public = read(base/'assets/historical-election-returns/1992-penghu-legislative-regional-partial.json')
formal = read(base/'assets/history-legislative-1992-local.json')
for name, evidence in [('press.jpg',a),('magazine.jpg',d)]:
    assert sha256((original/name).read_bytes()).hexdigest()==evidence['source']['sha256']

townmap = {'白沙鄉':'白沙乡','西嶼鄉':'西屿乡','望安鄉':'望安乡','七美鄉':'七美乡'}
assert public['countyCoverage']=='partial'
assert [int(z['station']) for z in public['precincts']]==list(range(66,108))
assert [z['station'] for z in a['stations']]==list(range(66,108))
new=b['staged_prior']['revision']
assert (new['station'],new['candidate_number'],new['old_transcription'],new['new_transcription'])==(66,3,22,21)
with (p/'1992-penghu-legislative-roads-bridges/station-comparison.csv').open(newline='') as f:
    magazine={int(z[0]):[int(n) for n in z[3:]] for z in list(csv.reader(f))[1:]}
for old,released in zip(a['stations'],public['precincts']):
    votes=old['votes'][:]
    if old['station']==66:
        assert votes==[167,120,22]
        votes[2]=21
    assert townmap[old['town']]==released['town']
    assert votes==released['votes']==magazine[old['station']]
    assert released['scope']=='polling-place-only'
t={z[0]:z[1] for z in next(z for z in formal['ballots']['regional']['districts'] if z['county']=='澎湖县')['towns']}
for town in townmap.values():
    rows=[z['votes'] for z in public['precincts'] if z['town']==town]
    assert [sum(z) for z in zip(*rows)]==t[town]
assert a['district_total_printed']==[19114,20641,4644] and d['county_printed']==[19108,20641,4644]
print('42 polling stations, 126 existing candidate cells, corrected reading only at 0066/3; county variant remains outside scope')
