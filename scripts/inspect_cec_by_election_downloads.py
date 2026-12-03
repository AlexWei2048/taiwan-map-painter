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
