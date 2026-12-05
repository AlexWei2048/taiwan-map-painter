#!/usr/bin/env python3
"""Extract 1989/1990 county-level elections from CEC-sourced Keelung annual tables."""
import hashlib,json,re,subprocess,sys
from decimal import Decimal
from pathlib import Path
p=Path(sys.argv[1]);sha=hashlib.sha256(p.read_bytes()).hexdigest()
assert sha=='f1d9aaf6cc4639e496c692ca3e6b2908dcc8fc4eb49085ebe05a353094c313c8'
url='https://www.klcg.gov.tw/wSite/public/Attachment/022/f1638788728150.pdf'
def page(i):return subprocess.check_output(['pdftotext','-f',str(i),'-l',str(i),'-layout',str(p),'-'],text=True)
def nums(s):return [int(v.replace(',','')) for v in re.findall(r'[\d,]+',s)]
def pct(v,e):return f'{Decimal(v*100)/e:.2f}'
m1,m2,c1,c2=[page(i) for i in range(31,35)]
assert all(s in m1 for s in ['表 3-8','中央選舉委員會','78/12/02'])
assert all(s in c1 for s in ['表 3-9','中央選舉委員會','79/01/20'])
def line(txt,rx):
 matches=re.findall(rx,txt,re.M)
 assert len(matches)==1,(rx,matches)
 return matches[0]
assert nums(line(m1,r'78/12/02\s*(224,990\s+3\s+3\s+-)'))==[224990,3,3]
a=nums(line(m2,r'^\s*(161,099\s+156,944\s+4,155\s+9)\s+林水木\s+71\.60'))
assert a==[161099,156944,4155,9] and a[1]+a[2]==a[0] and pct(a[0],224990)=='71.60'
assert nums(line(c1,r'79/01/20\s*(225,324\s+58\s+50\s+8)'))==[225324,58,50,8]
assert nums(line(c2,r'^\s*(133,107\s+130,475\s+2,632\s+2\s+28\s+25\s+3)\s+59\.07\s+48\.28'))==[133107,130475,2632,2,28,25,3]
assert 130475+2632==133107 and pct(133107,225324)=='59.07'
data={'schema_version':1,'county':'基隆市','source':{'url':url,'sha256':sha,'publisher':'基隆市政府主計處','as_credited':'中央選舉委員會','title':'基隆市統計要覽・行政組織'},
'mayor':{'date':'1989-12-02','source_pages':[31,32],'printed_pages':['3-30','3-31'],'table':'3-8','winner':'林水木','candidate_count':3,'candidate_male_total':3,'candidate_female_as_printed':'-','profile':{'registered_voters':224990,'ballots_cast':161099,'valid_votes':156944,'invalid_votes':4155,'received_not_cast':9,'published_turnout_percent':'71.60'},'candidate_votes_verified_elsewhere':['王拓:66152','金國凱:2454','林水木:88338']},
'council':{'date':'1990-01-20','source_pages':[33,34],'printed_pages':['3-32','3-33'],'table':'3-9','candidate_count':58,'candidate_male_total':50,'candidate_female_total':8,'winners_count':28,'winners_male_count':25,'winners_female_count':3,'profile':{'registered_voters':225324,'ballots_cast':133107,'valid_votes':130475,'invalid_votes':2632,'received_not_cast':2,'published_turnout_percent':'59.07'}}}
Path(sys.argv[2]).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
