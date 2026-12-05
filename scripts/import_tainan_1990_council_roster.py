#!/usr/bin/env python3
"""Package the reviewed name/sex-only transcription and pin every source scan."""
import argparse
from collections import Counter
import csv
import hashlib
import json
import re
from pathlib import Path

BOOK='008c-12-01'
OPEN='https://tncc.digital.th.gov.tw/application.php'
SCAN='https://digital.th.gov.tw/app.php?act=getimg&file='

def build(tsv,scans):
    def get_scan(index):
        name=f'{BOOK}-{index:04d}.jpg'
        raw=(scans/name).read_bytes()
        if raw[:2]!=b'\xff\xd8':
            raise ValueError(f'{name} is not a JPEG source')
        return {'image_name':name,'url':f'{SCAN}{BOOK}/{name}','sha256':hashlib.sha256(raw).hexdigest()}
    with tsv.open(encoding='utf-8') as f:
        rows=list(csv.DictReader(f, delimiter='\t'))
    if [int(r['scan']) for r in rows]!=list(range(230,250)):
        raise ValueError('incomplete or reordered source pages')
    names=set()
    sexes=Counter()
    pages=[]
    for i,row in enumerate(rows):
        people=[]
        for side in ('right','left'):
            name,sex=row[f'{side}_name'],row[f'{side}_sex']
            if not re.fullmatch(r'[\u3400-\u9fff]{2,5}',name) or name in names or sex not in ('男','女'):
                raise ValueError(f'invalid or repeated public field: {name}')
            names.add(name)
            sexes[sex]+=1
            people.append({'name':name,'printed_sex':sex,'column':side})
        pages.append({'printed_page':i+180,'scan':get_scan(i+230),'members':people})
    if len(names)!=40 or sexes!=Counter({'男':35,'女':5}):
        raise ValueError('yearbook reconciliation failed')
    oath=get_scan(39)
    if oath['sha256']!='405e8a87c2db246f9772c3c8225e705c37c4e644f2360f2454f01d11ffc77884':
        raise ValueError('oath scan does not match original')
    return {'schema_version':1,'county':'臺南市','geography':'original-city-before-2010-merger',
       'term':12,'election_date':'1990-01-20','evidence_type':'official_term_roster_only',
       'source':{'book':BOOK,'publisher':'臺南市議會','archive':'國史館臺灣文獻館地方議會議事錄',
                 'roster_id':'00111756','roster_dates':['1990-03-16','1990-03-28'],
                 'catalog_url':f'{OPEN}?act=meta_download&target={BOOK}',
                 'image_index_url':f'{OPEN}?act=imglink_download&target={BOOK}'},
       'oath':{'record_id':'00111543','date':'1990-03-01','printed_page':5,'sworn_count':40,'chair_vote_attendance':38,'scan':oath},
       'identity_notes':{'name':'蘇囿戩','page':199,'corroboration_kind':'later_identity_only',
                         'url':'https://www.tncc.gov.tw/2019/page.asp?nsub=C0A200'},
       'pages':pages}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('reviewed_tsv',type=Path)
    p.add_argument('original_scan_folder',type=Path)
    p.add_argument('output',type=Path)
    a=p.parse_args()
    a.output.write_text(json.dumps(build(a.reviewed_tsv,a.original_scan_folder),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
