"""Build and verify the 1998 former Tainan City CEC research addendum.
Run: python verify-cec-geography.py MAIN_CHECKOUT CSV_DIRECTORY > cec-geography.json
"""
import csv
import hashlib
import json
import sys
from pathlib import Path
from urllib.parse import quote

repo, raw = map(Path, sys.argv[1:])
base = 'https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/'
hashes = {
    'elbase.csv':'0eca1daad6edd47d40004532c1cbeb439502957f3add17b78cba75603a2b1ba4',
    'elprof.csv':'f0f5de0ca63d0962c9fe31c8d5bd07964c84f77570408047b74d91796e24cefb',
    'elctks.csv':'317030a89b36b359d22ac37b70e5220ce8c4ca9a00309e5ea8fb711e25a99e88',
}
sources = {}
def load(name):
    file = raw / name
    digest = hashlib.sha256(file.read_bytes()).hexdigest()
    assert digest == hashes[name], name
    sources[name] = {'url':base+quote('1998縣市議員/區域/'+name), 'sha256':digest}
    rows = enumerate(csv.reader(file.open(encoding='utf-8', newline='')), 1)
    return [(i,r) for i,r in rows if r[:2]==['01','021']]

labels = {tuple(r[:5]):(i,r[5]) for i,r in load('elbase.csv')}
fields = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
profiles = {}
for i,r in load('elprof.csv'):
    key = tuple(r[:5])
    assert r[5].strip() == '0' and key not in profiles
    n, title = labels[key]
    counts = dict(zip(fields, (int(r[j]) for j in (9,8,6,7))))
    assert counts['registered_voters']>=counts['ballots_cast']==counts['valid_votes']+counts['invalid_votes']
    profiles[key] = {'geo_key':key, 'label':title, 'elbase_line':n, 'elprof_line':i, **counts}

local = json.loads((repo/'assets/history-local-1998.json').read_text())
overlay = json.loads((repo/'assets/history-council-town-1998.json').read_text())
districts = {c['district_number']:c for c in local['contests'] if c['election_id']=='1998-council' and c['county_name_official']=='臺南市'}
assert sorted(districts)==list(range(1,7))
assert not [r for r in local['townProfiles'] if r['office']=='council' and r['county']=='台南市']
city, = [r for k,r in profiles.items() if int(k[2])==0]
assert tuple(city[k] for k in fields)==(481106,288412,285232,3180)
district=[]
towns=[]
for n,c in sorted(districts.items()):
    d=profiles[('01','021',f'{n:02d}','000','0000')]
    assert all(d[x]==c[x] for x in fields)
    district.append(d)
    children=[r for k,r in profiles.items() if int(k[2])==n and int(k[3])]
    assert len(children)==(2 if n==3 else 1)
    assert all(sum(r[x] for r in children)==d[x] for x in fields)
    for t in children:
        towns.append({**t, 'contest_id':c['contest_id'], 'value_class':'new_split_profile' if n==3 else 'already_available_as_single_area_district_totals'})
assert len(towns)==7
assert all(sum(r[x] for r in district)==city[x] for x in fields)

official = {}
for i,r in load('elctks.csv'):
    if int(r[3]) and not int(r[4]) and not int(r[5]):
        k = (int(r[2]), labels[tuple(r[:5])][1], int(r[6]))
        assert k not in official
        official[k] = int(r[7])

compare={}
for c in overlay['contests']:
    if c['county']!='台南市': continue
    n=int(c['contest_id'].split('第')[-1].split('选')[0])
    for r in c['rows']:
        k=n,r['town_official'],int(r['ballot_number'])
        assert k not in compare
        compare[k]=r['votes']
assert official==compare and len(compare)==103
for t in towns:
    area=int(t['geo_key'][2]),t['label']
    assert sum(v for k,v in official.items() if k[:2]==area)==t['valid_votes']

res={
    'election_date':'1998-01-24','office':'council','county':'原台南市',
    'related_tasks':['f220d1ca16a260ba6bed6e2c','899a19921f2e488cc930a66e'],
    'source_kind':'pinned mirror of CEC election database raw tables',
    'source_index':'https://data.cec.gov.tw/選舉資料庫/votedata.zip',
    'sources':sources,'field_order':fields,'cec_city_profile':city,'cec_district_profiles':district,'cec_town_profiles':towns,
    'current_district_statistics_matches':24,'current_town_candidate_votes_matches':103,
    'new_split_town_statistics':8,
    'yearbook_city':{'url':'https://w3fs.tainan.gov.tw/001/Upload/2/attachment/9370/108/90totalstat.pdf#page=109',
                     'registered_voters':481086,'ballots_cast':288412,'valid_votes':285232,'invalid_votes':3180},
    'decision':'Retain 481106 as CEC operational figure, corroborated internally by CEC direct city, district and town rolls; retain the municipality yearbook 481086 as an unresolved source discrepancy. Do not assign the difference to any area.',
    'limits':'No evidence of updated signed roster. The CEC archive may share the provenance of published district totals. Counts only; no new candidate records, election outcomes, or legal geography inferred.'
}
print(json.dumps(res,ensure_ascii=False,indent=2))
