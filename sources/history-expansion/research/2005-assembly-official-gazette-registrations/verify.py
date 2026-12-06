"""Run from repo root: python3 <this file>; validates names/ranks without rewriting production."""
import csv
import json
from collections import Counter
from pathlib import Path
def tsv(name):
    with Path(__file__).with_name(name).open() as f:
        return list(csv.DictReader(f,delimiter='\t'))
def groups(rows):
    return {n:[r for r in rows if r['list_number']==str(n)] for n in sorted({int(x['list_number']) for x in rows})}
raw=groups(tsv('miaoli-april29.tsv'))
assert [len(v) for v in raw.values()]==[50,22,4,31,83,26,1,150,3,147,149,20]
final=groups(tsv('cec-final-verified-three-lists.tsv'))
assert {k:len(v) for k,v in final.items()}=={5:83,6:26,7:1}
asset=json.loads(Path('assets/history-national-assembly-2005.json').read_text())
listing={x['number']:x for x in asset['lists']}
cross=[]
for n, rows in final.items():
    assert [int(x['nomination_rank']) for x in rows]==list(range(1,len(rows)+1))
    assert len({x['name_official'] for x in rows})==len(rows)
    assert all(x['gender_as_printed'] in ('男','女') for x in rows)
    winners=[x['name_official'] for x in rows if x['elected_initial_cec']=='true']
    assert winners==[x['name'] for x in listing[n]['members']]
    assert len(winners)==listing[n]['seats']
    for a,b in zip(raw[n],rows,strict=True):
        assert a['rank_in_county_minutes']==b['nomination_rank']
        if a['name']!=b['name_official']:
            cross.append((n,int(b['nomination_rank']),a['name'],b['name_official']))
assert cross==[(5,34,'時龍棣','時龍棟'),(5,45,'葉是民','蔡是民')], cross
assert Counter(x['gender_as_printed'] for rows in final.values() for x in rows)=={'男':78,'女':32}
assert [x['name'] for x in (raw[8][75],raw[10][38])]==['林翠芸','陳元利']
print('PASS: 686 April county transcript entries and 110 final gazette rows; 22 winners match main; 2 name variants retained')
