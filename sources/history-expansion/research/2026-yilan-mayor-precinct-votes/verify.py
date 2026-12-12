"""Reproduce Yilan county mayor station votes.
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
def data(b,town):
    s=b.decode()
    title=clean(re.search(r'<b>(.*?)</b>',s).group(1))
    assert title==f'宜蘭縣 縣長選舉 {town} 候選人得票數',title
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
    if row['office']=='mayor':
        k=row['town_code'],row['station']
        assert k not in p
        p[k]=int(row['valid_votes'])
assert len(p)==436 and {s for _,s in p}=={f'{i:04}' for i in range(1,437)}
main=json.loads(Path(sys.argv[1]).read_bytes())
formal=[r for r in main['rows'] if r['type']=='mayor' and r['county']=='宜兰县']
formal_county={r["number"]:r for r in formal if r["level"]=="county"}
assert len(formal_county)==5
party_names={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','無黨籍及未經政黨推薦':'无党籍'}
old_names={'林國漳':'林国漳','陳宏毅':'陈宏毅','吳宗憲':'吴宗宪','劉燦輝':'刘灿辉','楊鉯婷':'杨鉯婷'}
staged=[]; subtotals=[]; seen=set(); use=set();county=Counter()
for j,(zh,local) in enumerate(zip(TOWNS,LOCAL),1):
    town=f'{j*10:03}'
    tc='10002'+town
    prefix=f'TC/1000200{town}000'
    ip=prefix+'0000_PS.json'
    vp=prefix+'0000.html'
    roster=[f'{int(k):04}' for k in json.loads(raw[ip])]
    use.update([ip,vp])
    assert set(roster)=={s for c,s in p if c==tc} and len(roster)==len(set(roster))
    dom=data(raw[vp],zh)
    mr={r["number"]:r["votes"] for r in formal if r["level"]=="town" and r["town"]==local}
    assert {k:x[3] for k,x in dom.items()}==mr
    town_votes=Counter()
    for k,row in dom.items():
        assert old_names[row[0]]==formal_county[k]["name"] and row[1]==formal_county[k]["gender"]
        assert party_names[row[2]]==formal_county[k]["party"]
    for no in roster:
        f=prefix+no+'.html'; use.add(f)
        assert no not in seen
        seen.add(no)
        unit=data(raw[f],zh)
        assert {k:x[:3] for k,x in unit.items()}=={k:x[:3] for k,x in dom.items()}
        valid=sum(x[3] for x in unit.values())
        assert valid==p[tc,no],(tc,no,valid,p[tc,no])
        for k,(nm,sex,party,n,rate,_) in unit.items():
            assert abs(Decimal(rate)-(Decimal(100)*n/valid if valid else 0)) < Decimal('0.006'),(no,k,rate)
            town_votes[k]+=n
            staged.append(dict(election_date='2026-11-28',office='mayor',ballot='regional',county_code='10002',
                               county_name='宜蘭縣',town_code=tc,town_name=zh,district_id='mayor:10002',station=no,
                               candidate_number=k,candidate_id=formal_county[k]['candidateId'],candidate_name_raw=nm,
                               sex_raw=sex,recommendation_raw=party,votes=n,vote_percent_raw=rate,source_url=URL+f))
    assert dict(town_votes)==mr,(zh,town_votes,mr)
    county.update(town_votes)
    subtotals.append(dict(town_code=tc,town=zh,stations=len(roster),votes=dict(town_votes),valid_votes=sum(town_votes.values()),url=URL+vp))
assert dict(county)=={k:r['votes'] for k,r in formal_county.items()}
assert len(seen)==436 and len(staged)==2180 and len(use)==460 and set(raw)==use
proof=dict(station_count=len(seen),vote_rows=len(staged),actual_zero_vote_cells=sum(x['votes']==0 for x in staged),
           town_candidate_comparisons=60,county_candidate_comparisons=5,county_valid_votes=sum(county.values()),county_by_candidate=dict(county),
           source_file_count=len(raw),turnout_commit='2cbdc35ec57b1a3784cdfc62454568089c75dc30',
           turnout_artifact_sha256=hashlib.sha256(parent_bytes).hexdigest(),town_subtotals=subtotals)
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
print('PASS', {k:v for k,v in proof.items() if k!='town_subtotals'})
