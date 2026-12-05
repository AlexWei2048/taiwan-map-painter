#!/usr/bin/env python3
"""Convert the dated National Central Library daily-event response to factual winner rows."""
import argparse
import json
import re
from pathlib import Path

EVENT = '017_085_0000835831'
DATE = '1990-01-20'
GROUPS = ('中正區','七堵區','暖暖區','仁愛區','中山區','安樂區','信義區','平地山胞')
SIZES = (5,4,2,5,4,4,3,1)

def convert(payload):
    hits = [r for r in payload['payload'] if r.get('uniID') == EVENT]
    if len(hits) != 1 or hits[0]['datatime'] != DATE:
        raise ValueError('wrong event or election date')
    compact = re.sub(r'\s+', '', hits[0]['mainTitle'])
    if not compact.startswith('基隆市第十二屆市議會議員選舉投票') or '投票率五九．○七%' not in compact:
        raise ValueError('wrong office or turnout')
    pieces = compact.split('當選名單即時揭曉；',1)[1].rstrip('。').split('；')
    if len(pieces) != len(GROUPS):
        raise ValueError('wrong number of winner groups')
    rows = []
    for i, (group, size, fragment) in enumerate(zip(GROUPS,SIZES,pieces)):
        if not fragment.startswith(group):
            raise ValueError('unrecognized split')
        names = fragment[len(group):].split('、')
        if group == '中正區':
            assert names[0] == '謝建政郭民通'
            names[:1] = ['謝建政', '郭民通']
        if len(names) != size or any(not re.fullmatch(r'[\u3400-\u9fff]{2,5}', n) for n in names):
            raise ValueError('invalid number or spelling of names')
        winners = [{'name':'杜卻','source_name':'社卻'} if group=='安樂區' and n=='社卻'
                   else {'name':n} for n in names]
        rows.append({'source_group':group,'kind':'plain_indigenous' if i==7 else 'regional','winners':winners})
    assert len({r['name'] for g in rows for r in g['winners']}) == 28
    return {'schema_version':1,'county':'基隆市','office':'council','date':DATE,'term':12,
            'evidence_type':'winner_names_only','chronicle_turnout_percent':'59.07','source':{
              'id':EVENT,'url':'https://tm.ncl.edu.tw/article?u='+EVENT,'title':'重修基隆市志 卷首 大事記',
              'publisher':'國家圖書館臺灣記憶'},'groups':rows,'corroboration':{
              'delimiter':{'source_fragment':'謝建政郭民通','split':['謝建政','郭民通'],
                'chair_list':'https://www.kmc.gov.tw/index.php/about-us/psads',
                'later_candidacy':'https://web.cec.gov.tw/api/file/95793944-58f1-4d17-b65d-c589b2bb5dea.pdf#page=5'},
              'name':{'source_name':'社卻','display_name':'杜卻',
                'within_term':'https://www.nlma.gov.tw/filesys/file/chinese/committee/cpc/record/370record.pdf#page=28',
                'co_named_councillor':'鄭林清良'}}}

if __name__ == '__main__':
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('daily_json',type=Path)
    a.add_argument('output',type=Path)
    x=a.parse_args()
    x.output.write_text(json.dumps(convert(json.loads(x.daily_json.read_text())),ensure_ascii=False,indent=2)+'\n')
