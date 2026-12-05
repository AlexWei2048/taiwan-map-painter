"""Extract the numbered seats and printed quota cells from CEC notice 1113150255."""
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
SHA = "becab69e962574306eb572633e72a820d9f1bbf58b33d66fdc03c0d40aaa3bfb"
# In source order; the three totals are regional, plains, mountain. The county
# subtotals at the end of each printed block are independent of row extraction.
TOTALS = [
 ('台北市',8,59,1,1),('新北市',13,62,3,1),('桃园市',14,56,4,3),
 ('台中市',17,62,1,2),('台南市',13,55,1,1),('高雄市',15,61,1,3),
 ('新竹县',13,34,1,2),('苗栗县',8,36,1,1),('彰化县',9,53,1,0),
 ('南投县',8,34,1,2),('云林县',6,43,0,0),('嘉义县',7,36,0,1),
 ('屏东县',16,46,1,8),('宜兰县',13,31,1,2),('花莲县',10,23,7,3),
 ('台东县',16,17,8,5),('澎湖县',6,19,0,0),('金门县',3,19,0,0),
 ('连江县',4,9,0,0),('基隆市',8,30,1,0),('新竹市',6,33,1,0),
 ('嘉义市',2,23,0,0),
]
# Manually checked against vertical borders in the stamped copy. For shared
# cells a digit can appear on any member row or a separate line in pdftotext.
GROUPS = [
 ('台中市',16,17,0,5,5),('高雄市',13,15,0,6,7),('新竹县',12,13,0,7,7),('南投县',7,8,0,9,9),
 ('屏东县',9,16,2,10,10),('宜兰县',12,13,0,11,11),
 ('花莲县',5,7,1,11,11),('花莲县',8,10,0,12,12),
 ('台东县',7,11,2,12,12),('台东县',12,16,1,12,13),
]
BASE = ROOT / 'assets/history-2022.json'
FIELDS = ('county_id','district_number','electorate','seats','reserved_seats',
          'shared_group_id','notice_page','stamped_copy_pdf_page','baseline_contest_id',
          'baseline_seats','baseline_reserved_seats','disposition')

OUTCOME_SHA='e74a8f3d103257f3792ef8596376ccf3230553ff25d798485dc9c8b55cbcc40e'
def check_outcomes(pdf, proj):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==OUTCOME_SHA
    t=subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(pdf),'-'],text=True)
    norm=str.maketrans('臺縣園雲蘭蓮東義連門','台县园云兰莲东义连门')
    official={m[0].translate(norm):list(map(int,m[1:])) for m in re.findall(
        r'^ *([\u4e00-\u9fff]{2,3}) +(\d+) +(\d+) +(\d+) +[0-9.]+%',t,re.M)}
    assert len(official)==23
    header=official.pop('總計')
    assert header==[910,342,4]
    counts={x[0]:[0,0,0] for x in TOTALS}
    county_map={x['contest_id']:x['county_name'] for x in proj['contests'] if x['election_id']=='2022-council'}
    for x in proj['candidacies']:
        county=county_map.get(x['contest_id'])
        if county and x['elected_official']:
            group=counts[county]; group[0]+=1; group[1]+=x['gender']=='女'; group[2]+=x['elected_mark']=='!'
    assert counts==official, (counts,official)
    assert [sum(v) for v in zip(*counts.values())]==header
    return {'reported_totals':header,'column_order':['all_elected','women_elected','elected_by_reserved_seat_rule'],
            'reported_and_matched_by_county':counts,'not_the_statutory_quota':True}

def run(pdf, target, outcomes=None):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == SHA
    pages = subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True).split('\f')
    assert '1113150255' in pages[0] and '11 月 26 日' in pages[0]
    d = json.loads(BASE.read_text())
    prod = {(x['county_name'],int(re.search(r'第(\d+)选举区',x['district_name']).group(1))):x for x in d['contests'] if x['election_id']=='2022-council'}
    assert len(prod)==sum(n for _,n,*_ in TOTALS)
    batches = []
    for p,page in enumerate(pages[2:15],3):
        starts = list(re.finditer(r'第\s*(\d+)\s*選舉區',page))
        for j,m in enumerate(starts):
            chunk=page[m.end():starts[j+1].start() if j+1<len(starts) else len(page)]
            price_match = re.search(r'\s(\d+)(?:[ 	]+(\d+))?[ 	]+(?:\d{1,2},\d{3},\d{3})(?!\d)',chunk)
            assert price_match, (p,m.group(1),chunk[:240])
            seats, quota = price_match.groups()
            batches.append((int(m.group(1)),int(seats),None if quota is None else int(quota),p))
    assert len(batches)==len(prod), (len(batches),len(prod))
    groups = {}; shared = {}
    for county,first,last,q,p0,p1 in GROUPS:
        gid = f'2022-council:{county}:{first}-{last}'
        shared[gid] = {'id':gid,'county_id':county,'members':list(range(first,last+1)),'reserved_seats':q,
                       'notice_pages':list(range(p0,p1+1)), 'stamped_copy_pdf_pages':list(range(p0,p1+1))}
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
            if x['seats']!=s:
                action='seat_difference_review'
            elif gid:
                action='replace_flat_group_member_with_reference'
            elif x['reserved_seats'] is None:
                action='new_single_district_quota'
            elif x['reserved_seats']==quota:
                action='already_in_main'
            else:
                action='quota_difference_review'
            rows.append((county,n,typ,s,quota,gid,p,p,x['contest_id'],x['seats'],x['reserved_seats'],action))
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
        group['disposition']='review' if any(x[9]!=x[3] or x[10] not in (None,0) for x in rr) else 'new_shared_group'
    with (target/'district-quotas.tsv').open('w') as f:
        w=csv.writer(f,delimiter='\t',lineterminator='\n')
        w.writerow(FIELDS)
        w.writerows(rows)
    n = {'counties':len(TOTALS),'districts':len(rows),'sum_announced_seats':sum(x[3] for x in rows),
         'shared_groups':len(shared),'announced_quota_sum':sum(x[4] or 0 for x in rows)+sum(g['reserved_seats'] for g in shared.values()),
         'explicit_zero_single':sum(x[4]==0 for x in rows), 'zero_shared_groups':sum(g['reserved_seats']==0 for g in shared.values()),
         'district_dispositions':dict(sorted(Counter(x[-1] for x in rows).items()))}
    out={'schema_version':1,'date':'2022-11-26','office':'council','nature':'regular','status':'research-only',
         'main_revision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
         'audit_revision':json.loads((ROOT/'reports/backfill-task-library.json').read_text())['revision'],
         'source':{'issuer':'中央選舉委員會','document_id':'中選務字第1113150255號','date':'2022-08-18',
                   'catalog':'https://web.cec.gov.tw/central/article/35637',
                   'pdf':'https://web.cec.gov.tw/api/file/72529fa8-25c6-4260-bcbc-7de268017766.pdf','sha256':SHA,
                   'stamped_copy_url':'https://web.cec.gov.tw/api/file/1dc2a749-cd2a-4ce0-a2ba-0a5b8d7c0eab.pdf',
                   'stamped_copy_sha256':'1fb658e8351d5ede22c16fbd74a8d14150744dd8e0ba190a7ceb229181935893',
                   'format_note':'原PDF的檔案內嵌標題為舊標題；以公文正文1113150255及投票日認定。'},
         'summary':n,'seats_by_county_electorate':summary,'shared_groups':list(shared.values())}
    if outcomes:
        out['results_crosscheck']=check_outcomes(outcomes,d)
        out['results_crosscheck']['source']={'url':'https://web.cec.gov.tw/api/file/01efb638-4925-4dd5-9cd6-a4490821ab29.pdf#page=1',
                                               'sha256':OUTCOME_SHA}
    (target/'evidence.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    print(n)
    for x in rows:
        if 'review' in x[-1]:
            print(x)

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('cec_pdf',type=Path)
    a.add_argument('--output-dir',type=Path,default=HERE)
    a.add_argument('--outcomes-pdf',type=Path)
    p=a.parse_args()
    run(p.cec_pdf,p.output_dir,p.outcomes_pdf)
