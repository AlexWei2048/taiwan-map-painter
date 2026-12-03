#!/usr/bin/env python3
"""Inspect additional public CEC download catalog and the 2024 Taichung CSV.
Evidence collection only; do not alter the archive on download failure or ambiguity.
"""
import csv
import io
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import quote
from collections import defaultdict

root=Path('/tmp/cec-supplemental')
root.mkdir(parents=True,exist_ok=True)
sources={
 'cec-download-index':'https://data.cec.gov.tw/'+quote('選舉資料庫')+'/voteData.csv',
 'taichung-2024': 'https://www.taiwanvotes.tw/data/csv/'+quote('縣市議員_2024臺中市議員第15選區補選_臺中市.csv')+'?v=20261130151021',
}
for label,url in sources.items():
    try:
        with urlopen(Request(url,headers={'User-Agent':'IslandPalette-CEC-audit/1.0'}),timeout=35) as response:
            raw=response.read(8_000_001)
        if len(raw)>8_000_000:raise ValueError('CSV larger than inspection limit')
        (root/(label+'.csv')).write_bytes(raw)
        try: data=raw.decode('utf-8-sig')
        except UnicodeError:data=raw.decode('cp950')
        rows=list(csv.reader(io.StringIO(data)))
        print(label,json.dumps({'url':url,'rows':len(rows),'firstRows':rows[:6]},ensure_ascii=False))
        if label=='cec-download-index':
            for row in rows:
                txt=' '.join(row)
                if ('補選' in txt and any(x in txt for x in ('臺中','台中','臺東','台東','基隆','桃園','花蓮'))) or 'voteData' in txt:
                    print('download-index-match',json.dumps(row,ensure_ascii=False))
        elif rows:
            h=rows[0]
            if all(k in h for k in ('鄉鎮市區','候選人','得票數')):
                vals=defaultdict(int)
                for row in rows[1:]:
                    if len(row)!=len(h):continue
                    d=dict(zip(h,row))
                    vals[(d['鄉鎮市區'],d['候選人'])]+=int(d['得票數'].replace(',',''))
                print('taichung-2024-town-vote-inspection',json.dumps([[t,n,v] for (t,n),v in vals.items()],ensure_ascii=False))
            else:
                print('taichung-2024-unexpected-header',json.dumps(h,ensure_ascii=False))
    except Exception as e:
        print(label,'unverified',repr(e))

# The official yearbook chapter is published as a ZIP, rather than a web-indexed PDF.
# Only extract regular PDF members to a controlled temporary name; never execute archive files.
import zipfile
import subprocess
import hashlib
url='https://as.hl.gov.tw/Upload/202410210906055606971.zip'
try:
    with urlopen(Request(url,headers={'User-Agent':'IslandPalette-CEC-audit/1.0'}),timeout=35) as response:
        raw=response.read(50_000_001)
    if len(raw)>50_000_000:raise ValueError('archive too large')
    (root/'hualien-2023-administration.zip').write_bytes(raw)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        print('hualien-yearbook-archive',json.dumps({'url':url,'sha256':hashlib.sha256(raw).hexdigest(),'members':[i.filename for i in z.infolist()]},ensure_ascii=False))
        for n,i in enumerate(z.infolist()):
            if i.is_dir() or not i.filename.lower().endswith('.pdf') or i.file_size>25_000_000:continue
            p=root/f'hualien-2023-admin-{n}.pdf'
            p.write_bytes(z.read(i))
            result=subprocess.run(['pdftotext','-layout',str(p),'-'],capture_output=True,text=True,timeout=25)
            if result.returncode:continue
            pages=result.stdout.split('\f')
            for page,body in enumerate(pages,1):
                if ('縣長選舉概況' in body or 'County Magistrate' in body or '92/08/02' in body or '92/8/2' in body) and ('補' in body or 'by-election' in body.lower()):
                    print('hualien-yearbook-page',json.dumps({'member':i.filename,'page':page,'text':body[:15000]},ensure_ascii=False))
except Exception as e:
    print('hualien-yearbook-unverified',repr(e))
