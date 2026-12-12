"""Reconcile official 2026 New Taipei mayor precinct returns and emit only PR #675's complement.
Usage: python verify.py s.pdf v.pdf g.pdf history-2026.json prep [--check]
"""
from collections import defaultdict
from decimal import Decimal
from pathlib import Path
import argparse,csv,hashlib,io,json,re,subprocess

URL='https://web.cec.gov.tw/api/file/'
SOURCES={
 'station':('06d7e2a5-708a-461b-9c35-80338112d001','81a8d94c3a263ecd4c726cfd01deac0a910b7d40cad6918b6ffb916b0d104313'),
 'village':('42a69eb4-8ea0-45c1-a0d3-46a7738b7747','fef62eb9b31db940b6957a047493c1f3918f0e9509de0f511f46a969b0b294ee'),
 'nominal_scope':('b1e3eccc-cbb4-496a-a643-d219dbeefe33','bbfb69cfeb20420e281fcac7189bc954c2288c7a9b6d556e91993e0437391518')}
BASE='d171abc65ddc3a3fe0cb1d971a6dc190b9a6c110'
TOWNS=dict(zip('石門區 三芝區 淡水區 八里區 林口區 五股區 泰山區 新莊區 蘆洲區 三重區 板橋區 中和區 永和區 樹林區 鶯歌區 土城區 三峽區 新店區 深坑區 石碇區 坪林區 烏來區 平溪區 瑞芳區 雙溪區 貢寮區 金山區 萬里區 汐止區'.split(),'石门区 三芝区 淡水区 八里区 林口区 五股区 泰山区 新庄区 芦洲区 三重区 板桥区 中和区 永和区 树林区 莺歌区 土城区 三峡区 新店区 深坑区 石碇区 坪林区 乌来区 平溪区 瑞芳区 双溪区 贡寮区 金山区 万里区 汐止区'.split(),strict=True))
FIELDS='votes_1 votes_2 votes_3 valid_votes invalid_votes ballots_cast issued_not_cast issued_ballots unused_ballots registered_voters'.split()
CORE='registered_voters ballots_cast valid_votes invalid_votes'.split()
ROW=re.compile(r'^\s*(\S+[里區])\s+(?:(\d{4})\s+)?((?:[\d,]+\s+){10})(\d+\.\d\d)\s*$')
SKIP={f'{i:04d}' for i in range(2460,2467)}

def pdf(p,key,limit=None):
    assert hashlib.sha256(p.read_bytes()).hexdigest()==SOURCES[key][1]
    opts=['-f','1','-l',str(limit)] if limit else []
    return subprocess.check_output(['pdftotext','-layout',*opts,str(p),'-'],text=True).split('\f')

def parse(pages,station):
    district=None
    districts,rows={},{}
    tag='縣表3-1' if station else '縣表4-1'
    for pn,page in enumerate(pages,1):
        assert tag in page and '115年11月28日' in page
        assert re.search(r'頁次:\s*'+str(pn)+r'\b',page) and re.search(r'（1）\s*（2）\s*（3）',page)
        assert all(name in page for name in ('蘇巧慧','蘇輝湟','李四川'))
        for line in page.splitlines():
            match=ROW.fullmatch(line)
            if not match:
                assert not re.match(r'^\s*\S+[里區]\s+\d',line), (pn,line)
                continue
            label,no,raw,rate=match.groups()
            nums=tuple(int(x.replace(',','')) for x in raw.split())
            a,b,c,valid,invalid,cast,notcast,issued,unused,reg=nums
            assert a+b+c==valid and valid+invalid==cast and cast+notcast==issued and issued+unused==reg
            assert reg>0 and abs(Decimal(cast)*100/reg-Decimal(rate))<=Decimal('0.005')
            if label in TOWNS:
                assert not no and label not in districts
                district=label; districts[label]=nums
            else:
                assert district and bool(no)==station and label.endswith('里')
                k=no if station else (district,label)
                assert k not in rows
                rows[k]=(district,label,pn,nums,rate)
    assert set(districts)==set(TOWNS)
    return rows,districts

def totals(rows):
    return tuple(map(sum,zip(*rows,strict=True)))

def extract(station_pdf,village_pdf,scope_pdf,main_path):
    s=pdf(station_pdf,'station',100); v=pdf(village_pdf,'village',40); geo=pdf(scope_pdf,'nominal_scope')
    assert '縣表3-2' in s[99] and '縣表4-2' in v[39]
    sr,sd=parse(s[:99],True); vr,vd=parse(v[:39],False)
    assert sd==vd and set(sr)=={f'{i:04d}' for i in range(1,2729)} and len(vr)==1039
    vg,dg=defaultdict(list),defaultdict(list)
    for d,village,pn,nums,rate in sr.values():
        vg[(d,village)].append(nums); dg[d].append(nums)
    assert {k:totals(rr) for k,rr in vg.items()}=={k:r[3] for k,r in vr.items()}
    assert {k:totals(rr) for k,rr in dg.items()}==sd
    assert set(sr[n][0] for n in SKIP)=={'烏來區'} and all((n in SKIP)==(r[0]=='烏來區') for n,r in sr.items())
    # Read nominal ward and village from original listing. Retain source pages, not venue address.
    scopes={}
    for pn,page in enumerate(geo,1):
        if '所屬村里' not in page or '所屬鄰別' not in page:continue
        for block in re.split(r'^\s*\n',page,flags=re.M):
            for m in re.finditer(r'(?<!\d)(\d{4})投開票所',block):
                n=m[1]
                assert n in sr and n not in scopes
                d,label=sr[n][:2]
                assert re.search(r'新北市'+re.escape(d)+r'第',block), (pn,n,d)
                assert re.search(r' {2,}'+re.escape(label)+r'(?=\s|$)',block), (pn,n,label,block)
                scopes[n]=(pn,block)
    assert len(scopes)==len(sr)
    for no in ('0074','0075'):
        assert sr[no][:2]==('淡水區','新市里')
        assert ('8鄰不含逕遷戶口' if no=='0074' else '8鄰僅含逕遷戶口') in scopes[no][1]

    j=json.loads(main_path.read_text())
    top=totals(sd.values())
    can=[r for r in j['rows'] if r['type']=='mayor' and r['county']=='新北市']
    assert len(can)==90 and len({(r.get('town'),r['number']) for r in can})==90
    ix={a:b for b,a in TOWNS.items()}
    for r in can:
        nums=top if r['level']=='county' else sd[ix[r['town']]]
        assert nums[int(r['number'])-1]==r['votes']
    town={r['town']:r for r in j['townProfiles'] if r['office']=='mayor' and r['county']=='新北市'}
    assert set(town)==set(ix)
    city,=[r for r in j['contests'] if r['contest_id']=='mayor:65000']
    assert all(nums[FIELDS.index(f)]==r[f] for nums,r in [(top,city),*((sd[ix[t]],r) for t,r in town.items())] for f in CORE)
    assert top==(1055630,11833,1120555,2188018,20638,2208656,135,2208791,1225834,3434625), top

    rows=[(no,d,village,pn,scopes[no][0],*nums,rate) for no,(d,village,pn,nums,rate) in sorted(sr.items()) if no not in SKIP]
    assert len(rows)==2721
    files={}
    for i in range(0,len(rows),215):
        f=io.StringIO()
        w=csv.writer(f,lineterminator='\n')
        w.writerow(['station_code','district_raw','village_raw','return_pdf_page','nominal_scope_pdf_page',*FIELDS,'turnout_percent'])
        w.writerows(rows[i:i+215]); files[f'precincts-{i//215+1:02d}.csv']=f.getvalue()
    summary={'election_date':'2026-11-28','contest_id':'mayor:65000','city':'新北市','nature':'regular','base_main':BASE,
      'new_rows':len(rows),'new_candidate_cells':3*len(rows),'new_core_turnout_cells':4*len(rows),
      'official_rows_verified':len(sr),'original_villages_verified':len(vr),'districts_verified':len(sd),
      'matched_main_candidate_totals':90,'matched_main_core_turnout_totals':120,
      'city_original_totals':dict(zip(FIELDS,top)),'previous_pr_675_station_codes':sorted(SKIP),
      'candidate_id_by_number':{r['number']:r['candidateId'] for r in can if r['level']=='county'},
      'new_district_precinct_counts':{d:sum(r[1]==d for r in rows) for d in TOWNS if d!='烏來區'},
      'source_review':{'cec':'record; official originals reconciled at station, village, district and city levels',
       'nccu':'unchecked at station level','taiwanvotes':'unchecked at station level','independent_station_tallies':'not established'},
      'scope_note':'The return table supplies the ballot-specific village. Nominal source pages provide supporting provenance, not as-polled neighborhood boundaries or location coordinates.',
      'sources':{k:{'url':URL+x+'.pdf','sha256':y} for k,(x,y) in SOURCES.items()},
      'source_landing':'https://web.cec.gov.tw/tpcec/article/66417'}
    files['evidence.json']=json.dumps(summary,ensure_ascii=False,indent=2)+'\n'
    return files

p=argparse.ArgumentParser(description=__doc__)
for arg in ('station','village','scope','main','out'):p.add_argument(arg,type=Path)
p.add_argument('--check',action='store_true');args=p.parse_args()
files=extract(args.station,args.village,args.scope,args.main)
args.out.mkdir(parents=True,exist_ok=True)
for name,body in files.items():
    path=args.out/name
    if args.check:assert path.read_text()==body,name
    else:path.write_text(body)
print('VERIFIED: 2,728 official precincts, 1,039 villages, 29 districts; output 2,721 new precincts, 8,163 candidate cells, 10,884 core turnout cells.')
