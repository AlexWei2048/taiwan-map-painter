#!/usr/bin/env python3
"""Validate focused transcriptions from printed pp. 87–90 of the Penghu gazetteer."""
from pathlib import Path
from decimal import Decimal
import csv,hashlib,json,sys
root=Path(__file__).resolve().parent.parent/'sources/history-expansion/penghu-mayor-chronicle'
assert len(sys.argv)==3,'usage: python3 scripts/import_penghu_mayor_chronicle.py scan-directory output.json'
scan_dir=Path(sys.argv[1])
num=lambda s:int(s.replace(',',''))
def tsv(f):
    with (root/f).open() as f:return list(csv.reader(f,delimiter='\t'))
def page(scan,printed,sha,label):
    jpg='penghu-'+scan+'.jpg'
    assert hashlib.sha256((scan_dir/jpg).read_bytes()).hexdigest()==sha
    return {'label':label,'printed_page':printed,'scan_number':int(scan),'sha256':sha,'url':'https://penghu-info.jp-tyo-1.linodeobjects.com/Book/22/12/0041/0041_'+scan+'.jpg'}
sources=[
 page('093',87,'f60c0571f9c2a83c6de0121b2c7fcce419690a1cbfdfbb0af2a92d05cd24db86','投票事由、當選及原件書目'),
 page('094',88,'e451430e61d1f62df2119f9d287fc3dc408b800604696e83f1c6c85f0dbc9014','表2-19 全縣和分鄉鎮投票概況'),
 page('095',89,'51d666c7854c5259e1bebc621d287710b0752d323969989bb516a2472d25026b','表2-19 選委會來源註'),
 page('096',90,'36b086b3b4e24943e88eb0322235e6a660b1ee918d5590ee3ca24a335feecd0f','表2-20 全縣和分鄉鎮候選人得票、編號和結果')]
stats=tsv('penghu-county-chronicle-p88.tsv'); candidates=tsv('penghu-county-chronicle-p90.tsv')
fields=('registered_voters','valid_votes','invalid_votes','ballots_cast','received_not_cast')
rows=[]; mismatch=[]
for y,d,n in [('1989','1989-12-02','regular'),('1993','1993-02-27','by-election')]:
    st=[(name,dict(zip(fields,map(num,count))),rate) for yr,name,*values in stats if yr==y for count,rate in [(values[:-1],values[-1])]]
    assert [r[0] for r in st]==['合計','馬公市','湖西鄉','白沙鄉','西嶼鄉','望安鄉','七美鄉']
    cs=[]
    for yr,no,name,gender,party,elected,*votes in candidates:
        if yr!=y:continue
        towns=list(map(num,votes[:-1])); printed=votes[-1]; county=num(printed)
        assert sum(towns)==county
        cs.append({'number':int(no),'name':name,'gender':gender,'party_as_printed':party,'elected':elected=='是','county_votes':county,'county_votes_literal':printed,'town_votes':towns})
    assert sum(c['elected'] for c in cs)==1
    for i,(name,p,r) in enumerate(st):
        assert p['valid_votes']+p['invalid_votes']==p['ballots_cast']<=p['registered_voters']
        assert sum((c['county_votes'] if i==0 else c['town_votes'][i-1]) for c in cs)==p['valid_votes']
        actual=Decimal(100*p['ballots_cast'])/p['registered_voters']
        if round(actual,2)!=Decimal(r):mismatch.append((y,name,r,str(round(actual,2))))
    sums={k:sum(p[k] for _,p,_ in st[1:]) for k in fields}
    nonclosure={k:{'county_as_printed':st[0][1][k],'town_sum':sums[k]} for k in fields if sums[k]!=st[0][1][k]}
    assert nonclosure==({} if y=='1989' else {'registered_voters':{'county_as_printed':63902,'town_sum':64172}})
    rows.append({'date':d,'nature':n,'candidates':cs,'county_stats_as_printed':st[0][1],'county_rate_as_printed':st[0][2],'towns':[{'name':label,'stats_as_printed':v,'rate_as_printed':r} for label,v,r in st[1:]],'town_to_county_nonclosure':nonclosure})
assert mismatch==[('1989','合計','65.17','65.16'),('1989','馬公市','67.96','67.95'),('1989','湖西鄉','65.81','65.80')]
obj={'schema_version':1,'county':'澎湖縣','office':'mayor','source_tier':'county-gazetteer-citing-county-election-commission','title':'續修澎湖縣志・卷四政事志','catalog':'https://penghu.info/OB8D8A4C7101D65799F2','sources':sources,'elections':rows,'turnout_rate_literals_differing_from_ballots_divided_by_eligible':mismatch}
Path(sys.argv[2]).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
