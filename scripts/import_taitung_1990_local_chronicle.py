#!/usr/bin/env python3
"""Extract 1990 Taitung county winners reported by the county chronicle."""
import argparse
import json
import re
from pathlib import Path

EVENT='017_037_0000408362'
DATE='1990-01-20'
COUNTS=(9,2,2,3,1,2,2,1,3,1,1,1,1,1)
DISTRICTS=tuple('第'+i+'選區' for i in ('一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四'))
TOWNS=('臺東市','卑南鄉','太麻里鄉','金峰鄉','達仁鄉','大武鄉','鹿野鄉','延平鄉','關山鎮','海端鄉','池上鄉','東河鄉','成功鎮','長濱鄉','綠島鎮','蘭嶼鄉')
NAME=r'[\u3400-\u9fff]{2,5}'

def convert(raw):
    hits=[r for r in raw['payload'] if r.get('uniID')==EVENT]
    if len(hits)!=1 or hits[0]['datatime']!=DATE:
        raise ValueError('wrong archive entry')
    compact=re.sub(r'\s+','',hits[0]['mainTitle'])
    header='臺東縣(應選30人)'
    if '共選出議員30人，鄉鎮市長16人' not in compact or header not in compact:
        raise ValueError('unexpected opening or jurisdiction')
    c,t=compact.split(header,1)[1].split('臺東縣臺東市－',1)
    groups=[]
    segments=c.strip('。').split('。')
    if len(segments)!=14:
        raise ValueError('unexpected district groups')
    for i,(district,k,seg) in enumerate(zip(DISTRICTS,COUNTS,segments),1):
        label,body=seg.split('：',1)
        if label!=district:
            raise ValueError('district order')
        fields=[re.fullmatch(rf'({NAME})(?:\((國)\))?',p) for p in body.split('、')]
        if len(fields)!=k or not all(fields):
            raise ValueError('unexpected winner rows')
        groups.append({'group_number':i,'source_group':label,'winners':[{'name':f[1],'party_token':f[2]} for f in fields]})
    matches=list(re.finditer(rf'([\u3400-\u9fff]{{2,5}})－({NAME})\((國)\)','臺東市－'+t))
    if tuple(m[1] for m in matches)!=TOWNS or ''.join(m[0] for m in matches)!=('臺東市－'+t).rstrip('。'):
        raise ValueError('bad town boundaries')
    towns=[]
    for m in matches:
        place,name,token=m.groups()
        if place=='蘭嶼鄉' and name!='謝失明':
            raise ValueError('Lanyu original reading differs')
        towns.append({'town':'綠島鄉' if place=='綠島鎮' else place,'source_town':place,
                      'source_name':name,'accepted_name':None if place=='蘭嶼鄉' else name,'party_token':token})
    return {'schema_version':1,'county':'臺東縣','date':DATE,'nature':'regular','evidence_type':'winner_names_only',
      'source':{'id':EVENT,'url':'https://tm.ncl.edu.tw/article?u='+EVENT,'title':'臺東縣史‧大事篇（下冊）','publisher':'國家圖書館臺灣記憶'},
      'council':{'term':12,'reported_count':30,'groups':groups},'township':{'term':11,'reported_count':16,'towns':towns},
      'corroboration':{
        'lanyu':{'source_name':'謝失明','officeholder_name':'謝朱明','officeholder_date':'1992-05-14',
                 'url':'https://www.president.gov.tw/NEWS/22784','resolution':'unresolved_original_election_name'},
        'green_island':{'source_town':'綠島鎮','town':'綠島鄉',
                        'url':'https://nchdb.boch.gov.tw/city/TAITUNG/assets/overview/historicalBuilding/20031231000006/'},
        'haiduan':{'town':'海端鄉','name':'黃字務',
                   'url':'https://www.haiduau.gov.tw/home/attachments/article/1502/%E7%B0%A1%E4%BB%8B.pdf#page=1'}
      }}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('daily_json',type=Path)
    p.add_argument('output',type=Path)
    a=p.parse_args()
    a.output.write_text(json.dumps(convert(json.loads(a.daily_json.read_text())),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
