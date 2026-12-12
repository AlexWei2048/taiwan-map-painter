"""Reproduce Miaoli township chief station votes.
Usage: verify.py history-2026.json pr731-station-voting-statistics.csv.gz [--write]
"""
import csv,gzip,hashlib,html,io,json,re,sys,tarfile
from collections import defaultdict,Counter
from decimal import Decimal
from pathlib import Path
HERE=Path(__file__).resolve().parent
URL="https://vote.cec.gov.tw/2026-local/zh-TW/"
TOWNS=['苗栗市', '苑裡鎮', '通霄鎮', '竹南鎮', '頭份市', '後龍鎮', '卓蘭鎮', '大湖鄉', '公館鄉', '銅鑼鄉', '南庄鄉', '頭屋鄉', '三義鄉', '西湖鄉', '造橋鄉', '三灣鄉', '獅潭鄉', '泰安鄉']
LOCAL=['苗栗市', '苑里镇', '通霄镇', '竹南镇', '头份市', '后龙镇', '卓兰镇', '大湖乡', '公馆乡', '铜锣乡', '南庄乡', '头屋乡', '三义乡', '西湖乡', '造桥乡', '三湾乡', '狮潭乡', '泰安乡']
HEADER=["註記","號次","姓名","性別","得票數","得票率%","推薦之政黨"]

def clean(x): return ' '.join(html.unescape(re.sub('<[^>]*>','',x)).split())
def cells(s,tag): return [clean(x) for x in re.findall(fr'<{tag}\b[^>]*>(.*?)</{tag}>',s,re.S)]
def data(b,town):
    s=b.decode()
    title=clean(re.search(r'<b>(.*?)</b>',s).group(1))
    assert title==f'苗栗縣 鄉鎮市長選舉 {town} 候選人得票數',title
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
    if row['office']=='township':
        k=row['town_code'],row['station']
        assert k not in p
        p[k]=int(row['valid_votes'])
assert len(p)==508 and {s for _,s in p}=={f'{i:04}' for i in range(1,509)}
main=json.loads(Path(sys.argv[1]).read_bytes())
formal=[r for r in main['rows'] if r['type']=='township' and r['county']=='苗栗县']
# Explicit transcription-to-display pairs, aligned by contest, candidate number, and original subtotal.
name_display=dict(x.split('|') for x in '''
楊燕梅|杨燕梅
禹耀東|禹耀东
張顧礫|张顾砾
陳宏欣|陈宏欣
劉育育|刘育育
張可欣|张可欣
何秀綿|何秀绵
葉忠倫|叶忠伦
曾玟學|曾玟学
謝清輝|谢清辉
詹秉憲|詹秉宪
陳春暖|陈春暖
謝見德|谢见德
黃惠琴|黄惠琴
葉美惠|叶美惠
黃芳椿|黄芳椿
蕭正燕|萧正燕
江貴熙|江贵熙
涂金臺|涂金台
鄭淑如|郑淑如
徐文達|徐文达
古秋雲|古秋云
郭豐文|郭丰文
古育誌|古育志
彭森華|彭森华
李運光|李运光
陳光洋|陈光洋
劉淑能|刘淑能
陳吉基|陈吉基
簡德祥|简德祥
'''.strip().splitlines())
aliases=[]
staged=[]; subtotals=[]; seen=set(); use=set(); county=0; candidate_count=0
party_names={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','無黨籍及未經政黨推薦':'无党籍'}
for j,(zh,local) in enumerate(zip(TOWNS,LOCAL),1):
    town=f'{j*10:03}'
    tc='10005'+town
    prefix=f'TD/1000500{town}000'
    ip=prefix+'0000_PS.json'
    vp=prefix+'0000.html'
    roster=[f'{int(k):04}' for k in json.loads(raw[ip])]
    use.update([ip,vp])
    assert set(roster)=={s for c,s in p if c==tc} and len(roster)==len(set(roster))
    dom=data(raw[vp],zh)
    contest='township:10005:'+tc
    refs={r['number']:r for r in formal if r['level']=='town' and r['town']==local}
    assert refs and all(r['candidateId'].startswith(contest+':') for r in refs.values())
    mr={k:r['votes'] for k,r in refs.items()}
    assert {k:x[3] for k,x in dom.items()}==mr,(zh,dom,refs)
    upper=next(r for r in main['contests'] if r['contest_id']==contest)
    assert sum(mr.values())==upper['valid_votes']
    assert {k for k,r in refs.items() if r['elected']}=={k for k,x in dom.items() if x[5]=='◎'}
    candidate_count+=len(mr)
    for k, x in dom.items():
        ref=refs[k]
        assert x[1]==ref['gender']
        assert party_names.get(x[2],x[2])==ref['party'],(zh,k,x,ref)
        assert name_display.get(x[0],x[0])==ref['name'],(zh,k,x,ref)
        if x[0]!=ref['name']:
            aliases.append({'contest_id':contest,'candidate_number':k,'raw_name':x[0],'main_name':ref['name'],'url':URL+vp})
    town_votes=Counter()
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
            staged.append(dict(election_date='2026-11-28',office='township',ballot='regional',county_code='10005',
                               county_name='苗栗縣',town_code=tc,town_name=zh,district_id=contest,station=no,
                               candidate_number=k,candidate_id=refs[k]['candidateId'],candidate_name_raw=nm,
                               sex_raw=sex,recommendation_raw=party,votes=n,vote_percent_raw=rate,source_url=URL+f))
    assert dict(town_votes)==mr,(zh,town_votes,mr)
    county+=sum(town_votes.values())
    subtotals.append(dict(town_code=tc,town=zh,contest_id=contest,stations=len(roster),votes=dict(town_votes),valid_votes=sum(town_votes.values()),url=URL+vp))
assert county==sum(p.values())==275261
assert candidate_count==39
assert len(seen)==508 and len(use)==544 and set(raw)==use
assert len(staged)==sum(len(q['votes'])*q['stations'] for q in subtotals)
proof=dict(station_count=len(seen),vote_rows=len(staged),actual_zero_vote_cells=sum(x['votes']==0 for x in staged),
           township_candidate_comparisons=candidate_count,county_valid_votes_sum_of_18_distinct_contests=county,
           source_file_count=len(raw),turnout_commit='ce3efd25bdd4dc8048b3e0e1882500f00dffc3fc',
           turnout_artifact_sha256=hashlib.sha256(parent_bytes).hexdigest(),town_subtotals=subtotals,
           candidate_display_pairs=aliases)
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
print('PASS', {k:v for k,v in proof.items() if k not in ('town_subtotals','candidate_display_pairs')})
