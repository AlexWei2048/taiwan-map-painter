"""Reproduce the city-chronicle evidence; only writes with --write."""
import csv
import hashlib
import json
import sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
ARCHIVE='national-assembly-'
def load(name):
    return json.loads((ROOT/(ARCHIVE+name+'.json')).read_text())
def csv_rows(name, header, data):
    exact=[[str(y) if y is not None else '' for y in x] for x in [header,*data]]
    p=HERE/name
    if '--write' in sys.argv:
        with p.open('w',newline='',encoding='utf-8') as f:
            csv.writer(f,lineterminator='\n').writerows(exact)
    else:
        with p.open(newline='',encoding='utf-8') as f:
            assert list(csv.reader(f))==exact

REG_NAMES='郭方修 呂學樟 蔡仁堅 張一熙 任富勇 謝治'.split()
REG_VOTES=(16233,18395,40309,36275,20138,4143)
REG_CITY=(207786,137964,135493,2471)
REG_DISTRICTS={
    '東區':((6125,12839,17137,19510,7347,2333),(100028,66440,65291,1149),'add_balanced'),
    '北區':((6835,4031,16328,14035,6999,1336),(76477,50487,49568,919),'hold_candidate_subtotal_conflict'),
    '香山區':((3265,1525,6844,2730,5792,474),(31281,21037,20643,403),'hold_candidate_and_ballot_subtotal_conflicts')}
MINORITY=[
    (1991,'plains','張有德 林榮輝 林正二 林忠信',(5,31,15,8)),
    (1991,'mountain','江吉明 孔欽海 翁文德 謝正福 陳正德',(13,7,33,5,10)),
    (1996,'plains','廖國棟 胡大衛 林忠信 張政治 李金利 謝中光 楊仁煌',(55,12,22,10,10,1,50)),
    (1996,'mountain','林益隆 吳文明 華阿水 李繼生 馮寶成',(77,30,25,15,9))]
STATS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
STATUS_1996='add_reporting_votes_without_printed_valid_ballot_total'
v=[]; s=[]
def stats(year,ballot,town,values,page,table,status):
    s.extend([year,ballot,town,f,x,page,table,status] for f,x in zip(STATS,values) if x is not None)
j=next(x for x in load('1991-five-counties-secondary-staging')['districts'] if x['county']=='新竹市')
assert j['townReturns'] is None
assert tuple(j['statistics'][f] for f in STATS)==REG_CITY
assert [(x['name'],x['votes'],x['elected']) for x in j['candidates']]==list(zip(REG_NAMES,REG_VOTES,[False,True,True,True,True,False]))
assert sum(REG_VOTES)==REG_CITY[2] and REG_CITY[1]==sum(REG_CITY[2:])
for town,(votes,profile,status) in REG_DISTRICTS.items():
    for n,(name,number) in enumerate(zip(REG_NAMES,votes),1):
        v.append([1991,'regional',town,n,name,name,number,845,'4-5',status])
    stats(1991,'regional',town,profile,845,'4-5',status)
assert [sum(z[0])-z[1][2] for z in REG_DISTRICTS.values()]==[0,-4,-13]
assert [z[1][1]-sum(z[1][2:]) for z in REG_DISTRICTS.values()]==[0,0,-9]
assert tuple(sum(x) for x in zip(*(z[0] for z in REG_DISTRICTS.values())))==(16225,18395,40309,36275,20138,4143)
assert tuple(sum(x) for x in zip(*(z[1] for z in REG_DISTRICTS.values())))==(207786,137964,135502,2471)

m91={k:[c for c in load('1991-east-islands-minority-secondary-staging')['minorityChecks'] if c['ballot']==k] for k in ('plains','mountain')}
m96={b['ballot']:b['candidates'] for b in load('1996-minority-raw-reconciled')['ballots']}
for year,ballot,names,votes in MINORITY:
    baseline=m91[ballot] if year==1991 else m96[ballot]
    nkey='stagedName' if year==1991 else 'name'
    assert len(names.split())==len(votes)==len(baseline)
    for n,(name,number,b) in enumerate(zip(names.split(),votes,baseline),1):
        assert n==b['number']
        assert name==b[nkey] or (year,ballot,n,name,b[nkey])==(1996,'mountain',1,'林益隆','林益陸')
        v.append([year,ballot,'',n,name,b[nkey],number,846 if year==1991 else 851,
                  '4-7' if year==1991 else '4-13',
                  'add_balanced' if year==1991 else ('hold_name_variant' if name!=b[nkey] else STATUS_1996)])
assert [sum(x[-1]) for x in MINORITY]==[59,68,160,156]
for k,p in [('plains',(180,62,59,3)),('mountain',(185,70,68,2))]:
    assert p[0]>=p[1]==sum(p[2:])
    assert p[2]==sum(next(x[-1] for x in MINORITY if x[0]==1991 and x[1]==k))
    stats(1991,k,'',p,845,'4-6','add_balanced')
for ballot,values in [('plains',(58,119,90,267)),('mountain',(121,76,75,272))]:
    assert sum(values[:3])==values[3]
    for town,reg in zip(('東區','北區','香山區',''),values):
        stats(1996,ballot,town,(reg,None,None,None),851,'4-12','add_registered_only')
assert sum([267,272])==539
assert {x[-1]:sum(y[-1]==x[-1] for y in v) for x in v}=={
    'add_balanced':15,'hold_candidate_subtotal_conflict':6,'hold_candidate_and_ballot_subtotal_conflicts':6,
    STATUS_1996:11,'hold_name_variant':1}
csv_rows('local-votes.csv',['year','electorate','town','ballot_number','name_printed','baseline_name','votes_printed','page','table','status'],v)
csv_rows('local-statistics.csv',['year','electorate','town','field','value_printed','page','table','status'],s)
if len(sys.argv)>1 and sys.argv[-1]!='--write':
    orig=Path(sys.argv[-1])
    for rec in json.loads((HERE/'source-evidence.json').read_text())['source']['scans']:
        blob=(orig/rec['filename_for_reproduction']).read_bytes()
        assert blob[:2]==b'\xff\xd8' and blob[-2:]==b'\xff\xd9'
        assert hashlib.sha256(blob).hexdigest()==rec['sha256']
print(f'{len(v)} local candidate cells; {len(s)} printed statistic cells; all expected discrepancies preserved')
