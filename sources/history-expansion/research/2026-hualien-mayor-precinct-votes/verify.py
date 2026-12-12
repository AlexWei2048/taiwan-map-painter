"""Reproduce Hualien county mayor station votes.
Usage: verify.py history-2026.json pr722-station-voting-statistics.csv.gz [--write]
"""
import csv,gzip,hashlib,html,io,json,re,sys,tarfile
from collections import defaultdict,Counter
from decimal import Decimal
from pathlib import Path
HERE=Path(__file__).resolve().parent
URL="https://vote.cec.gov.tw/2026-local/zh-TW/"
TOWNS=['花蓮市','鳳林鎮','玉里鎮','新城鄉','吉安鄉','壽豐鄉','光復鄉','豐濱鄉','瑞穗鄉','富里鄉','秀林鄉','萬榮鄉','卓溪鄉']
LOCAL=['花莲市','凤林镇','玉里镇','新城乡','吉安乡','寿丰乡','光复乡','丰滨乡','瑞穗乡','富里乡','秀林乡','万荣乡','卓溪乡']
HEADER=["註記","號次","姓名","性別","得票數","得票率%","推薦之政黨"]

def clean(x): return ' '.join(html.unescape(re.sub('<[^>]*>','',x)).split())
def cells(s,tag): return [clean(x) for x in re.findall(fr'<{tag}\b[^>]*>(.*?)</{tag}>',s,re.S)]
def data(b,town):
    s=b.decode()
    title=clean(re.search(r'<b>(.*?)</b>',s).group(1))
    assert title==' '.join(f'花蓮縣 縣長選舉 {town} 候選人得票數'.split()),title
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
assert len(p)==344 and {s for _,s in p}=={f'{i:04}' for i in range(1,345)}
main=json.loads(Path(sys.argv[1]).read_bytes())
formal=[r for r in main['rows'] if r['type']=='mayor' and r['county']=='花莲县']
formal_county={r["number"]:r for r in formal if r["level"]=="county"}
assert len(formal_county)==4
party_names={'台灣工黨':'台湾工党','臺灣工黨':'台湾工党','中國國民黨':'中国国民党','民主進步黨':'民主进步党','無黨籍及未經政黨推薦':'无党籍'}
old_names={'魏嘉賢':'魏嘉贤','張峻':'张峻','游淑貞':'游淑贞','羅佩秦':'罗佩秦'}
staged=[]; subtotals=[]; seen=set(); use=set();county=Counter()
for j,(zh,local) in enumerate(zip(TOWNS,LOCAL),1):
    town=f'{j*10:03}'
    tc='10015'+town
    prefix=f'TC/1001500{town}000'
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
            staged.append(dict(election_date='2026-11-28',office='mayor',ballot='regional',county_code='10015',
                               county_name='花蓮縣',town_code=tc,town_name=zh,district_id='mayor:10015',station=no,
                               candidate_number=k,candidate_id=formal_county[k]['candidateId'],candidate_name_raw=nm,
                               sex_raw=sex,recommendation_raw=party,votes=n,vote_percent_raw=rate,source_url=URL+f))
    assert dict(town_votes)==mr,(zh,town_votes,mr)
    county.update(town_votes)
    subtotals.append(dict(town_code=tc,town=zh,stations=len(roster),votes=dict(town_votes),valid_votes=sum(town_votes.values()),url=URL+vp))
assert dict(county)=={k:r['votes'] for k,r in formal_county.items()}
county_url='TC/10015000000000000.html'
county_official=data(raw[county_url],'')
use.add(county_url)
assert {k:v[3] for k,v in county_official.items()}==dict(county)
assert {k for k,r in formal_county.items() if r['elected']}=={k for k,v in county_official.items() if v[5]=='◎'}
assert len(seen)==344 and len(staged)==1376 and len(use)==371 and set(raw)==use
proof=dict(station_count=len(seen),vote_rows=len(staged),actual_zero_vote_cells=sum(x['votes']==0 for x in staged),
           town_candidate_comparisons=52,county_candidate_comparisons=4,county_tally_url=URL+county_url,county_valid_votes=sum(county.values()),county_by_candidate=dict(county),
           source_file_count=len(raw),turnout_commit='b35373cfc4186709828292b59ad291899849bfe8',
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
