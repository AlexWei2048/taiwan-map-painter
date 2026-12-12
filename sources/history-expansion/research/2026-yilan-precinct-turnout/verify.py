"""Replay CEC statistics from preserved HTML. Usage: verify.py history-2026.json pr695-evidence.json."""
from collections import Counter, defaultdict
from decimal import Decimal
import csv, gzip, hashlib, html, io, json, re, sys, tarfile
from pathlib import Path

ROOT=Path(__file__).resolve().parent
BASE='https://vote.cec.gov.tw/2026-local/zh-TW/'
KEYS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
FIELDS=('magistrate','townshipChief','councilRegional','councilPlains','councilMountain')
ZH=dict(zip(range(10,121,10),['宜蘭市','羅東鎮','蘇澳鎮','頭城鎮','礁溪鄉','壯圍鄉','員山鄉','冬山鄉','五結鄉','三星鄉','大同鄉','南澳鄉']))
CN=dict(zip(range(10,121,10),['宜兰市','罗东镇','苏澳镇','头城镇','礁溪乡','壮围乡','员山乡','冬山乡','五结乡','三星乡','大同乡','南澳乡']))
TITLE=['縣長選舉','鄉鎮市長選舉','縣議員選舉','縣議員選舉','縣議員選舉']
SUFFIX=['','','','(平地原住民)','(山地原住民)']
BALLOTS=('mayor','township','council-regional','council-plains','council-mountain')

def plain(s):
    return ' '.join(html.unescape(re.sub(r'<[^>]*>','',s)).split())
def n(s):
    assert re.fullmatch(r'\d+(?:,\d{3})*',s), s
    return int(s.replace(',',''))
def cells(s, tag):
    return [plain(q) for q in re.findall(fr'<{tag}\b[^>]*>(.*?)</{tag}>',s,re.S)]
def write(name, x):
    q=ROOT/name
    if '--write' in sys.argv: q.write_bytes(x.encode())
    else: assert q.read_bytes()==x.encode(),name
def dump(x): return json.dumps(x,ensure_ascii=False,indent=2)+'\n'
def ck_4(row):
    s,v,e,u=map(n,row[1:5])
    assert s>=v==e+u
    rate=Decimal(row[5])
    assert abs(rate-(Decimal(100)*v/s if s else 0))<Decimal('0.006')
    return (s,v,e,u)
def total(target,k,vals):
    for i,v in enumerate(vals): target[k][i]+=v

main=json.loads(Path(sys.argv[1]).read_bytes())
prior=Path(sys.argv[2]).read_bytes()
before=json.loads(prior)
assert before['countyCode']=='10002' and before['electionDate']=='2026-11-28'
prior_sha=hashlib.sha256(prior).hexdigest()
roster={p[0]:p for p in before['precincts']}
assert set(roster)==set(range(1,437)) and len(before['precincts'])==436
with tarfile.open(ROOT/'official-cec-fragments.tar.gz') as tf:
    raw={m.name.removeprefix('./'):tf.extractfile(m).read() for m in tf.getmembers() if m.isfile()}
rows=[];subs=[];diff=[];aggregate=defaultdict(lambda:[0]*4);county=defaultdict(lambda:[0]*4)
main_cmp=0; stationsets=defaultdict(set); manifest={}; observed=Counter(); town_days={}
keys={r['contest_id']:r for r in main['contests'] if r['county_name']=='宜兰县'}
ptown={r['town']:r for r in main['townProfiles'] if r['county']=='宜兰县' and r['office']=='mayor'}
for ballot, town, zh, y, file in csv.reader((ROOT/'inputs.tsv').read_text().splitlines(),delimiter='\t'):
    i=BALLOTS.index(ballot); t=int(town)
    assert zh==ZH[t]
    s=raw[file].decode()
    title=plain(re.search(r'<b>(.*?)</b>',s).group(1))
    district=f'第{int(y)}選舉區{SUFFIX[i]} ' if i>=2 else ''
    assert title==f'宜蘭縣 {TITLE[i]} {district}{zh} 選舉概況', (title,i)
    assert cells(s,'th')==['投票所','選舉人數','投票數','有效票數','無效票數','投票率%']
    tbody=re.search(r'<tbody>(.*?)</tbody>',s,re.S).group(1)
    rr=[cells(r,'td') for r in re.findall(r'<tr\b[^>]*>(.*?)</tr>',tbody,re.S)]
    assert rr[0][0]=='總計'
    actual=ck_4(rr[0])
    expected_ids={s for s,r in roster.items() if r[1]==zh}
    actual_ids=set()
    contest=('mayor:10002' if i==0 else f'township:10002:10002{town}' if i==1 else f'council:10002:{y}')
    sub=[0]*4
    manifest[file]={'url':BASE+file,'sha256':hashlib.sha256(raw[file]).hexdigest(),'title':title}
    for r in rr[1:]:
        assert re.fullmatch(r'\d{4}',r[0])
        src=int(r[0])
        assert src not in actual_ids and src not in stationsets[ballot]
        actual_ids.add(src); stationsets[ballot].add(src)
        z=ck_4(r)
        assert roster[src][1]==zh
        old=roster[src][before['columns'].index(FIELDS[i])]
        observed[ballot]+=1
        if old!=z[0]:
            diff.append(dict(ballot=ballot,station=r[0],town=zh,pre_election=old,final=z[0],source_url=BASE+file))
        for j,c in enumerate(z): sub[j]+=c
        rows.append(dict(election_date='2026-11-28',county_code='10002',county_name='宜蘭縣',office='council' if i>=2 else ballot,ballot=ballot.removeprefix('council-') if i>=2 else 'regional',
                         town_code='10002'+town,town_name=zh,district_id=contest,station=r[0],**dict(zip(KEYS,z)),turnout_percent_raw=r[5],source_url=BASE+file))
    assert sub==list(actual) and actual_ids==expected_ids, (ballot,zh,sorted(expected_ids-actual_ids), sorted(actual_ids-expected_ids), len(rr))
    if ballot=='mayor':
        assert actual==tuple(ptown[CN[t]][k] for k in KEYS)
        main_cmp+=4
    total(aggregate,contest,actual)
    total(county,ballot,actual)
    town_days[ballot,CN[t]]=actual
    subs.append(dict(ballot=ballot,town=zh,town_code='10002'+town,district_id=contest,stations=len(actual_ids),**dict(zip(KEYS,actual)),source_url=BASE+file))
for k,v in aggregate.items():
    assert v==[keys[k][f] for f in KEYS],(k,v)
    main_cmp+=4
assert len(aggregate)==26 and all(len(s)==436 for s in stationsets.values())
assert len(manifest)==len(raw)==60 and len(rows)==2180 and len(stationsets)==5
rsv=defaultdict(int)
for r in main['rows']:
    if r['county']!='宜兰县' or r['level']!='town' or not r['town']: continue
    b=r['type']+('-'+r['electorate'] if r['type']=='council' else '')
    rsv[b,r['town']]+=r['votes']
for k,v in rsv.items():
    if k in town_days: assert v==town_days[k][2],(k,v,town_days[k])
zero_groups=Counter((r['office'],r['ballot']) for r in rows if r['registered_voters']==0)
f=io.StringIO(newline='')
w=csv.DictWriter(f,list(rows[0]),lineterminator='\n'); w.writeheader(); w.writerows(rows)
proof=dict(county_totals={k:dict(zip(KEYS,v)) for k,v in county.items()},town_subtotals=subs,main_verified_stat_fields=main_cmp,main_town_candidate_aggregate_comparisons=len(set(rsv)&set(town_days)),rows=len(rows),new_fields_excluding_prior_electorates=3*len(rows),pre_election_fields_compared=len(rows),pre_election_source_sha256=prior_sha,pre_election_differences=diff,zero_electorate_groups={':'.join(k):v for k,v in zero_groups.items()})
data=f.getvalue().encode()
csvfile=ROOT/'station-voting-statistics.csv.gz'
if '--write' in sys.argv: csvfile.write_bytes(gzip.compress(data,mtime=0))
else: assert gzip.decompress(csvfile.read_bytes())==data
write('crosscheck.json',dump(proof));write('source-manifest.json',dump(manifest))
print('PASS', {k:v for k,v in proof.items() if k not in ('town_subtotals','pre_election_differences')}, 'registered differences:',len(diff),diff[:8])
