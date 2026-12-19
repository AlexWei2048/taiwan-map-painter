"""Replay official surveying catalogue records without inferring legal boundaries."""
import gzip
import hashlib
import json
import re
import subprocess
import unicodedata
from collections import Counter
from pathlib import Path

SOURCE = {
    '2026-06': ('jun','2026-06-24','2026-06-30',60,
        'be6fbcad6fb1106d57bc0cd19ae03a93e9f622d3c29bab01715521eac7c0b89b',838,
        'https://www.nlsc.gov.tw/NLSC_Content.aspx?n=11987&s=339395'),
    '2026-08': ('aug','2026-08-17','2026-08-26',2,
        'a9b75bc1a619e6c4902356fff9b94dacfa11bf95c30e373d7cd6d57c20c59bd7',881,
        'https://www.nlsc.gov.tw/NLSC_Content.aspx?n=1742&s=340491'),
    '2026-12': ('dec','2026-11-26','2026-12-01',2,
        'b7b5a45910de97de8a51801d1497d8c1d03e81737a1a362c2ca43fe57f8a7bf8',881,
        'https://www.nlsc.gov.tw/NLSC_Content.aspx?n=1454&s=343647&sms=9680'),
}
DEST = 'sources/villages/raw/2026/boundary-review'
HAND = 'reports/research-handoffs/20261219-survey-revision-838-881.json'
ROW = re.compile(r'^\s*(\d+)\s+(新北市|高雄市)\s+[A-Za-z ].*?\s+(\S+區)\s+.+?\b(\d{8})\s+([\u2e80-\u9fff]+里)\s*.*?(?<!\d)(\d{11})\s*(村里界[調釐][整理](?:、村里界[調釐][整理])?)\s*(20\d\d/\d\d/\d\d)')
def sha(b):
    return hashlib.sha256(b).hexdigest()
def read(p):
    return json.loads(Path(p).read_bytes())
def pdf(p):
    return gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes()
def norm(s):
    return unicodedata.normalize('NFKC',s)
def extract(raw, release, date, count, by_label):
    doc = subprocess.check_output(['pdftotext','-layout','-','-'],input=raw).decode()
    rows=[]; raw_names=[]
    for page, text in enumerate(doc.split('\f'),1):
        # Join only continuation lines with official action/date from the same page.
        text=re.sub(r'\n\s+(?=村里界(?:調整|釐整))',' ',text)
        for line in text.splitlines():
            m=ROW.match(line)
            if not m: continue
            i,c,t,tc,n,code,act,d=m.groups()
            assert d.replace('/','-')==date and code.startswith(tc)
            name=norm(n)
            if n!=name: raw_names.append([release,page,int(i),code,n,name])
            rows.append(dict(release=release,page=page,serial=int(i),county=c,town=t,townCode=tc,
                             name=name,nlscCode=code,surveyDate=date,legalEventDate=None,action=act,
                             label2024=by_label.get((t,name))))
    assert [r['serial'] for r in rows]==list(range(1,count+1)), (release,len(rows))
    return rows,raw_names

def extend(prior, root):
    assert prior['geometryCertified'] is False and prior['allowVoteAllocation'] is False
    assert not (set(prior['sources']) & set(SOURCE))
    by_label={}
    for county in ('64000','65000'):
        p=root/('assets/village-elections/2024-president-regional/'+county+'.json')
        for u in read(p)['units']:
            k=(u['townOfficial'],norm(u['nameOfficial']))
            assert k not in by_label
            by_label[k]=u['id']
    add=[]; names=[]
    for release,(f,d,published,count,h,pr,url) in SOURCE.items():
        target=f'{DEST}/nlsc-{release}.pdf.gz'
        raw=pdf(root/target)
        assert sha(raw)==h
        rows,novel=extract(raw,release,d,count,by_label)
        add.extend(rows);names.extend(novel)
        prior['sources'][release]=dict(original=target,sha256=h,researchPR=pr,handoff=HAND,sourceUrl=url,publishedDate=published)
    assert Counter(r['county'] for r in add)=={'高雄市':35,'新北市':29}
    key=lambda r:(r['release'],r['nlscCode'],r['surveyDate'])
    combined=prior['records']+add
    assert len(set(map(key,combined)))==len(combined)==len(prior['records'])+64
    assert all(r['legalEventDate'] is None for r in add)
    prior['records']=combined
    # Preserve original glyphs only in the archived PDF and audit receipt.
    assert names==[['2026-06',1,5,'65000020062','⾧江里','長江里'],
                   ['2026-12',1,1,'65000010055','⾧壽里','長壽里']]
    return prior
