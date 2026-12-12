"""Reproduce Yilan plains and mountain council station votes.
Usage: verify.py history-2026.json pr713-station-voting-statistics.csv.gz [--write]
"""
import csv,gzip,hashlib,html,io,json,re,sys,tarfile
from collections import defaultdict,Counter
from decimal import Decimal
from pathlib import Path
HERE=Path(__file__).resolve().parent
URL="https://vote.cec.gov.tw/2026-local/zh-TW/"
TOWNS=["宜蘭市","羅東鎮","蘇澳鎮","頭城鎮","礁溪鄉","壯圍鄉","員山鄉","冬山鄉","五結鄉","三星鄉","大同鄉","南澳鄉"]
LOCAL=["宜兰市","罗东镇","苏澳镇","头城镇","礁溪乡","壮围乡","员山乡","冬山乡","五结乡","三星乡","大同乡","南澳乡"]
HEADER=["註記","號次","姓名","性別","得票數","得票率%","推薦之政黨"]

def clean(x): return ' '.join(html.unescape(re.sub('<[^>]*>','',x)).split())
def cells(s,tag): return [clean(x) for x in re.findall(fr'<{tag}\b[^>]*>(.*?)</{tag}>',s,re.S)]
def data(b,town,y):
    literal = "平地原住民" if y=="11" else "山地原住民"
    s=b.decode()
    title=clean(re.search(r'<b>(.*?)</b>',s).group(1))
    assert title==f'宜蘭縣 縣議員選舉 第{int(y)}選舉區({literal}) {town} 候選人得票數',title
    assert cells(s,'th')==HEADER, cells(s,'th')
    body=re.search(r'<tbody>(.*?)</tbody>',s,re.S).group(1)
    rows={}
    for item in re.findall(r'<tr\b[^>]*>(.*?)</tr>',body,re.S):
        mark,k,name,sex,num,rate,party=cells(item,'td')
        assert k.isdigit() and k not in rows and re.fullmatch(r'\d+(?:,\d{3})*',num)
        rows[k]=(name,sex,party,int(num.replace(',','')),rate,mark)
    return rows

raw={}
for part in sorted(HERE.glob('cec-source-*.tar.gz')):
    with tarfile.open(part) as f:
        for q in f.getmembers():
            if not q.isfile(): continue
            k=q.name.removeprefix('./')
            assert k not in raw
            raw[k]=f.extractfile(q).read()

parent_bytes=Path(sys.argv[2]).read_bytes()
p={}
for row in csv.DictReader(io.StringIO(gzip.decompress(parent_bytes).decode())):
    if row['office']=='council' and row['ballot'] in ('plains','mountain'):
        k=row['ballot'],row['town_code'],row['station']
        assert k not in p
        p[k]=int(row['valid_votes'])
assert len(p)==872 and {s for _,_,s in p}=={f'{i:04}' for i in range(1,437)}
main=json.loads(Path(sys.argv[1]).read_bytes())
formal=[r for r in main['rows'] if r['type']=='council' and r['electorate'] in ('plains','mountain') and r['county']=='宜兰县']
name_display={'陳傑麟':'陈杰麟','李勝雄':'李胜雄','孫湯玉惠 aly saku':'孙汤玉惠 aly saku','沈志弘':'沈志弘','曹天民':'曹天民'}
aliases=[]
staged=[]; subtotals=[]; seen=set(); use=set(); county=0; town_candidate_count=0
district_sums=defaultdict(Counter)
party_names={'親民黨':'亲民党','中國國民黨':'中国国民党','民主進步黨':'民主进步党','無黨籍及未經政黨推薦':'无党籍','時代力量':'时代力量','勞動黨':'劳动党','台灣民眾黨':'台湾民众党','正神名黨':'正神名党'}
for kind, j in [(k,j) for k in ('plains','mountain') for j in range(1,13)]:
    zh,local=TOWNS[j-1],LOCAL[j-1]
    town=f'{j*10:03}'
    tc='10002'+town
    y='11' if kind=='plains' else '12' if j in (1,4,5,6,7,10,11) else '13'
    prefix=f'{"T2" if kind=="plains" else "T3"}/10002{y}{town}000'
    ip=prefix+'0000_PS.json'
    vp=prefix+'0000.html'
    roster=[f'{int(k):04}' for k in json.loads(raw[ip])]
    use.update([ip,vp])
    assert set(roster)=={s for b,c,s in p if b==kind and c==tc} and len(roster)==len(set(roster))
    dom=data(raw[vp],zh,y)
    contest='council:10002:'+y
    refs={r['number']:r for r in formal if r['level']=='town' and r['town']==local and r['electorate']==kind}
    assert refs and all(r['candidateId'].startswith(contest+':') for r in refs.values())
    mr={k:r['votes'] for k,r in refs.items()}
    assert {k:x[3] for k,x in dom.items()}==mr,(zh,dom,refs)
    assert sum(mr.values())==sum(n for (b,c,_),n in p.items() if b==kind and c==tc)
    town_candidate_count+=len(mr)
    for k, x in dom.items():
        ref=refs[k]
        assert x[1]==ref['gender']
        assert party_names.get(x[2],x[2])==ref['party'],(zh,k,x,ref)
        assert name_display[x[0]]==ref['name']
        if x[0]!=ref['name']:
            aliases.append({'contest_id':contest,'candidate_number':k,'raw_name':x[0],'main_name':ref['name'],'url':URL+vp})
    town_votes=Counter()
    for no in roster:
        f=prefix+no+'.html'; use.add(f)
        assert (kind,no) not in seen
        seen.add((kind,no))
        unit=data(raw[f],zh,y)
        assert {k:x[:3] for k,x in unit.items()}=={k:x[:3] for k,x in dom.items()}
        valid=sum(x[3] for x in unit.values())
        assert valid==p[kind,tc,no],(tc,no,valid,p[kind,tc,no])
        for k,(nm,sex,party,n,rate,_) in unit.items():
            assert abs(Decimal(rate)-(Decimal(100)*n/valid if valid else 0)) < Decimal('0.006'),(no,k,rate)
            town_votes[k]+=n
            staged.append(dict(election_date='2026-11-28',office='council',ballot=kind,county_code='10002',
                               county_name='宜蘭縣',town_code=tc,town_name=zh,district_id=contest,station=no,
                               candidate_number=k,candidate_id=refs[k]['candidateId'],candidate_name_raw=nm,
                               sex_raw=sex,recommendation_raw=party,votes=n,vote_percent_raw=rate,source_url=URL+f))
    assert dict(town_votes)==mr,(zh,town_votes,mr)
    county+=sum(town_votes.values())
    district_sums[contest].update(town_votes)
    subtotals.append(dict(ballot=kind,town_code=tc,town=zh,contest_id=contest,stations=len(roster),votes=dict(town_votes),valid_votes=sum(town_votes.values()),url=URL+vp))
assert county==sum(p.values())
assert len(seen)==872 and len(use)==920 and set(raw)==use
assert len(staged)==sum(len(q['votes'])*q['stations'] for q in subtotals)
assert len(district_sums)==3
district_candidate_checks=0
for k, v in sorted(district_sums.items()):
    expected={r['number']:r['votes'] for r in formal if r['level']=='district' and r['candidateId'].startswith(k+':')}
    assert expected==dict(v),(k,expected,v)
    district_candidate_checks+=len(expected)
    c=next(x for x in main['contests'] if x['contest_id']==k)
    assert sum(v.values())==c['valid_votes'],k
official_winners=list(csv.DictReader((HERE/'winners.tsv').read_text().splitlines(),delimiter='\t'))
matches={(r['candidateId'].split(':')[2], r['name']):r['votes'] for r in formal if r['level']=='district' and r['elected']}
as_printed={(r['district'],name_display[r['name_as_printed']]):int(r['votes']) for r in official_winners}
assert len(official_winners)==len(as_printed)==3 and as_printed==matches
proof=dict(official_winner_name_vote_checks=len(matches),station_count=len({s for _,s in seen}),station_ballot_rows=len(seen),vote_rows=len(staged),actual_zero_vote_cells=sum(x['votes']==0 for x in staged),
           town_candidate_comparisons=town_candidate_count,district_candidate_comparisons=district_candidate_checks,
           valid_votes_by_district={k:sum(v.values()) for k,v in sorted(district_sums.items())},
           source_file_count=len(raw),turnout_commit='2cbdc35ec57b1a3784cdfc62454568089c75dc30',
           turnout_artifact_sha256=hashlib.sha256(parent_bytes).hexdigest(),town_subtotals=subtotals,
           district_subtotals={k:dict(v) for k,v in sorted(district_sums.items())},candidate_display_pairs=aliases)
manifest={f:{'url':URL+f,'sha256':hashlib.sha256(b).hexdigest()} for f,b in sorted(raw.items())}
buf=io.StringIO(newline='')
wr=csv.DictWriter(buf,list(staged[0]),lineterminator='\n');wr.writeheader();wr.writerows(staged)
dest=HERE/'station-candidate-votes.csv.gz'
if '--write' in sys.argv: dest.write_bytes(gzip.compress(buf.getvalue().encode(),mtime=0))
else: assert gzip.decompress(dest.read_bytes())==buf.getvalue().encode()
for name,value in [('source-manifest.json',manifest),('crosscheck.json',proof)]:
    out=(json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()
    if '--write' in sys.argv:(HERE/name).write_bytes(out)
    else:assert (HERE/name).read_bytes()==out
print('PASS', {k:v for k,v in proof.items() if k not in ('town_subtotals','district_subtotals','candidate_display_pairs')})
