"""Reconcile primary NCCU tables and 1994 bulletin evidence without editing production.
Inputs: E3.pdf, E4.pdf, reg-candidates.html, ch.pdf, pt.pdf. The two bulletin
transcriptions below are from visual reading of the regional panel on page 1.
"""
import argparse
import csv
import hashlib
import html
import json
import re
import subprocess
from collections import Counter
from pathlib import Path
from urllib.parse import quote

ROOT='https://vote.nccu.edu.tw/cec/'
NCCU=ROOT+'vote3.asp?pass1=M9AA%3CI%3E%3A88888888iii%28%28'
CEC='https://bulletin.cec.gov.tw/'
FOLDER='01選舉公報/08省議員/083年/'
FIELDS=['total','male','female','incumbent','non_incumbent']
BULLETIN={
    '彰化縣':('ch','15','游月霞 女 K|黃俊雄 男 B|謝章捷 男 K|周清玉 女 D|曾嘉香 女 B|謝言信 男 K|林進春 男 K|余勝津 男 B|陳忠孝 男 D|陳振雄 男 K|洪木村 男 X'),
    '屏東縣':('pt','23','林淵熙 男 K|邱茂男 男 D|林素蓮 女 B|黃昌源 男 K|容滋浩 男 B|余慎 女 K|鄭錦絨 女 D|曹啟鴻 男 D|李景雯 男 B'),
}
PARTY=dict(K='中國國民黨',D='民主進步黨',X='無',B=None)
TERM={
 ('屏東縣',2):('confirmed_current','公報學經歷明列現任台灣省議會議員。'),
 ('屏東縣',6):('term_only_pending','公報學經歷列第七、八、九屆省議員，未明寫投票日仍在任。'),
}

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def profile(path,expected):
    s=subprocess.check_output(['pdftotext','-layout',str(path),'-'],text=True)
    assert '第 10 屆台灣省議員選舉'+expected+'資歷統計表' in s
    assert re.search(r'1994\s*年\s*12\s*月\s*03\s*日',s)
    result={}
    for l in s.splitlines():
        v=l.split()
        if len(v)!=24 or not v[1].isdigit(): continue
        k=v[0]
        result[k]=list(map(int,v[1:4]+v[-2:]))
    assert len(result)==25
    assert all(v[0]==v[1]+v[2]==v[3]+v[4] for v in result.values())
    assert result['臺灣省']==[sum(x[i] for k,x in result.items() if k.endswith(('縣','市'))) for i in range(5)]
    assert result['總計']==[sum(result[k][i] for k in ['臺灣省','平地原住民','山地原住民']) for i in range(5)]
    return result

def candidate_table(p):
    doc=p.read_text(encoding='utf-8-sig')
    rows=[[html.unescape(re.sub('<[^>]*>','',x)).strip() for x in re.findall(r'<td\b[^>]*>(.*?)</td>',tr,re.I|re.S)]
          for tr in re.findall(r'<tr\b[^>]*>(.*?)</tr>',doc,re.I|re.S)]
    assert rows[0][:4]==['地區','姓名','號次','性別'] and len(rows[0])==20
    rows[0]=rows[0][10:]
    assert len(rows)==166 and all(len(r)==10 and r[3] in ['M','F'] and r[8] in ['Y','N'] and r[9] in ['Y','N'] for r in rows)
    ref={(r[0].replace('台','臺'),int(r[2])):r for r in rows}
    assert len(ref)==166
    return ref

def counts(cs,win):
    if win:cs=[c for c in cs if c['elected']]
    return [len(cs),sum(c['gender']=='男' for c in cs),sum(c['gender']=='女' for c in cs),
            sum(c['incumbent'] for c in cs),sum(not c['incumbent'] for c in cs)]

def run(repo,orig,out):
    base=repo/'sources/history-expansion'
    r=json.loads((base/'provincial-council-1994-regional-raw-reconciled.json').read_text())
    m=json.loads((base/'provincial-council-1994-minority-raw-reconciled.json').read_text())
    canon=json.loads((repo/'assets/history-provincial-council-1994.json').read_text())
    staged={c['candidacy_id']:c for c in canon['candidacies']}
    by_county={d['county']:d['candidates'] for d in r['districts']}
    ref=candidate_table(orig/'reg-candidates.html')
    names={(d['county'],c['number']):(d,c) for d in r['districts'] for c in d['candidates']}
    assert len(names)==len(ref)==166 and names.keys()==ref.keys()
    for k,(_,c) in names.items():
        a=ref[k]
        assert (c['gender'],c['incumbent'],c['elected'],c['votes'])==({'M':'男','F':'女'}[a[3]],a[9]=='Y',a[8]=='Y',int(a[6]))
    sources=dict(nccu_candidate_html=dict(url=NCCU,sha256=digest(orig/'reg-candidates.html')),
                 nccu_candidates_profile=dict(url=ROOT+'E1994623.PDF',page=1,sha256=digest(orig/'E3.pdf')),
                 nccu_elected_profile=dict(url=ROOT+'E1994624.PDF',page=1,sha256=digest(orig/'E4.pdf')))
    rows=[]; corrections={}
    for county,(k,serial,transcript) in BULLETIN.items():
        sources[k]=dict(url=CEC+quote(FOLDER+serial+county+'省議員.pdf',safe='/'),page=1,
                        locator='區域候選人區塊',sha256=digest(orig/(k+'.pdf')))
        assert len(transcript.split('|'))==len(by_county[county])
        for num,entry in enumerate(transcript.split('|'),1):
            name,gender,pcode=entry.split()
            d,c=names[county,num]
            a=ref[county,num]
            assert name==c['name'] and (PARTY[pcode] or '無')==c['party']
            key='provincial-council:1994:regional:'+d['code']+':'+str(num)
            t=staged[key]
            assert (t['gender'],t['incumbent_at_election'],t['votes'],t['elected_official'])==(c['gender'],c['incumbent'],c['votes'],c['elected'])
            status,note=TERM.get((county,num),('not_independently_adjudicated',None))
            proposal=gender if gender!=c['gender'] else None
            if proposal:corrections[county,num]=proposal
            rows.append(dict(candidacy_id=key,county=county,number=num,name=name,
                             bulletin_gender=gender,production_gender=t['gender'],nccu_gender_raw=a[3],
                             proposed_gender=proposal,bulletin_party_raw=PARTY[pcode],
                             bulletin_party_status={'B':'cell_blank','X':'printed_none'}.get(pcode,'printed_party'),
                             production_elected=t['elected_official'],production_incumbent=t['incumbent_at_election'],
                             nccu_incumbent_raw=a[9],incumbency_evidence_status=status,
                             incumbency_evidence=note,proposed_incumbent=True if status=='confirmed_current' else None,
                             source_key=k,page=1))
    assert len(rows)==20 and corrections=={('彰化縣',4):'女',('屏東縣',7):'女'}
    assert Counter(x['bulletin_party_status'] for x in rows)=={'printed_party':13,'cell_blank':6,'printed_none':1}
    by_county['臺灣省']=sum(by_county.values(),[])
    by_county['平地原住民']=sum([x['candidates'] for x in m['districts'] if x['electorate']=='plains'],[])
    by_county['山地原住民']=next(x['candidates'] for x in m['districts'] if x['electorate']=='mountain')
    by_county['總計']=sum([by_county[x] for x in ['臺灣省','平地原住民','山地原住民']],[])
    profiles=[]
    for f,win,key in [('E3.pdf',False,'nccu_candidates_profile'),('E4.pdf',True,'nccu_elected_profile')]:
        p=profile(orig/f,'當選人' if win else '候選人')
        assert by_county.keys()==p.keys()
        for k,values in p.items():
            baseline=counts(by_county[k],win)
            patched=baseline[:]
            for (county,num),gender in corrections.items():
                if k in ['總計','臺灣省',county] and (not win or names[county,num][1]['elected']):
                    assert gender=='女'
                    patched[1]-=1
                    patched[2]+=1
            assert values[:3]==patched[:3],(k,key,values,patched)
            profiles.append(dict(scope=k,kind='elected' if win else 'candidate',source_key=key,
                                 printed=dict(zip(FIELDS,values)),baseline=dict(zip(FIELDS,baseline)),
                                 gender_corrected_counts=dict(zip(FIELDS[:3],patched[:3])),
                                 original_gender_delta=values[2]-baseline[2],incumbency_delta=values[3]-baseline[3]))
    assert sum(v['incumbency_delta']!=0 for v in profiles)==19
    assert sum(v['original_gender_delta']!=0 for v in profiles)==7
    out.mkdir(parents=True,exist_ok=True)
    (out/'verification-evidence.json').write_text(json.dumps(dict(record_type='research_handoff_not_canonical',
        year=1994,sources=sources,candidate_evidence=rows,profile_crosschecks=profiles),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    path=out/'bulletin-candidate-evidence.csv'
    with path.open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
    with path.open(encoding='utf-8',newline='') as f:
        assert list(csv.DictReader(f))==[{k:'' if v is None else str(v) for k,v in x.items()} for x in rows]

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for k in ['repo','originals','out']:p.add_argument(k,type=Path)
    a=p.parse_args()
    run(a.repo,a.originals,a.out)
