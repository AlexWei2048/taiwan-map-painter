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
        def decode_member(name):
            try: return name.encode('cp437').decode('cp950')
            except (UnicodeError, LookupError): return name
        names=[decode_member(i.filename) for i in z.infolist()]
        print('hualien-yearbook-archive',json.dumps({'url':url,'sha256':hashlib.sha256(raw).hexdigest(),'members':names},ensure_ascii=False))
        # Read the exact official table in its original spreadsheet format.
        import sys
        try: import xlrd
        except ImportError:
            subprocess.run([sys.executable,'-m','pip','install','--user','xlrd==2.0.1'],check=True,timeout=60)
            import site
            site.addsitedir(site.getusersitepackages())
            import xlrd
        for n,i in enumerate(z.infolist()):
            name=decode_member(i.filename)
            if i.is_dir() or '3-8' not in name or not name.lower().endswith('.xls') or i.file_size>25_000_000:continue
            data=z.read(i)
            (root/'hualien-2023-table-3-8.xls').write_bytes(data)
            book=xlrd.open_workbook(file_contents=data)
            for sheet in book.sheets():
                if sheet.name.strip()!='3-8':continue
                for row in range(sheet.nrows):
                    print('hualien-yearbook-row',json.dumps({'member':name,'sheet':sheet.name,'row':row+1,'values':sheet.row_values(row)},ensure_ascii=False))
except Exception as e:
    print('hualien-yearbook-unverified',repr(e))

# Taitung City official statistical yearbook, administration workbook.
try:
    city_url='https://www.taitungcity.gov.tw/archive/article/9/M_ihjOaUv_e1hOe5lDExMy4xNTM3NzU5OTE%3D.xls'
    with urlopen(Request(city_url,headers={'User-Agent':'Mozilla/5.0'}),timeout=35) as resp:
        city_raw=resp.read(25_000_001)
    if len(city_raw)>25_000_000:raise ValueError('workbook too large')
    (root/'taitung-city-2024-administration.xls').write_bytes(city_raw)
    city_book=xlrd.open_workbook(file_contents=city_raw)
    print('taitung-city-sheets',json.dumps({'url':city_url,'sha256':hashlib.sha256(city_raw).hexdigest(),'sheets':city_book.sheet_names()},ensure_ascii=False))
    for sh in city_book.sheets():
        preview=' '.join(str(v) for n in range(min(sh.nrows,5)) for v in sh.row_values(n))
        if sh.name.strip() not in ('3-4','3-5','3-6','3-7') and '縣長' not in ''.join(preview.split()) and '縣長' not in sh.name:continue
        for n in range(sh.nrows):
            print('taitung-city-yearbook-row',json.dumps({'sheet':sh.name,'row':n+1,'values':sh.row_values(n)},ensure_ascii=False))
except Exception as e:
    print('taitung-city-yearbook-unverified',repr(e))
