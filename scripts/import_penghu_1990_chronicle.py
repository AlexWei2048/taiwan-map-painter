#!/usr/bin/env python3
"""Validate 1990 Penghu district coverage and winner rosters without inventing full candidate ballots."""
import csv,hashlib,json,sys
from pathlib import Path
d=Path(__file__).resolve().parent.parent/'sources/history-expansion/penghu-1990-chronicle'
if len(sys.argv)!=3: raise SystemExit('usage: import_penghu_1990_chronicle.py scan-directory output.json')
scans=Path(sys.argv[1])
def get(n,sha,meaning):
    p=scans/(str(n)+'.jpg'); assert hashlib.sha256(p.read_bytes()).hexdigest()==sha
    return {'url':f'https://penghu-info.jp-tyo-1.linodeobjects.com/Book/22/12/0041/0041_{n}.jpg','sha256':sha,'printed_page':n-6,'scan_number':n,'meaning':meaning}
def tsv(x):
    with (d/x).open() as f:return list(csv.reader(f,delimiter='\t'))
def stats(r):return dict(zip(('electorate','ballots','valid','invalid','received_not_cast','male_candidates','female_candidates','male_elected','female_elected'),map(int,r[1:-1])))
s=tsv('council-penghu-1990-coverage.tsv'); w=tsv('council-penghu-1990-winners.tsv'); tw=tsv('township-penghu-1990-winners.tsv')
county=stats(s[0]); districts=[]
for i,(r,(n,t,k,*names)) in enumerate(zip(s[1:],w,strict=True)):
    x=stats(r)
    assert int(n)==i+1 and t==r[0] and len(names)==int(k)==x['male_elected']+x['female_elected']
    assert x['valid']+x['invalid']==x['ballots']<=x['electorate'] and len(set(names))==len(names)
    districts.append({'number':i+1,'town':t,'seats':int(k),'women_reserved_confirmed':1 if i==0 else None,'returns':x,'printed_turnout':r[-1],'winners':names})
total={k:sum(r['returns'][k] for r in districts) for k in county}
mismatch={k:{'county_as_printed':v,'district_sum':total[k]} for k,v in county.items() if v!=total[k]}
assert len(districts)==6 and sum(x['seats'] for x in districts)==19
assert mismatch=={'valid':{'county_as_printed':24868,'district_sum':42785},'male_candidates':{'county_as_printed':24,'district_sum':23}}
assert county['ballots']-county['invalid']==total['valid']
assert [r[0] for r in tw]==[r['town'] for r in districts]
pages=[
 get(104,'df9254895d17f5887b3ab34648c53e7ae13bc609d2a5ab752ddd55ed2ece9bf9','1990議員投票、行政區與應選席次'),
 get(106,'e502463e77987f619d1d57bd1173618ed7205da2a067677033ee04f0ba83a4d5','1990議員6區開票統計摘要'),
 get(108,'ce31c6a580abbfba30d8a129ea20265d54b53aa02db1a7575df058610a9384a8','1990議員19位當選、六選區'),
 get(109,'99ef1d323a10ee53853394479dbf6891eb08a3be3569d7c5b875fb3a94f2eb15','議員當選名錄的原始選務實錄來源註'),
 get(112,'eb1d1566b311a5f6c0716e5d993e03ae236fa516a0c8981835862d9bf6d5f1fd','1990鄉市長六位當選；不證投票日期或在任狀態')]
obj={'schema_version':1,'county':'澎湖縣','sources':pages,'council':{'date':'1990-01-20','districts':districts,'county_as_printed':county,'county_printed_turnout':s[0][-1],'mismatch':mismatch},'township':{'year':1990,'date':'1990-01-20','date_source':{'source':'https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf#page=4','pdf_page':4,'scope':'79.01.20 臺灣省各縣第11屆鄉鎮縣轄市長投票紀錄'},'winners':[{'town':k,'name':v} for k,v in tw]}}
Path(sys.argv[2]).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
