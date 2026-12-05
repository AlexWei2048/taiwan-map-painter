"""Validate the restricted manual transcription against the checked-out project."""
import argparse
import csv
from collections import Counter
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[3]
load = lambda p: json.loads(p.read_text())
arg = argparse.ArgumentParser()
arg.add_argument('--report-pdf', type=Path)
arg.add_argument('--candidate-pdf', type=Path)
a = arg.parse_args()
e = load(HERE / 'evidence.json')
for file, src in [(a.report_pdf,'chiayi_2014'),(a.candidate_pdf,'chiayi_2022_candidate_statement')]:
    if file:
        assert hashlib.sha256(file.read_bytes()).hexdigest() == e['sources'][src]['sha256']
proj = load(ROOT / 'assets/history-local-2014.json')
c = {r['contest_id']:r for r in proj['contests'] if r['county_id']=='嘉义市'}
base = {(x['contest_id'],int(x['ballot_number'])):x for x in proj['candidacies'] if x['contest_id'] in c}
keys = {('mayor',0):'2014-mayor:嘉义市:regional:嘉义市',
        ('council',1):'2014-council:嘉义市:regional:第1选举区',
        ('council',2):'2014-council:嘉义市:regional:第2选举区'}
assert len(base)==40
got, winner, vote, women = set(),Counter(),Counter(),Counter()
with (HERE / '2014-returns.tsv').open() as t:
    for r in csv.DictReader(t,delimiter='\t'):
        g = (r['office'],int(r['district']))
        k=(keys[g],int(r['number']))
        assert k not in got
        got.add(k)
        x=base[k]
        nom=r['nomination_as_printed'] if r['nomination_as_printed']!='無' else '無黨籍及未經政黨推薦'
        assert (x['candidate_name_official'],x['gender'],x['party_name_official'],x['votes'],x['elected_official']) == (r['name'],r['gender'],nom,int(r['votes']),r['elected']=='1'),(r,x)
        if r['elected']=='1':
            winner[g]+=1
            women[g]+=r['gender']=='女'
        vote[g]+=int(r['votes'])
assert got==set(base)
r = e['decisions']['2014-11-29']
fields=r['turnout_columns'][:4]
t=r['turnout']
for k in ('mayor','council'):
    assert [x+y for x,y in zip(t[k+'_east'],t[k+'_west'])]==t[k+'_all']
for vals in t.values():
    n,b,v,i,d = vals
    assert n>=b+d and b==v+i
for g,n in [(('mayor',0),'mayor_all'),(('council',1),'council_east'),(('council',2),'council_west')]:
    x=c[keys[g]]
    assert [x[f] for f in fields]==t[n][:4] and vote[g]==x['valid_votes'] and winner[g]==x['seats']
town=t['mayor_east'][:4],t['mayor_west'][:4]
for i,(d,s) in enumerate([('东区','east'),('西区','west')]):
    x,=[x for x in proj['townProfiles'] if x['office']=='mayor' and x['county']=='嘉义市' and x['town']==d]
    assert [x[f] for f in fields]==town[i]
    rows=[f for f in proj['rows'] if f['type']=='mayor' and f['county']=='嘉义市' and f['level']=='town' and f['town']==d]
    vals=r['mayor_by_ballot_number_1_to_6'][s]
    assert [x['votes'] for x in sorted(rows,key=lambda x:int(x['number']))]==vals
    assert x['valid_votes']==sum(vals)
assert [x+y for x,y in zip(r['mayor_by_ballot_number_1_to_6']['east'],r['mayor_by_ballot_number_1_to_6']['west'])] == [base[keys['mayor',0],n]['votes'] for n in range(1,7)]
for row in r['council_districts']:
    g=('council',row['number'])
    x=c[keys[g]]
    assert x['seats']==row['seats'] and (x['reserved_seats'] in (None,row['women_reserved_seats']))
    assert women[g]==row['reported_women_elected']
    assert x['scope_names']==[row['scope'].replace('東','东').replace('區','区')]
    print(row['number'], x['reserved_seats'], row['women_reserved_seats'])
print('Verified 40 candidates, 12 district candidate votes, reported totals and two ordinance quotas.')
