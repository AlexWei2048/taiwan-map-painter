"""Verify the bounded publication check; does not assign any precinct to a village."""
import hashlib
import html
import json
from pathlib import Path
import re
import subprocess
import sys
d = Path(sys.argv[1])
def raw(name): return (d / name).read_bytes()
def links(s): return set(re.findall(r'href="(https://web.cec.gov.tw/api/file/[^"]+)"', s))
a=raw('page-3940.html').decode()
rows=[]
for date,title in re.findall(r'<span class="date"[^>]*>(115\.\d+\.\d+)</span>(.*?)</li>',a,re.S):
    if '115.11.13' <= date <= '115.11.28':
        rows.append([date,html.unescape(re.sub(r'<[^>]+>', '', title)).strip()])
assert len(rows)==8
amendments=[date for date,title in rows if '投開票所設置' in title and '更正' in title]
assert amendments==['115.11.13']
p=raw('nov.pdf')
digest=hashlib.sha256(p).hexdigest()
assert digest=='1593da8a75139f9a88ec72a28c565685922174682504277252f579363972b252'
assert 'https://web.cec.gov.tw/api/file/d94fe10e-91a2-4fce-8fbb-dd6cee3687a4.pdf' in links(raw('page-65853.html').decode())
assert 'https://web.cec.gov.tw/api/file/f022cf17-e582-4fa1-9a5b-cc9cd3ce6407.ods' in links(raw('page-66349.html').decode())
pages=subprocess.check_output(['pdftotext','-layout',str(d/'nov.pdf'),'-']).decode().split('\f')
scopes=[('內興', 'plains', 3, ('0053','0061','內興里')),
        ('崇德', 'mountain', 6, ('0263','0269','崇德里')),
        ('後金', 'plains', 14, ('1244','後金里')),
        ('後金', 'plains', 15, ('1270','後金里'))]
for _,_,pagenum,terms in scopes:
    assert all(term in pages[pagenum-1] for term in terms)
print(json.dumps(dict(sourceFiles={f:hashlib.sha256(raw(f)).hexdigest() for f in ['page-3940.html','page-65853.html','page-66349.html','nov.pdf']},
    boundedNoticeDates=[r[0] for r in rows],indexedCorrections=amendments,locators=scopes,
    observation='no later precinct-routing correction in inspected index window',
    limitations='Elector counts are not individual routes. Single notice-index page is not a universal absence proof.',
    candidates=[], mayAllocate=False),ensure_ascii=False,sort_keys=True))
