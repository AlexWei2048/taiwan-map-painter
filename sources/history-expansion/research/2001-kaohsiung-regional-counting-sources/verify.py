"""From repo root: python path/verify.py official-votedata.zip."""
import collections
import csv
import hashlib
import io
import json
import pathlib
import re
import subprocess
import sys
import zipfile

here = pathlib.Path(__file__).resolve().parent
with open(sys.argv[1], 'rb') as f:
    assert hashlib.file_digest(f,'sha256').hexdigest() == '84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'
z = zipfile.ZipFile(sys.argv[1])
base = 'votedata/votedata/voteData/5屆立委/區域/'
def source(table):
    return ((i,list(map(str.strip,r))) for i,r in enumerate(csv.reader(io.StringIO(z.read(base+table+'.csv').decode('utf-8-sig'))),1))
data = json.loads(subprocess.check_output(['node','-e',"""
const fs=require('node:fs'), l=require('./history-legislative.js');
const t=require('./assets/history-legislative-turnout-2001.json').ballots.regional;
const fetcher=async u=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(u.split('?')[0]))});
l.load(2001,fetcher).then(d=>console.log(JSON.stringify({profiles:t,rows:d.rows,cands:d.candidacies,contests:d.contests}))).catch(e=>{console.error(e);process.exitCode=1});
"""]))
sc = collections.defaultdict(dict)
for i,r in source('elctks'):
    if r[:3] == ['02','000','01']:
        key = tuple(r[3:6])
        assert int(r[6]) not in sc[key]
        sc[key][int(r[6])] = (i,int(r[7]))
profiles = {tuple(r[3:6]):(i,int(r[6])) for i,r in source('elprof') if r[:3]==['02','000','01']}
assert set(sc)==set(profiles) and len(sc)==676
assert all(len(v)==17 for v in sc.values())
assert [(k,profiles[k][1]-sum(v for _,v in rr.values())) for k,rr in sc.items() if profiles[k][1]!=sum(v for _,v in rr.values())] == [
    (('006','0000','0'),9),(('006','0241','0'),9)]
stations = [k for k in sc if k[-1]!='0']
assert len(stations)==428
assert sum(sc[k][4][1] for k in stations)==4168
scopes = [(('006','0000','0'),(1555,175),(73,14267)),(('006','0241','0'),(29955,16),(1100,1370)),
          (('006','0241','427'),(181200,16),None),(('006','0241','428'),(181201,9),None)]
for k,v,p in scopes:
    assert sc[k][4]==v
    if p: assert profiles[k]==p
assert sum(profiles[k][1] for k in stations)==390190
city = {(r['level'],r['town']):r['votes'] for r in data['rows'] if r['county']=='高雄市' and r['district']=='高雄市第1选区' and r['name']=='林锦煌'}
assert city['town','旗津区']==184 and city['district','']==4168

with (here/'county-printed-p8.csv').open() as f:
    printed = list(csv.DictReader(f))
names = [r['raw_area'] for r in printed]
simple = json.loads(subprocess.check_output(['node','-e',"""
const c=require('./assets/opencc.js').Converter({from:'t',to:'cn'});
console.log(JSON.stringify(JSON.parse(require('node:fs').readFileSync(0,'utf8')).map(c)));
"""],input=json.dumps(names,ensure_ascii=False),text=True))
ballots = ('17','18','19')
fields = ('registered','cast','valid','invalid','issued_not_cast','issued',*(f'ballot_{x}' for x in ballots))
pfs = data['profiles']
towns = {r['town']:r for r in data['rows'] if r['electorate']=='regional' and r['county']=='高雄县' and r['level']=='town'}
assert len(towns)==27==len(printed)-1
rv = {(r['town'],str(r['number'])):r['votes'] for r in data['rows'] if r['electorate']=='regional' and r['county']=='高雄县' and r['level']=='town'}
ct = {str(r['ballot_number']):r['votes'] for r in data['cands'] if ':regional:高雄县:' in r['contest_id']}
assert len(ct)==19
for ix,(area,r) in enumerate(zip(simple,printed)):
    values = {k:int(r[k]) for k in fields}
    fields4 = [values[k] for k in fields[:4]]
    assert values['valid']+values['invalid']==values['cast']
    assert values['cast']+values['issued_not_cast']==values['issued']
    assert fields4==(pfs['county']['高雄县'] if ix==0 else pfs['town']['高雄县'][area]), (area,fields4)
    for b in ballots:
        expected = ct[b] if ix==0 else rv[area,b]
        assert values['ballot_'+b]==expected, (area,b,values['ballot_'+b],expected)
for k in fields: assert int(printed[0][k])==sum(int(r[k]) for r in printed[1:])
print('County: 112 turnout values and 84 candidate counts match; city: 428 precincts, 4168 candidate votes; runtime already corrected.')

# Recheck every regional district total against actual runtime, not the raw JSON.
raw_areas = {tuple(r[:2]):r[5] for _,r in source('elbase') if r[2:5]==['00','000','0000']}
keys=list(raw_areas)
converted=json.loads(subprocess.check_output(['node','-e',"""
const c=require('./assets/opencc.js').Converter({from:'t',to:'cn'});
console.log(JSON.stringify(JSON.parse(require('node:fs').readFileSync(0,'utf8')).map(c)));
"""],input=json.dumps([raw_areas[k] for k in keys],ensure_ascii=False),text=True))
counties=dict(zip(keys,converted))
by_county=collections.defaultdict(list)
for c in data['contests']:
    if c['electorate']=='regional': by_county[c['county_name']].append(c)
official={}
for _,r in source('elctks'):
    if r[2]=='00' or r[3:6]!=['000','0000','0']: continue
    group=by_county[counties[tuple(r[:2])].replace('臺','台')]
    if len(group)>1:
        group=[g for g in group if re.search(f'第0?{int(r[2])}选',g['district_name'])]
    g,=group
    k=(g['contest_id'],int(r[6]))
    assert k not in official
    official[k]=int(r[7])
runtime={(r['contest_id'],int(r['ballot_number'])):r['votes'] for r in data['cands']
    if ':regional:' in r['contest_id']}
assert len(official)==len(runtime)==434
assert official==runtime,[(k,v,runtime.get(k)) for k,v in official.items() if v!=runtime.get(k)]
print('All 434 regional election totals match the CEC district-level release.')
