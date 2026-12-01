#!/usr/bin/env python3
"""Apply only the evidence-backed 2004 Taipei mountain vote-profile permutation.
Preserve raw row vectors in the dated evidence file. No interpolation or new votes.
Also verify the 2008 Lienchiang newspaper electorate and candidate totals.
"""
import json
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
def read(p): return json.loads((ROOT/p).read_text(encoding='utf-8'))
def write(p,d): (ROOT/p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
ev=read('reports/historical-three-axis-followup-20261201.json')
p04='assets/history-legislative-2004.json'
pt='assets/history-legislative-turnout-2004.json'
s,t=read(p04),read(pt)
ballot='mountain'; county='台北市'
records=ev['taipei2004']['mappings']
selected=[r for r in s['rows'] if r.get('level')=='town' and r.get('county')==county and r.get('electorate')==ballot]
assert len(selected)==108, f'Expected 12 districts x 9 candidates, found {len(selected)}'
index={(r['town'],int(r['number'])):r for r in selected}
assert len(index)==108
profiles=t['ballots'][ballot]['town'][county]
def votes(d): return [index[d,n]['votes'] for n in range(1,10)]
assert set(profiles)==set(ev['taipei2004']['oldVectors'])
assert t['ballots'][ballot]['county'][county]==ev['taipei2004']['profileCounty']
assert set(r['dest'] for r in records)==set(r['source'] for r in records)
for d,v in ev['taipei2004']['oldVectors'].items():
    if d not in {x['dest'] for x in records}: assert votes(d)==v
def totals(): return [sum(votes(d)[i] for d in profiles) for i in range(9)]
def four(): return [sum(x[i] for x in profiles.values()) for i in range(4)]
before=totals(); assert four()==ev['taipei2004']['profileCounty']
countyrows=[r for r in s['rows'] if r.get('level')=='county' and r.get('county')==county and r.get('electorate')==ballot]
assert len(countyrows)==9
assert before==[r['votes'] for r in sorted(countyrows,key=lambda r:int(r['number']))]
# Prevalidate both files as a single pair; idempotent, fail closed on unexpected source.
old=all(votes(x['dest'])==x['oldVotes'] and profiles[x['dest']]==x['old'] for x in records)
new=all(votes(x['dest'])==x['newVotes'] and profiles[x['dest']]==x['proposed'] for x in records)
assert old or new, 'Unexpected current 2004 data: no files changed'
if old:
    for x in records:
        d=x['dest']
        for i,v in enumerate(x['newVotes'],1): index[d,i]['votes']=v
        profiles[d]=x['proposed']
assert totals()==before and four()==ev['taipei2004']['profileCounty']
assert all(sum(votes(d))==p[2] and p[0]>=p[1] and p[1]==p[2]+p[3] for d,p in profiles.items())
assert all(votes(x['dest'])==x['newVotes'] for x in records)
# Check 2008 against contemporary local election reporting before writing any files.
s08=read('assets/history-legislative-2008.json')
t08=read('assets/history-legislative-turnout-2008.json')['ballots']['regional']
m=ev['matsu2008']; c='连江县'
assert t08['county'][c]==m['county']
for d,expected in m['towns'].items():
    assert t08['town'][c][d][0]==expected['electorate']
    a=sorted([r for r in s08['rows'] if r.get('level')=='town' and r.get('county')==c and r.get('town')==d and r.get('electorate')=='regional'],key=lambda r:int(r['number']))
    assert [r['votes'] for r in a]==expected['votes'], (d,a)
assert [sum(d['votes'][i] for d in m['towns'].values()) for i in range(3)]==m['countyVotes']
if old:
    t.setdefault('audit',{}).setdefault('mountain',{})['taipeiGeographicCorrection']={'source':'reports/historical-three-axis-followup-20261201.json','method':'NCCU candidate vote fingerprints identify a seven-town permutation; original CEC four-field profiles follow full row; electorate not independently certified','mappings':records}
    write(p04,s);write(pt,t)
print('2004: 7 district profiles, 63 candidate rows reconciled; county totals unchanged. 2008: 4 electorates and 12 candidate counts matched.')
