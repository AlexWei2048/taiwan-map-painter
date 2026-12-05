#!/usr/bin/env python3
"""Reproduce the reviewed Changhua election profiles and public term names."""
import argparse
from collections import Counter
import csv
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re

YEARBOOK='https://ctrl.chcg.gov.tw/files/79%E5%B9%B4%E5%BD%B0%E5%8C%96%E7%B8%A3%E7%B5%B1%E8%A8%88%E8%A6%81%E8%A6%BD_16_1081217_2025.Pdf'
PDF_SHA='be0c3ce57502dc2a3afa5b72effd0150de1557b26fde2f5da59a10fd7daaed07'
ROSTER='https://www.chcc.gov.tw/form/Details.aspx?Parser=2,4,34,,,,36'
COUNCIL_HISTORY='https://www.chcc.gov.tw/content/index.aspx?Parser=1,4,28#s12'
BEIDOU='https://nchdb.boch.gov.tw/assets/overview/historicalBuilding/20080421000002'
COUNTS=[12,7,5,8,5,5,5,6]
TOWNS='彰化市 鹿港鎮 和美鎮 北斗鄉 員林鎮 溪湖鎮 田中鎮 二林鎮 線西鄉 伸港鄉 福興鄉 秀水鄉 花壇鄉 芬園鄉 大村鄉 埔鹽鄉 埔心鄉 永靖鄉 社頭鄉 二水鄉 田尾鄉 埤頭鄉 芳苑鄉 大城鄉 竹塘鄉 溪州鄉'.split()

class Rows(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows=[];self.row=None;self.cell=None
    def handle_starttag(self, tag, attrs):
        if tag=='tr': self.row=[]
        if tag in ('td','th') and self.row is not None: self.cell=''
    def handle_data(self, text):
        if self.cell is not None: self.cell+=text
    def handle_endtag(self,tag):
        if tag in ('td','th') and self.cell is not None:
            self.row.append(self.cell.strip());self.cell=None
        if tag=='tr' and self.row is not None:
            self.rows.append(self.row);self.row=None

def build(pdf,html,transcription):
    if hashlib.sha256(pdf.read_bytes()).hexdigest()!=PDF_SHA:
        raise ValueError('original PDF hash mismatch')
    parser=Rows()
    parser.feed(html.read_text(encoding='utf-8-sig'))
    if ['姓名','性別','出生鄉鎮市別'] not in parser.rows:
        raise ValueError('original roster table title missing')
    names=[]
    for r in parser.rows:
        if len(r)!=3 or r[1] not in ('男','女'):
            continue
        n=re.sub(r'\s+','',r[0])
        names.append({'name':n,'printed_sex':r[1],**({'source_name':r[0]} if n!=r[0] else {})})
    if len(names)!=53 or len({r['name'] for r in names})!=53 or Counter(r['printed_sex'] for r in names)!=Counter({'男':44,'女':9}):
        raise ValueError('council roster count differs')
    if not all(re.fullmatch(r'[\u3400-\u9fff]{2,6}',r['name']) for r in names):
        raise ValueError('council roster name not parseable')
    with transcription.open(encoding='utf-8') as f: raw=list(csv.DictReader(f,delimiter='\t'))
    if [x['raw_town'] for x in raw]!=TOWNS:
        raise ValueError('original roster geography/order differs')
    stats=[]
    for r in raw:
        e,b,c,m,w=map(int,(r['voters'],r['ballots'],r['candidates'],r['male_candidates'],r['female_candidates']))
        g=r['winner_sex_as_aggregate']
        if not (0<b<=e and m+w==c and g in ('男','女') and (m if g=='男' else w)>0):
            raise ValueError('invalid town profile')
        stats.append({'source_town':r['raw_town'],'town':'北斗鎮' if r['raw_town']=='北斗鄉' else r['raw_town'],
                      'registered_voters':e,'ballots_cast':b,'candidate_count':c,'candidate_male_count':m,
                      'candidate_female_count':w,'one_winner_sex_as_aggregate':g})
    totals=dict(zip(('registered_voters','ballots_cast','candidate_count','candidate_male_count','candidate_female_count'),(750950,585553,71,67,4)))
    if any(sum(r[k] for r in stats)!=v for k,v in totals.items()) or Counter(r['one_winner_sex_as_aggregate'] for r in stats)!=Counter({'男':25,'女':1}):
        raise ValueError('town totals failed')
    return {'schema_version':1,'county':'彰化縣',
       'yearbook':{'url':YEARBOOK,'sha256':PDF_SHA,'title':'民國79年彰化縣統計要覽','publisher':'彰化縣政府主計處'},
       'mayor':{'date':'1989-12-02','table':21,'pdf_pages':[72,73],'printed_pages':[46,47],
                'registered_voters':760886,'ballots_cast':626613,'turnout_as_printed':'82.35',
                'candidate_count':3,'winner':'周清玉'},
       'council':{'date':'1990-01-20','term':12,'table':23,'pdf_pages':[72,73],'printed_pages':[46,47],
                  'registered_voters':762164,'ballots_cast':591684,'turnout_as_printed':'77.63',
                  'candidate_count':94,'candidate_male_count':80,'candidate_female_count':14,
                  'winner_count':53,'winner_male_count':44,'winner_female_count':9,
                  'term_roster_url':ROSTER,'term_roster':names,'council_history_url':COUNCIL_HISTORY,
                  'winner_groups':COUNTS,'deputy_variant':{'roster':'凃銓重','history':'涂銓重'}},
       'township':{'date':'1990-01-20','term':11,'table':24,'pdf_pages':[74,75],'printed_pages':[48,49],
                   **totals,'turnout_as_printed':'77.97','winner_count':26,'winner_male_count':25,'winner_female_count':1,
                   'town_name_review':{'source_town':'北斗鄉','town':'北斗鎮','url':BEIDOU},
                   'towns':stats}}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('yearbook_pdf',type=Path);p.add_argument('council_roster_html',type=Path)
    p.add_argument('reviewed_tsv',type=Path);p.add_argument('output',type=Path)
    a=p.parse_args()
    a.output.write_text(json.dumps(build(a.yearbook_pdf,a.council_roster_html,a.reviewed_tsv),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
