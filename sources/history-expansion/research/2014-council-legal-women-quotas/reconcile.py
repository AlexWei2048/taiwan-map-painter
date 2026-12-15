"""Extract the numbered seats and printed quota cells from CEC notice 1033150145."""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess

HERE = Path(__file__).parent
ROOT = HERE.parents[3]
SHA = "0cc91b59c22fcadf8f937327cf7fdd1b88d8e5d28169cfe4fffe329b8d8215a5"
# In source order; the three totals are regional, plains, mountain. The county
# subtotals at the end of each printed block are independent of row extraction.
TOTALS = [
 ('台北市',8,61,1,1),('新北市',12,62,3,1),('桃园市',14,55,3,2),
 ('台中市',16,61,1,1),('台南市',18,55,1,1),('高雄市',15,62,1,3),
 ('新竹县',13,33,1,2),('苗栗县',8,36,1,1),('彰化县',9,53,1,0),
 ('南投县',8,34,1,2),('云林县',6,43,0,0),('嘉义县',7,36,0,1),
 ('屏东县',16,46,1,8),('宜兰县',13,31,1,2),('花莲县',10,23,7,3),
 ('台东县',15,17,8,5),('澎湖县',6,19,0,0),('金门县',3,19,0,0),
 ('连江县',4,9,0,0),('基隆市',8,30,1,0),('新竹市',6,32,1,0),
 ('嘉义市',2,24,0,0),
]
# Manually checked against vertical borders in the stamped copy. For shared
# cells a digit can appear on any member row or a separate line in pdftotext.
GROUPS = [
 ('高雄市',13,15,0,6,7),('新竹县',12,13,0,7,7),('南投县',7,8,0,8,8),
 ('屏东县',9,16,2,9,10),('宜兰县',12,13,0,10,10),
 ('花莲县',5,7,1,11,11),('花莲县',8,10,0,11,11),
 ('台东县',7,10,2,11,11),('台东县',11,15,1,12,12),
]
BASE = ROOT / 'assets/history-local-2014.json'
FIELDS = ('county_id','district_number','electorate','seats','reserved_seats',
          'shared_group_id','notice_page','stamped_copy_pdf_page','baseline_contest_id',
          'baseline_seats','baseline_reserved_seats','disposition')

def run(pdf, target):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SHA
    pages = subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True).split('\f')
    assert '1033150145' in pages[0] and '11 月 29 日' in pages[0]
    d = json.loads(BASE.read_text())
    prod = {(x['county_id'],x['district_number']):x for x in d['contests'] if x['election_id']=='2014-council'}
    assert len(prod)==sum(n for _,n,*_ in TOTALS)
    batches = []
    for p,page in enumerate(pages[2:14],3):
        lines=page.splitlines()
        for j,line in enumerate(lines):
            # Chiayi County #6 has a two-line row with the numbers on line two.
            if '嘉義縣 第 6 選舉區' in line:
                line += ' ' + lines[j+1].strip()
            m = re.search(r'第\s*(\d+)\s*選舉區.*?\s(\d+)(?:\s+(\d+))?\s+(?:\d{1,2},\d{3},\d{3})\s*$',line)
            if m:
                n,s,q = m.groups()
                batches.append((int(n),int(s),None if q is None else int(q),p))
    assert len(batches)==len(prod), (len(batches),len(prod))
    groups = {}; shared = {}
    for county,first,last,q,p0,p1 in GROUPS:
        gid = f'2014-council:{county}:{first}-{last}'
        shared[gid] = {'id':gid,'county_id':county,'members':list(range(first,last+1)),'reserved_seats':q,
                       'notice_pages':list(range(p0,p1+1)), 'stamped_copy_pdf_pages':list(range(p0+40,p1+41))}
        for n in range(first,last+1):
            groups[(county,n)] = gid
    rows, summary = [], {}
    offset = 0
    for county,count,regional,plains,mountain in TOTALS:
        got = Counter()
        for n,s,q,p in batches[offset:offset+count]:
            assert n==len([x for x in rows if x[0]==county])+1
            key = county,n
            x = prod[key]
            typ = x['electorate']
            got[typ] += s
            gid = groups.get(key)
            if gid:
                assert q in (None,shared[gid]['reserved_seats'])
                quota = None
            else:
                assert q is not None and 0<=q<=s, (county,n,q)
                quota = q
            if county=='嘉义市':
                action='already_handed_off_pr154'
                assert quota in (2,3)
            elif x['seats']!=s:
                action='seat_difference_review'
            elif gid:
                action='shared_group_no_per_district_value'
            elif x['reserved_seats'] is None:
                action='new_single_district_quota'
            elif x['reserved_seats']==quota:
                action='already_in_main'
            else:
                action='quota_difference_review'
            rows.append((county,n,typ,s,quota,gid,p,p+40,x['contest_id'],x['seats'],x['reserved_seats'],action))
        assert [got[k] for k in ('regional','plains','mountain')]==[regional,plains,mountain], (county,got)
        offset += count
        summary[county]=dict(got)
    assert offset==len(batches)
    for group in shared.values():
        rr = [x for x in rows if x[5]==group['id']]
        assert [x[1] for x in rr]==group['members'] and len({x[2] for x in rr})==1
        assert {x[6] for x in rr}==set(group['notice_pages'])
        group['electorate']=rr[0][2]
        group['announced_seats']=sum(x[3] for x in rr)
        group['baseline_contest_ids']=[x[8] for x in rr]
        group['disposition']='review' if any(x[9]!=x[3] or x[10] is not None for x in rr) else 'new_shared_group'
    with (target/'district-quotas.tsv').open('w') as f:
        w=csv.writer(f,delimiter='\t',lineterminator='\n')
        w.writerow(FIELDS)
        w.writerows(rows)
    n = {'counties':len(TOTALS),'districts':len(rows),'sum_announced_seats':sum(x[3] for x in rows),
         'shared_groups':len(shared),'quota_sum_including_pr154':sum(x[4] or 0 for x in rows)+sum(g['reserved_seats'] for g in shared.values()),
         'explicit_zero_single':sum(x[4]==0 for x in rows), 'zero_shared_groups':sum(g['reserved_seats']==0 for g in shared.values()),
         'district_dispositions':dict(sorted(Counter(x[-1] for x in rows).items()))}
    out={'schema_version':1,'date':'2014-11-29','office':'council','nature':'regular','status':'research-only',
         'main_revision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
         'audit_revision':json.loads((ROOT/'reports/backfill-task-library.json').read_text())['revision'],
         'source':{'issuer':'中央選舉委員會','document_id':'中選務字第1033150145號','date':'2014-08-21',
                   'catalog':'https://web.cec.gov.tw/central/article/17495',
                   'pdf':'https://web.cec.gov.tw/api/file/8a1b2ec1-a867-4b3a-abf5-08d73375f63b.pdf','sha256':SHA,
                   'stamped_copy_url':'https://web.cec.gov.tw/api/file/b537f0f3-907f-4d01-bf0c-803147b34cbe.pdf',
                   'stamped_copy_sha256':'15747b2e263a13108d09d432565e2c8b6cfeab8a23d21d354a8bf31e18bab4d3',
                   'format_note':'原PDF的檔案內嵌標題為舊標題；以公文正文1033150145及投票日認定。'},
         'summary':n,'seats_by_county_electorate':summary,'shared_groups':list(shared.values())}
    (target/'evidence.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    print(n)
    for x in rows:
        if 'review' in x[-1]:
            print(x)

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('cec_pdf',type=Path)
    a.add_argument('--output-dir',type=Path,default=HERE)
    p=a.parse_args()
    run(p.cec_pdf,p.output_dir)
