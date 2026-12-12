"""Extract New Taipei 2026 mayor village returns and verify against district and city totals."""
import argparse
import csv
import hashlib
import io
import json
import re
import subprocess
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

SHA = 'fef62eb9b31db940b6957a047493c1f3918f0e9509de0f511f46a969b0b294ee'
TOWNS = dict(zip(
    '石門區 三芝區 淡水區 八里區 林口區 五股區 泰山區 新莊區 蘆洲區 三重區 板橋區 中和區 永和區 樹林區 鶯歌區 土城區 三峽區 新店區 深坑區 石碇區 坪林區 烏來區 平溪區 瑞芳區 雙溪區 貢寮區 金山區 萬里區 汐止區'.split(),
    '石门区 三芝区 淡水区 八里区 林口区 五股区 泰山区 新庄区 芦洲区 三重区 板桥区 中和区 永和区 树林区 莺歌区 土城区 三峡区 新店区 深坑区 石碇区 坪林区 乌来区 平溪区 瑞芳区 双溪区 贡寮区 金山区 万里区 汐止区'.split(),
    strict=True,
))
FIELDS = 'votes_1 votes_2 votes_3 valid_votes invalid_votes ballots_cast issued_not_cast issued_ballots unused_ballots registered_voters'.split()
STAT_KEYS = ['registered_voters','ballots_cast','valid_votes','invalid_votes']

def parse(pdf):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==SHA
    content = subprocess.check_output(['pdftotext','-layout','-f','1','-l','40',str(pdf),'-'],text=True)
    pages=content.split('\f')[:-1]
    assert len(pages)==40 and '縣表4-2' in pages[39]
    regex=re.compile(r'^\s*([^\s\d]+[里區])\s+((?:[0-9,]+\s+){10})([0-9]+\.[0-9]{2})\s*$')
    districts,rows={},[]
    seen=set()
    district=None
    for pn,page in enumerate(pages[:39],1):
        assert '縣表4-1' in page and '115年11月28日' in page
        assert re.search(r'頁次:\s*'+str(pn)+r'\b',page)
        assert re.search(r'（1）\s*（2）\s*（3）',page)
        for name in ('蘇巧慧','蘇輝湟','李四川'):
            assert name in page
        for line in page.splitlines():
            match=regex.fullmatch(line)
            if not match:
                assert not re.match(r'^\s*[^\s\d]+[里區]\s+\d',line), (pn,line)
                continue
            name=match[1]
            values=[int(k.replace(',','')) for k in match[2].split()]
            a,b,c,valid,invalid,cast,not_cast,issued,unused,reg=values
            assert a+b+c==valid and valid+invalid==cast and cast+not_cast==issued and issued+unused==reg
            assert reg>0 and abs(Decimal(cast)*100/reg-Decimal(match[3])) <= Decimal('0.005')
            if name in TOWNS:
                district=name
                assert district not in districts
                districts[district]=values
            else:
                assert district and (district,name) not in seen and name.endswith('里')
                seen.add((district,name))
                rows.append((district,name,pn,*values,match[3]))
    assert set(districts)==set(TOWNS)
    by_d=defaultdict(list)
    for r in rows:
        by_d[r[0]].append(r[3:13])
    assert len(rows)==1039 and set(by_d)==set(districts)
    assert {d:list(map(sum,zip(*rr,strict=True))) for d,rr in by_d.items()}==districts
    required_new={'林口區':('新林里','力行里','頭湖里','文湖里'),'淡水區':('新崁里','新市里'),'五股區':('芳洲里',)}
    assert all((d,v) in seen for d,vs in required_new.items() for v in vs)
    assert ('坪林區','石𥕢里') in seen
    return rows,districts

def verify(pdf,main):
    rows,districts=parse(pdf)
    main=json.loads(main.read_text())
    can=[r for r in main['rows'] if r['type']=='mayor' and r['county']=='新北市']
    assert len(can)==90 and len({(r['town'],r['number']) for r in can})==90
    keys={r['number']:{'name':r['name'],'candidate_id':r['candidateId'],'city_votes':r['votes']} for r in can if r['level']=='county'}
    assert {k:v['name'] for k,v in keys.items()}=={'1':'苏巧慧','2':'苏辉湟','3':'李四川'}
    town_profiles={r['town']:r for r in main['townProfiles'] if r['office']=='mayor' and r['county']=='新北市'}
    assert len(town_profiles)==29
    city,=[r for r in main['contests'] if r['contest_id']=='mayor:65000']
    alltot=list(map(sum,zip(*districts.values(),strict=True)))
    for r in can:
        vals=alltot if r['level']=='county' else districts[next(d for d,s in TOWNS.items() if s==r['town'])]
        assert vals[int(r['number'])-1]==r['votes'], r
    for vals,other in [(alltot,city)]+[(districts[d],town_profiles[s]) for d,s in TOWNS.items()]:
        assert all(vals[FIELDS.index(k)]==other[k] for k in STAT_KEYS), (vals,other)
    buf=io.StringIO()
    wr=csv.writer(buf,lineterminator='\n')
    wr.writerow(['district_raw','village_raw','pdf_page',*FIELDS,'turnout_percent'])
    wr.writerows(rows)
    summary=dict(rows=len(rows),districts=len(districts),candidate_cells=3*len(rows),turnout_cells=4*len(rows),
        matched_main_candidate_totals=len(can),matched_main_turnout_totals=4*(len(town_profiles)+1),
        candidates=keys,city=dict(zip(FIELDS,alltot)),district_village_counts={d:sum(r[0]==d for r in rows) for d in districts})
    return buf.getvalue(),summary

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ('pdf','main','csv','summary'):
        p.add_argument(arg,type=Path)
    p.add_argument('--check',action='store_true')
    a=p.parse_args()
    csv_text,summary=verify(a.pdf,a.main)
    if a.check:
        assert a.csv.read_text()==csv_text
        doc=json.loads(a.summary.read_text())
        assert doc['summary']==summary
        print('Verified 1,039 village rows, 29 district subtotals, 90 main vote cells, and 120 main turnout cells.')
    else:
        a.csv.write_text(csv_text)
        a.summary.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
