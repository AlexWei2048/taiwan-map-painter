"""Usage: verify.py history-2026.json PR731-station-voting-statistics.csv.gz [--write]."""
import csv, gzip, hashlib, html, io, json, re, sys, tarfile
from collections import Counter, defaultdict
from decimal import Decimal
from pathlib import Path

here=Path(__file__).resolve().parent
url='https://vote.cec.gov.tw/2026-local/zh-TW/'
main=json.loads(Path(sys.argv[1]).read_bytes())
stats_bytes=Path(sys.argv[2]).read_bytes()
stats={}
for row in csv.DictReader(io.StringIO(gzip.decompress(stats_bytes).decode())):
    if row['office']!='council' or row['ballot'] not in ('plains','mountain') or row['county_code']!='10005':
        continue
    k=row['district_id'],row['town_code'],row['station']
    assert k not in stats
    el,cast,valid,invalid=[int(row[f]) for f in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
    assert el>=cast==valid+invalid
    stats[k]=valid
assert len(stats)==1016 and {s for _,_,s in stats}=={f'{n:04}' for n in range(1,509)}

raw={}
for f in sorted(here.glob('cec-source-*.tar.gz')):
    with tarfile.open(f) as z:
        for m in z.getmembers():
            assert m.isfile() and m.name not in raw
            raw[m.name]=z.extractfile(m).read()
used=set()
def get(p):
    assert p not in used
    used.add(p)
    return raw[p]
def clean(s):
    return ' '.join(html.unescape(re.sub('<[^>]*>','',s)).split())
def tags(tag,s):
    return [clean(x) for x in re.findall(fr'<{tag}\b[^>]*>(.*?)</{tag}>',s,re.S)]
def votes(p, district, town=''):
    s=get(p).decode()
    label=f'苗栗縣 縣議員選舉 第{int(district)}選舉區'
    label+=f"({'平地' if int(district)<=7 else '山地'}原住民)"
    if town: label+=' '+town
    assert re.search(r'<b>(.*?)</b>',s)[1]==label+' 候選人得票數',(p,label)
    assert tags('th',s)==['註記','號次','姓名','性別','得票數','得票率%','推薦之政黨']
    b=re.search(r'<tbody>(.*?)</tbody>',s,re.S)[1]
    out={}
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>',b,re.S):
        mark,n,nm,sex,v,rate,party=tags('td',row)
        assert n.isdigit() and n not in out and re.fullmatch(r'[0-9]+(?:,[0-9]{3})*',v)
        out[n]=(nm,sex,party,int(v.replace(',','')),rate,mark)
    total=sum(x[3] for x in out.values())
    assert out
    for n,(_,_,_,v,rate,_) in out.items():
        assert abs(Decimal(rate)-(Decimal(100)*v/total if total else 0))<Decimal('0.006'),(p,n,rate)
    return out

local={'苗栗市': '苗栗市', '苑裡鎮': '苑里镇', '通霄鎮': '通霄镇', '竹南鎮': '竹南镇', '頭份市': '头份市', '後龍鎮': '后龙镇', '卓蘭鎮': '卓兰镇', '大湖鄉': '大湖乡', '公館鄉': '公馆乡', '銅鑼鄉': '铜锣乡', '南庄鄉': '南庄乡', '頭屋鄉': '头屋乡', '三義鄉': '三义乡', '西湖鄉': '西湖乡', '造橋鄉': '造桥乡', '三灣鄉': '三湾乡', '獅潭鄉': '狮潭乡', '泰安鄉': '泰安乡'}
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','無黨籍及未經政黨推薦':'无党籍','台灣民眾黨':'台湾民众党','時代力量':'时代力量','台灣基進':'台湾基进'}
refs=defaultdict(dict)
for r in main['rows']:
    if r['type']!='council' or r.get('electorate') not in ('plains','mountain') or r['county']!='苗栗县':
        continue
    did=r['candidateId'].rsplit(':',1)[0]
    ref=refs[did,r['level'],r['town']]
    assert r['number'] not in ref
    ref[r['number']]=r
pairs=json.loads((here/'candidate-display-pairs.json').read_bytes())
dc={}; aliases=[]; compared=0
def identity(table):
    return {n:x[:3] for n,x in table.items()}
def counts(table):
    return {n:x[3] for n,x in table.items()}
for j in range(7,9):
    d=f'{j:02}'; did=f'council:10005:{d}'
    p=f"T{2 if j<=7 else 3}/10005{d}0000000000.html"
    data=dc[did]=votes(p,d)
    refs_d=refs[did,'district','']
    assert counts(data)=={n:r['votes'] for n,r in refs_d.items()}
    contest=next(x for x in main['contests'] if x['contest_id']==did)
    assert sum(counts(data).values())==contest['valid_votes']
    for n,(name,g,party,v,_,mark) in data.items():
        r=refs_d[n]; assert (mark in ('◎','●'))==r['elected']; assert g==r['gender'] and parties.get(party,party)==r['party'],(d,n,party,r['party'])
        assert pairs.get(f'{d}:{n}',{}).get('display_name',name)==r['name'],(d,n,name,r['name'])
        if name!=r['name']:
            assert pairs[f'{d}:{n}']['original_name']==name
            aliases.append(f'{d}:{n}')
    compared+=len(refs_d)
assert sorted(aliases)==sorted(pairs)

rows=[]; summaries=[]; seen=set(); sums=defaultdict(Counter); town_compared=0
for line in (here/'inputs.tsv').read_text().splitlines():
    kind,t,town,d,source=line.split('\t')
    ballot=kind.removeprefix('council-')
    assert ballot==('plains' if int(d)<=7 else 'mountain')
    p=source.replace('ST/', 'T2/' if ballot=='plains' else 'T3/')
    did=f'council:10005:{d}'; tc='10005'+t
    b=votes(p,d,town)
    assert identity(b)==identity(dc[did])
    rr=refs[did,'town',local[town]]
    assert counts(b)=={n:r['votes'] for n,r in rr.items()},(p,counts(b),rr)
    assert all(rr[n]['candidateId']==refs[did,'district',''][n]['candidateId'] for n in rr)
    town_compared+=len(rr)
    roster=[f'{int(n):04}' for n in json.loads(get(p.replace('.html','_PS.json')))]
    assert set(roster)=={s for k,c,s in stats if (k,c)==(did,tc)} and len(set(roster))==len(roster)
    sub=Counter()
    for s in roster:
        assert (ballot,s) not in seen
        seen.add((ballot,s))
        path=p[:-9]+s+'.html'
        r=votes(path,d,town)
        assert identity(r)==identity(b)
        assert sum(counts(r).values())==stats[did,tc,s],(path,stats[did,tc,s])
        for n,(name,gender,party,v,rate,_) in r.items():
            sub[n]+=v
            rows.append(dict(election_date='2026-11-28',office='council',ballot=ballot,county_code='10005',county_name='苗栗縣',town_code=tc,town_name=town,district_id=did,station=s,candidate_number=n,candidate_id=rr[n]['candidateId'],candidate_name_raw=name,sex_raw=gender,recommendation_raw=party,votes=v,vote_percent_raw=rate,source_url=url+path))
    assert dict(sub)==counts(b)
    sums[did].update(sub)
    summaries.append(dict(district_id=did,town=town,town_code=tc,stations=len(roster),candidate_votes=dict(sub),source_url=url+p))
assert len(seen)==1016 and len(summaries)==36 and set(raw)==used and len(raw)==1090
assert {b:sum(1 for k,_ in seen if k==b) for b in ('plains','mountain')}=={'plains':508,'mountain':508}
assert {d:dict(v) for d,v in sums.items()}=={d:counts(v) for d,v in dc.items()}
assert sum(stats.values())==sum(r['votes'] for r in rows)==5976
proof=dict(physical_stations=len({s for _,s in seen}),station_ballot_rows=len(seen),town_ballot_subtotals=len(summaries),districts=len(dc),district_candidate_comparisons=compared,town_candidate_comparisons=town_compared,vote_cells=len(rows),explicit_zero_vote_cells=sum(r['votes']==0 for r in rows),valid_votes=5976,source_files=len(raw),turnout_artifact_sha256=hashlib.sha256(stats_bytes).hexdigest(),district_votes={d:counts(v) for d,v in dc.items()},town_subtotals=summaries)
manifest={f:{'url':url+f,'sha256':hashlib.sha256(b).hexdigest()} for f,b in sorted(raw.items())}
buf=io.StringIO(newline='')
w=csv.DictWriter(buf,list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
dest=here/'station-candidate-votes.csv.gz'
if '--write' in sys.argv: dest.write_bytes(gzip.compress(buf.getvalue().encode(),mtime=0))
else: assert gzip.decompress(dest.read_bytes())==buf.getvalue().encode()
for name,value in [('source-manifest.json',manifest),('crosscheck.json',proof)]:
    expected=(json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()
    if '--write' in sys.argv: (here/name).write_bytes(expected)
    else: assert (here/name).read_bytes()==expected
print('PASS', {k:v for k,v in proof.items() if k not in ('district_votes','town_subtotals')})
